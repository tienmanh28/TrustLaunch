import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {createPublicClient, encodeFunctionData, http, keccak256, toBytes, type Address} from 'viem';
import {sepolia} from 'viem/chains';
import {milestoneEscrowAbi, mockUSDCAbi} from '../src/blockchain/abi';
import {projectRegistryAbi} from '../src/blockchain/registry';

// Preparation only: all calls use a public client, including eth_call and estimateGas.
if (!process.env.INDEX_RPC_URL?.startsWith('https://')) throw new Error('Provide INDEX_RPC_URL');
const client = createPublicClient({chain: sepolia, transport: http(process.env.INDEX_RPC_URL, {timeout: 15000, retryCount: 1})});
const root = resolve(import.meta.dirname, '../../docs/evidence/phase2-sepolia-b');
const verified = JSON.parse(readFileSync(resolve(root, 'submit-0-receipt-verification-2026-09-28.json'), 'utf8'));
const beforeSubmit = JSON.parse(readFileSync(resolve(root, 'submit-0-preflight-2026-09-28.json'), 'utf8'));
if (verified.status !== 'RECEIPT_EVENT_RPC_ACCOUNTING_ISOLATION_PASS') throw new Error('Submit 0 on-chain verification required first');
const expected = verified.current;
const registry = beforeSubmit.registry as Address;
const token = beforeSubmit.token as Address;
const reviewer = expected.wallets[1].account as Address;
const escrowB = expected.projects[1].escrow as Address;
function check(ok: unknown, label: string): asserts ok { if (!ok) throw new Error(`FAIL: ${label}`); }
const [chainId, block] = await Promise.all([client.getChainId(), client.getBlock()]);
check(chainId === 11155111, 'chain');
const at = block.number;
const read = (address: Address, abi: unknown, functionName: string, args?: readonly unknown[]): Promise<any> =>
  client.readContract({address, abi, functionName, args, blockNumber: at} as never);
