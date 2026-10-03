import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createPublicClient, encodeFunctionData, http, keccak256, toBytes, type Address} from 'viem';
import {sepolia} from 'viem/chains';
import {milestoneEscrowAbi, mockUSDCAbi} from '../src/blockchain/abi';
import {projectRegistryAbi} from '../src/blockchain/registry';

// Read-only checkpoint tool: no wallet client, private key, or send method.
const rpc = process.env.INDEX_RPC_URL;
if (!rpc?.startsWith('https://')) throw new Error('INDEX_RPC_URL must be a Sepolia HTTPS RPC');
const client = createPublicClient({chain: sepolia, transport: http(rpc, {timeout: 15000, retryCount: 1})});
const root = resolve(import.meta.dirname, '../../docs/evidence/phase2-sepolia-b');
const baseline = JSON.parse(readFileSync(resolve(root, 'post-activate-rpc-2026-09-28.json'), 'utf8'));
const creator = baseline.creator as Address;
const reviewer = baseline.reviewer as Address;
const registry = baseline.registry as Address;
const token = baseline.token as Address;
const escrowB = baseline.projects[1].escrow as Address;
const report = readFileSync(resolve(root, 'milestone-0-report-v1.md'));
const evidenceHash = keccak256(report);
const evidenceURI = 'ipfs://bafkreif4tz4csmv7ll6fiw6r2ald3dg4ktgmhycybo37us7jhxmzlez7ue';
function check(ok: unknown, label: string): asserts ok { if (!ok) throw new Error(`FAIL: ${label}`); }
const stringify = (value: unknown) => JSON.stringify(value, (_, v) => typeof v === 'bigint' ? String(v) : v);
check(report.length === 1416 && evidenceHash === '0xc1c08f19dbad87d8524bf301587bc4edea94bbc07a62628be143c4370df8e34f', 'frozen report bytes/hash');
const criterion = 'Publish the Phase 2 project B milestone 1 report';
check(report.toString('utf8').includes(`Criterion: ${criterion}.`), 'report criterion');
const [chainId, block] = await Promise.all([client.getChainId(), client.getBlock()]);
check(chainId === 11155111, 'Sepolia chain');
const at = block.number;
const read = (address: Address, abi: unknown, functionName: string, args?: readonly unknown[], blockNumber = at): Promise<any> =>
  client.readContract({address, abi, functionName, args, blockNumber} as never);
