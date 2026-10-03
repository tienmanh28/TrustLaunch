import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {createPublicClient, decodeEventLog, http, keccak256, type Address} from 'viem';
import {sepolia} from 'viem/chains';
import {milestoneEscrowAbi, mockUSDCAbi} from '../src/blockchain/abi';
import {projectRegistryAbi} from '../src/blockchain/registry';

// Read-only verification, including receipt-adjacent and current state.
if (!process.env.INDEX_RPC_URL?.startsWith('https://')) throw new Error('Provide INDEX_RPC_URL');
const client = createPublicClient({chain: sepolia, transport: http(process.env.INDEX_RPC_URL, {timeout: 15000, retryCount: 1})});
const root = resolve(import.meta.dirname, '../../docs/evidence/phase2-sepolia-b');
const baseline = JSON.parse(readFileSync(resolve(root, 'review-0-pre-sign-2026-09-28.json'), 'utf8'));
if (baseline.status !== 'REVIEW_0_READ_ONLY_PREFLIGHT_SIMULATION_PASS' || baseline.browserSnapshot?.matchesFreshState !== true) {
  throw new Error('Review 0 browser/RPC pre-sign checkpoint required');
}
const hash = '0xdda2cb8fce10758d329508accb5b45b5ee87df40971bfbf84465f5ba99bbc3ef';
const creator = baseline.wallets[0].account as Address;
const reviewer = baseline.wallets[1].account as Address;
const token = baseline.token as Address;
const registry = baseline.registry as Address;
const escrowA = baseline.projects[0].escrow as Address;
const escrowB = baseline.projects[1].escrow as Address;
function check(ok: unknown, label: string): asserts ok { if (!ok) throw new Error(`FAIL: ${label}`); }
const normalize = (value: unknown) => JSON.parse(JSON.stringify(value, (_, v) => typeof v === 'bigint' ? String(v) : v));
const [chainId, tx, receipt, head] = await Promise.all([
  client.getChainId(), client.getTransaction({hash}), client.getTransactionReceipt({hash}), client.getBlock(),
]);
check(chainId === 11155111 && receipt.status === 'success', 'chain and successful receipt');
check(tx.from.toLowerCase() === reviewer.toLowerCase() && receipt.from.toLowerCase() === tx.from.toLowerCase()
  && tx.nonce === baseline.wallets[1].pendingNonce && tx.value === 0n, 'Reviewer sender/nonce/value');
const expectedCall = baseline.action.calldata.toLowerCase();
const packedCall = escrowB.slice(2).toLowerCase() + '0'.repeat(64) + expectedCall.slice(2);
const actualInput = tx.input.toLowerCase();
check(tx.to?.toLowerCase() === escrowB.toLowerCase() ? actualInput === expectedCall
  : actualInput.includes(packedCall) && actualInput.indexOf(expectedCall.slice(2)) === actualInput.lastIndexOf(expectedCall.slice(2)),
  'direct or packed inner B approveMilestone(0) call matches exact preflight calldata once');
const mined = await client.getBlock({blockNumber: receipt.blockNumber});
check(mined.hash === receipt.blockHash, 'canonical receipt block');
const logs = receipt.logs.filter(log => log.address.toLowerCase() === escrowB.toLowerCase());
check(logs.length === 1, 'one B escrow event');
const event = decodeEventLog({abi: milestoneEscrowAbi, ...logs[0]});
check(event.eventName === 'MilestoneDecisionRecorded', 'MilestoneDecisionRecorded event');
check(event.args.milestoneId === 0n && event.args.approved === true && event.args.rejectionCount === 0,
  'exact approved decision event payload');
const report = readFileSync(resolve(root, 'milestone-0-report-v1.md'));
check(report.length === 1416 && keccak256(report) === baseline.projects[1].milestones[0].evidenceHash,
  'local report exact bytes match approved milestone commitment');
check(receipt.logs.every(log => ![token, escrowA, registry].some(a => a.toLowerCase() === log.address.toLowerCase())), 'no token/A/Registry logs in receipt');