check(await read(registry, projectRegistryAbi, 'projectCount') === 2n && await read(registry, projectRegistryAbi, 'fundingToken') === token, 'Registry count/token');
const projects = await Promise.all(expected.projects.map(async (old: any, index: number) => {
  const [record, id, reverse] = await Promise.all([
    read(registry, projectRegistryAbi, 'getProject', [old.id]), read(registry, projectRegistryAbi, 'projectIdAt', [BigInt(index)]),
    read(registry, projectRegistryAbi, 'projectIdByEscrow', [old.escrow]),
  ]);
  check(record.escrow === old.escrow && record.creator === old.state.creator && id === old.id && reverse === old.id, `project ${index} identity`);
  const fields = Object.keys(old.state);
  const values = await Promise.all(fields.map(field => read(old.escrow, milestoneEscrowAbi, field)));
  const state = Object.fromEntries(fields.map((field,i) => [field,String(values[i])]));
  const milestones = await Promise.all([0n,1n].map(async id => Object.fromEntries(Object.entries(await read(old.escrow, milestoneEscrowAbi, 'getMilestone', [id])).map(([k,v]) => [k,String(v)]))));
  const escrowTokenRaw = String(await read(token, mockUSDCAbi, 'balanceOf', [old.escrow]));
  const accounts = await Promise.all(expected.wallets.map(async ({account}: {account: Address}) => ({account,
    contributionRaw: String(await read(old.escrow, milestoneEscrowAbi, 'contributions', [account])),
    allowanceRaw: String(await read(token, mockUSDCAbi, 'allowance', [account,old.escrow])),
    refundClaimed: await read(old.escrow, milestoneEscrowAbi, 'refundClaimed', [account]),
  })));
  const project = {id: old.id, escrow: old.escrow, state, milestones, escrowTokenRaw, accounts};
  check(isDeepStrictEqual(project, old), `project ${index} unchanged since Submit 0 verification`);
  return project;
}));
const wallets = await Promise.all(expected.wallets.map(async (old: any, index: number) => {
  const account = old.account as Address;
  const [ethWei, tokenRaw, latestNonce, pendingNonce] = await Promise.all([
    client.getBalance({address: account, blockNumber: at}), read(token, mockUSDCAbi, 'balanceOf', [account]),
    client.getTransactionCount({address: account, blockTag: 'latest'}), client.getTransactionCount({address: account, blockTag: 'pending'}),
  ]);
  check(latestNonce === old.nonce && pendingNonce === latestNonce && String(tokenRaw) === old.tokenRaw, 'wallet token/nonces');
  check(ethWei >= (index === 0 ? 25_000_000_000_000_000n : 20_000_000_000_000_000n), 'operating gas budget');
  return {account, ethWei: String(ethWei), tokenRaw: String(tokenRaw), latestNonce, pendingNonce};
}));
const b = projects[1];
const milestone = b.milestones[0];
check(b.state.reviewer === reviewer && b.state.projectState === '1' && b.state.currentMilestoneId === '0' && milestone.state === '2', 'reviewer/current Active Submitted milestone');
check(block.timestamp <= BigInt(milestone.reviewDeadline), 'review deadline');
let browserSnapshot: Record<string, unknown> | undefined;
const browserBlockInput = process.env.BROWSER_SNAPSHOT_BLOCK;
if (browserBlockInput !== undefined) {
  check(/^\d+$/.test(browserBlockInput), 'browser snapshot block format');
  const browserAt = BigInt(browserBlockInput);
  check(browserAt <= at, 'browser snapshot cannot be newer than RPC head');
  const readAt = (address: Address, abi: unknown, functionName: string, args?: readonly unknown[]): Promise<any> =>
    client.readContract({address, abi, functionName, args, blockNumber: browserAt} as never);
  const [historicalBlock, historicalRecord, historicalStateEntries, historicalMilestone,
    historicalReviewerContribution, historicalReviewerEth, historicalReviewerToken, historicalReviewerAllowance] = await Promise.all([
    client.getBlock({blockNumber: browserAt}),
    readAt(registry, projectRegistryAbi, 'getProject', [b.id]),
    Promise.all(Object.keys(b.state).map(async field => [field, String(await readAt(escrowB, milestoneEscrowAbi, field))] as const)),
    readAt(escrowB, milestoneEscrowAbi, 'getMilestone', [0n]),
    readAt(escrowB, milestoneEscrowAbi, 'contributions', [reviewer]),
    client.getBalance({address: reviewer, blockNumber: browserAt}),
    readAt(token, mockUSDCAbi, 'balanceOf', [reviewer]),
    readAt(token, mockUSDCAbi, 'allowance', [reviewer, escrowB]),
  ]);
  const historicalState = Object.fromEntries(historicalStateEntries);
  const historicalMilestone0 = Object.fromEntries(Object.entries(historicalMilestone).map(([key,value]) => [key,String(value)]));
  check(historicalRecord.escrow === escrowB && historicalRecord.creator === b.state.creator, 'browser block Registry identity');
  check(isDeepStrictEqual(historicalState, b.state), 'browser block B state equals fresh RPC state');
  check(isDeepStrictEqual(historicalMilestone0, milestone), 'browser block milestone 0 equals fresh RPC milestone');
  check(String(historicalReviewerContribution) === '1000000000' && String(historicalReviewerToken) === '0'
    && String(historicalReviewerAllowance) === '0' && String(historicalReviewerEth) === wallets[1].ethWei,
    'browser block reviewer wallet metrics');
  check(historicalBlock.timestamp <= BigInt(milestone.reviewDeadline), 'browser block review deadline');
  browserSnapshot = {blockNumber: String(browserAt), blockTimestamp: String(historicalBlock.timestamp),
    registryEscrow: historicalRecord.escrow, state: historicalState, milestone0: historicalMilestone0,
    reviewerContributionRaw: String(historicalReviewerContribution), reviewerEthWei: String(historicalReviewerEth),
    reviewerTokenRaw: String(historicalReviewerToken), reviewerAllowanceRaw: String(historicalReviewerAllowance),
    matchesFreshState: true};
}
const report = readFileSync(resolve(root, 'milestone-0-report-v1.md'));
const criterion = 'Publish the Phase 2 project B milestone 1 report';
check(milestone.criteriaHash === keccak256(toBytes(criterion)) && report.toString('utf8').includes(`Criterion: ${criterion}.`), 'criterion commitment/report');
check(report.length === 1416 && keccak256(report) === milestone.evidenceHash && milestone.evidenceURI === beforeSubmit.action.evidenceURI, 'on-chain evidence commitment');
const publicReadback = [];
for (const gateway of ['https://gateway.pinata.cloud/ipfs/', 'https://ipfs.filebase.io/ipfs/']) {
  const response = await fetch(gateway + milestone.evidenceURI.slice(7), {signal: AbortSignal.timeout(15000)});
  check(response.ok, `${gateway} HTTP ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  check(Buffer.from(bytes).equals(report) && keccak256(bytes) === milestone.evidenceHash, `${gateway} exact public report bytes`);
  publicReadback.push({gateway, status: response.status, bytes: bytes.length, hash: keccak256(bytes)});
}
await client.simulateContract({account: reviewer, address: escrowB, abi: milestoneEscrowAbi, functionName: 'approveMilestone', args: [0n], blockNumber: at});
const directGasEstimate = await client.estimateContractGas({account: reviewer, address: escrowB, abi: milestoneEscrowAbi, functionName: 'approveMilestone', args: [0n], blockNumber: at});
console.log(JSON.stringify({status: 'REVIEW_0_READ_ONLY_PREFLIGHT_SIMULATION_PASS', checkedAt: new Date().toISOString(), chainId,
  blockNumber: String(at), blockTimestamp: String(block.timestamp), registry, token, projects, wallets, browserSnapshot, publicReadback,
  action: {sender: reviewer, target: escrowB, function: 'approveMilestone', args: ['0'], valueWei: '0',
    calldata: encodeFunctionData({abi: milestoneEscrowAbi, functionName: 'approveMilestone', args: [0n]})},
  simulation: 'PASS', directGasEstimate: String(directGasEstimate), gasPriceWei: String(await client.getGasPrice()),
  signingGate: 'CLOSED: verify Reviewer provider/account and milestone state in browser, then refresh preflight before signing',
  limitations: 'Direct simulation excludes smart-wallet outer execution. Public bytes match commitment; human reviewer still assesses the report. No transaction sent.'
}, null, 2));