const [count, registryToken, decimals] = await Promise.all([
  read(registry, projectRegistryAbi, 'projectCount'), read(registry, projectRegistryAbi, 'fundingToken'), read(token, mockUSDCAbi, 'decimals'),
]);
check(count === 2n && registryToken === token && decimals === 6, 'Registry count/token/decimals');
const projects = await Promise.all(baseline.projects.map(async (old: any, index: number) => {
  const [record, reverse, id, code] = await Promise.all([
    read(registry, projectRegistryAbi, 'getProject', [old.id]), read(registry, projectRegistryAbi, 'projectIdByEscrow', [old.escrow]),
    read(registry, projectRegistryAbi, 'projectIdAt', [BigInt(index)]), client.getCode({address: old.escrow, blockNumber: at}),
  ]);
  check(record.escrow === old.escrow && record.creator === creator && reverse === old.id && id === old.id && !!code, `project ${index} identity`);
  check(record.metadataHash === old.metadataHash && record.metadataURI === old.metadataURI, `project ${index} metadata`);
  const fields = Object.keys(old.state);
  const values = await Promise.all(fields.map(field => read(old.escrow, milestoneEscrowAbi, field)));
  const state = Object.fromEntries(fields.map((field, i) => [field, String(values[i])]));
  const milestones = await Promise.all([0n, 1n].map(async id => {
    const m = await read(old.escrow, milestoneEscrowAbi, 'getMilestone', [id]);
    return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, String(v)]));
  }));
  const escrowTokenRaw = String(await read(token, mockUSDCAbi, 'balanceOf', [old.escrow]));
  const accounts = await Promise.all([creator, reviewer].map(async account => ({
    account,
    contributionRaw: String(await read(old.escrow, milestoneEscrowAbi, 'contributions', [account])),
    allowanceRaw: String(await read(token, mockUSDCAbi, 'allowance', [account, old.escrow])),
    refundClaimed: await read(old.escrow, milestoneEscrowAbi, 'refundClaimed', [account]),
  })));
  check(stringify(state) === stringify(old.state) && stringify(milestones) === stringify(old.milestones), `project ${index} unchanged state/milestones since Activate`);
  check(escrowTokenRaw === old.escrowTokenRaw && accounts[1].contributionRaw === old.contributorContributionRaw
    && accounts[1].allowanceRaw === old.contributorAllowanceRaw, `project ${index} reviewer accounting`);
  check(accounts[0].contributionRaw === '0' && accounts[0].allowanceRaw === '0' && accounts.every(a => !a.refundClaimed), `project ${index} Creator/refund accounting`);
  return {id: old.id, escrow: old.escrow, state, milestones, escrowTokenRaw, accounts};
}));
const wallets = await Promise.all([creator, reviewer].map(async (account, index) => {
  const [ethWei, tokenRaw, latestNonce, pendingNonce] = await Promise.all([
    client.getBalance({address: account, blockNumber: at}), read(token, mockUSDCAbi, 'balanceOf', [account]),
    client.getTransactionCount({address: account, blockTag: 'latest'}), client.getTransactionCount({address: account, blockTag: 'pending'}),
  ]);
  const old = baseline.wallets[index];
  check(String(tokenRaw) === old.tokenRaw && latestNonce === old.latestNonce && pendingNonce === latestNonce, `${account} balance/nonces`);
  check(ethWei >= (index === 0 ? 25_000_000_000_000_000n : 20_000_000_000_000_000n), `${account} operating gas budget`);
  return {account, ethWei: String(ethWei), tokenRaw: String(tokenRaw), latestNonce, pendingNonce};
}));
const b = projects[1];
check(b.state.projectState === '1' && b.state.currentMilestoneId === '0' && b.milestones[0].state === '1', 'B Active/current milestone 0 InProgress');
check(b.milestones[0].criteriaHash === keccak256(toBytes(criterion)), 'on-chain criterion commitment');
check(block.timestamp <= BigInt(b.milestones[0].submissionDeadline), 'submission deadline');
const browserSnapshots = await Promise.all([{escrow: baseline.projects[1].escrow, block: 11796849n}, {escrow: baseline.projects[0].escrow, block: 11796859n}].map(async entry => {
  const names = ['projectState', 'totalContributed', 'totalReleaseCredited', 'remainingRefundPool'];
  const values = await Promise.all(names.map(name => read(entry.escrow, milestoneEscrowAbi, name, undefined, entry.block)));
  const milestone = await read(entry.escrow, milestoneEscrowAbi, 'getMilestone', [0n], entry.block);
  const observed = {escrow: entry.escrow, blockNumber: String(entry.block), ...Object.fromEntries(names.map((name, i) => [name, String(values[i])])), milestone0State: String(milestone.state)};
  check(String(values[0]) === (entry.escrow === escrowB ? '1' : '0') && String(values[1]) === (entry.escrow === escrowB ? '1000000000' : '0')
    && values[2] === 0n && values[3] === 0n, 'browser block values match screenshots');
  return observed;
}));
const args = [0n, evidenceHash, evidenceURI] as const;
await client.simulateContract({account: creator, address: escrowB, abi: milestoneEscrowAbi, functionName: 'submitEvidence', args, blockNumber: at});
const gas = await client.estimateContractGas({account: creator, address: escrowB, abi: milestoneEscrowAbi, functionName: 'submitEvidence', args, blockNumber: at});
const gasPrice = await client.getGasPrice();
console.log(JSON.stringify({status: 'READ_ONLY_PREFLIGHT_AND_SIMULATION_PASS', chainId, blockNumber: at, blockTimestamp: block.timestamp,
  registry, token, wallets, projects, browserSnapshots,
  action: {sender: creator, target: escrowB, function: 'submitEvidence', milestoneId: '0', evidenceHash, evidenceURI, reportBytes: report.length, valueWei: '0',
    calldata: encodeFunctionData({abi: milestoneEscrowAbi, functionName: 'submitEvidence', args})},
  simulation: 'PASS', directGasEstimate: gas, gasPriceWei: gasPrice,
  limits: 'Direct eth_call/estimate excludes smart-wallet outer execution. Browser file/hash/URI gate still required; no transaction sent.'
}, (_, v) => typeof v === 'bigint' ? String(v) : v, 2));