async function snapshot(at: bigint) {
  const read = (address: Address, abi: unknown, functionName: string, args?: readonly unknown[]): Promise<any> =>
    client.readContract({address, abi, functionName, args, blockNumber: at} as never);
  const [count, fundingToken, decimals] = await Promise.all([
    read(registry, projectRegistryAbi, 'projectCount'), read(registry, projectRegistryAbi, 'fundingToken'), read(token, mockUSDCAbi, 'decimals'),
  ]);
  check(count === 2n && fundingToken === token && decimals === 6, `Registry/token at ${at}`);
  const projects = await Promise.all(baseline.projects.map(async (old: any, index: number) => {
    const [record, id, reverse] = await Promise.all([
      read(registry, projectRegistryAbi, 'getProject', [old.id]), read(registry, projectRegistryAbi, 'projectIdAt', [BigInt(index)]),
      read(registry, projectRegistryAbi, 'projectIdByEscrow', [old.escrow]),
    ]);
    check(record.escrow === old.escrow && record.creator === creator && id === old.id && reverse === old.id, `project ${index} identity at ${at}`);
    const fields = Object.keys(old.state);
    const values = await Promise.all(fields.map(field => read(old.escrow, milestoneEscrowAbi, field)));
    const state = Object.fromEntries(fields.map((field, i) => [field, String(values[i])]));
    const milestones = await Promise.all([0n, 1n].map(async id => {
      const m = await read(old.escrow, milestoneEscrowAbi, 'getMilestone', [id]);
      return Object.fromEntries(Object.entries(m).map(([k,v]) => [k, String(v)]));
    }));
    const escrowTokenRaw = String(await read(token, mockUSDCAbi, 'balanceOf', [old.escrow]));
    const accounts = await Promise.all([creator, reviewer].map(async account => ({account,
      contributionRaw: String(await read(old.escrow, milestoneEscrowAbi, 'contributions', [account])),
      allowanceRaw: String(await read(token, mockUSDCAbi, 'allowance', [account, old.escrow])),
      refundClaimed: await read(old.escrow, milestoneEscrowAbi, 'refundClaimed', [account]),
    })));
    return {id: old.id, escrow: old.escrow, state, milestones, escrowTokenRaw, accounts};
  }));
  const wallets = await Promise.all([creator, reviewer].map(async account => ({account,
    ethWei: String(await client.getBalance({address: account, blockNumber: at})),
    tokenRaw: String(await read(token, mockUSDCAbi, 'balanceOf', [account])),
    nonce: await client.getTransactionCount({address: account, blockNumber: at}),
  })));
  return {blockNumber: String(at), projects, wallets};
}
const before = await snapshot(receipt.blockNumber - 1n);
const after = await snapshot(receipt.blockNumber);
const current = await snapshot(head.number);
check(isDeepStrictEqual(before.projects, baseline.projects), 'all project state before review matches pre-sign snapshot');
const expected = structuredClone(baseline.projects);
expected[1].milestones[0].state = '3';
check(isDeepStrictEqual(after.projects, expected), 'only B milestone 0 Submitted to Approved at receipt; all accounting/A invariant');
check(isDeepStrictEqual(current.projects, expected), 'current state/accounting match receipt; no finalize yet');
for (let i = 0; i < 2; i++) {
  const old = baseline.wallets[i];
  check(before.wallets[i].tokenRaw === old.tokenRaw && before.wallets[i].nonce === old.latestNonce
    && before.wallets[i].ethWei === old.ethWei, 'pre-review wallet accounting');
  check(after.wallets[i].tokenRaw === old.tokenRaw && current.wallets[i].tokenRaw === old.tokenRaw, 'wallet token balances unchanged');
  check(after.wallets[i].nonce === old.latestNonce + (i === 1 ? 1 : 0) && current.wallets[i].nonce === after.wallets[i].nonce,
    'only one Reviewer transaction');
}
const reviewerFee = receipt.gasUsed * receipt.effectiveGasPrice;
check(BigInt(before.wallets[1].ethWei) - BigInt(after.wallets[1].ethWei) === reviewerFee, 'Reviewer ETH delta equals receipt gas fee');
check(before.wallets[0].ethWei === after.wallets[0].ethWei && after.wallets[0].ethWei === current.wallets[0].ethWei,
  'Creator ETH unchanged');
check(after.wallets[1].ethWei === current.wallets[1].ethWei, 'Reviewer ETH unchanged since receipt');
const pendingNonces = await Promise.all([creator, reviewer].map(address => client.getTransactionCount({address, blockTag: 'pending'})));
check(pendingNonces.every((nonce,i) => nonce === current.wallets[i].nonce), 'no pending wallet transaction');
console.log(JSON.stringify(normalize({status: 'REVIEW_0_RECEIPT_EVENT_RPC_ACCOUNTING_ISOLATION_PASS', checkedAt: new Date().toISOString(), chainId,
  transactionHash: hash, transaction: tx, receipt, decodedEvent: event, receiptBlockTimestamp: mined.timestamp, gasFeeWei: reviewerFee,
  before, after, current, pendingNonces,
  browser: 'Pre-sign B Reviewer browser gate passed at block 11800141. Post-review B and A Reload still pending; no browser state inferred from receipt.'
}), null, 2));
