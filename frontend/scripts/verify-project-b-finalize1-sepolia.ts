import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {createPublicClient, decodeEventLog, http, type Address} from 'viem';
import {sepolia} from 'viem/chains';
import {milestoneEscrowAbi, mockUSDCAbi} from '../src/blockchain/abi';
import {projectRegistryAbi} from '../src/blockchain/registry';

// Receipt and state verification only. Never signs or sends a transaction.
if (!process.env.INDEX_RPC_URL?.startsWith('https://')) throw new Error('Provide INDEX_RPC_URL');
const client = createPublicClient({chain: sepolia, transport: http(process.env.INDEX_RPC_URL, {timeout: 15000, retryCount: 1})});
const root = resolve(import.meta.dirname, '../../docs/evidence/phase2-sepolia-b');
const pre = JSON.parse(readFileSync(resolve(root, 'finalize-1-pre-sign-2026-09-29.json'), 'utf8'));
const review = JSON.parse(readFileSync(resolve(root, 'review-1-receipt-verification-2026-09-29.json'), 'utf8'));
const reviewPre = JSON.parse(readFileSync(resolve(root, 'review-0-pre-sign-2026-09-28.json'), 'utf8'));
function check(ok: unknown, label: string): asserts ok { if (!ok) throw new Error(`FAIL: ${label}`); }
check(pre.status === 'FINALIZE_1_CREATOR_BROWSER_RPC_PRE_SIGN_PASS' && review.status === 'REVIEW_1_RECEIPT_EVENT_RPC_ACCOUNTING_A_ISOLATION_PASS', 'Finalize 1 pre-sign and Review 1 receipt evidence');
const hash = '0x4023687e45c86300daf7dc306bb519876d81739ec75d0e9c7636091ca62ad832' as const;
const creator = pre.action.sender as Address;
const reviewer = pre.projects[1].state.reviewer as Address;
const escrowA = pre.projects[0].escrow as Address;
const escrowB = pre.action.target as Address;
const token = pre.projects[1].state.fundingToken as Address;
const registry = reviewPre.registry as Address;
const read = (at: bigint, address: Address, abi: unknown, functionName: string, args?: readonly unknown[]): Promise<any> =>
  client.readContract({address, abi, functionName, args, blockNumber: at} as never);
const [chainId, tx, receipt, head] = await Promise.all([
  client.getChainId(), client.getTransaction({hash}), client.getTransactionReceipt({hash}), client.getBlock(),
]);
check(chainId === 11155111 && tx.chainId === 11155111 && receipt.status === 'success', 'Sepolia successful receipt');
check(receipt.transactionHash.toLowerCase() === hash && receipt.from.toLowerCase() === creator.toLowerCase()
  && tx.from.toLowerCase() === creator.toLowerCase() && tx.value === 0n
  && tx.nonce === pre.creator.latestNonce, 'Creator sender, value, nonce');
const expectedInput = pre.action.calldata.toLowerCase();
const actualInput = tx.input.toLowerCase();
const packedCall = escrowB.slice(2).toLowerCase() + '0'.repeat(64) + expectedInput.slice(2);
check(tx.to?.toLowerCase() === escrowB.toLowerCase() ? actualInput === expectedInput
  : actualInput.includes(packedCall) && actualInput.indexOf(expectedInput.slice(2)) === actualInput.lastIndexOf(expectedInput.slice(2)),
  'direct or packed one inner B finalizeMilestone(1) exact calldata');
check(tx.to?.toLowerCase() === escrowB.toLowerCase()
  || actualInput.split(escrowB.slice(2).toLowerCase()).length === 2
    && !actualInput.includes(escrowA.slice(2).toLowerCase()),
  'one B target occurrence and no A target in executor calldata');
const mined = await client.getBlock({blockNumber: receipt.blockNumber});
check(mined.hash === receipt.blockHash && receipt.blockNumber > BigInt(pre.blockNumber), 'canonical post-pre-sign receipt block');
const bLogs = receipt.logs.filter(log => log.address.toLowerCase() === escrowB.toLowerCase());
check(bLogs.length === 1, 'one B escrow event');
const event = decodeEventLog({abi: milestoneEscrowAbi, ...bLogs[0]});
check(event.eventName === 'MilestoneFinalized' && event.args.milestoneId === 1n
  && event.args.releaseCredit === 700000000n, 'MilestoneFinalized(1, 700 mUSDC)');
check(receipt.logs.every(log => ![token, escrowA, registry].some(address => address.toLowerCase() === log.address.toLowerCase())),
  'no token Transfer or A/Registry event in receipt');

async function projectAt(index: number, at: bigint) {
  const old = review.current.projects[index];
  const escrow = old.escrow as Address;
  const [record, id, reverse, escrowTokenRaw] = await Promise.all([
    read(at, registry, projectRegistryAbi, 'getProject', [old.id]),
    read(at, registry, projectRegistryAbi, 'projectIdAt', [BigInt(index)]),
    read(at, registry, projectRegistryAbi, 'projectIdByEscrow', [escrow]),
    read(at, token, mockUSDCAbi, 'balanceOf', [escrow]),
  ]);
  check(record.escrow.toLowerCase() === escrow.toLowerCase() && record.creator.toLowerCase() === creator.toLowerCase()
    && id === old.id && reverse === old.id, `project ${index} Registry identity at ${at}`);
  const fields = Object.keys(old.state);
  const values = await Promise.all(fields.map(field => read(at, escrow, milestoneEscrowAbi, field)));
  const state = Object.fromEntries(fields.map((field, i) => [field, String(values[i])]));
  const milestones = await Promise.all([0n, 1n].map(async milestoneId =>
    Object.fromEntries(Object.entries(await read(at, escrow, milestoneEscrowAbi, 'getMilestone', [milestoneId]))
      .map(([key, value]) => [key, String(value)]))));
  const accounts = await Promise.all([creator, reviewer].map(async account => ({account,
    contributionRaw: String(await read(at, escrow, milestoneEscrowAbi, 'contributions', [account])),
    allowanceRaw: String(await read(at, token, mockUSDCAbi, 'allowance', [account, escrow])),
    refundClaimed: await read(at, escrow, milestoneEscrowAbi, 'refundClaimed', [account]),
  })));
  return {id: old.id, escrow, state, milestones, escrowTokenRaw: String(escrowTokenRaw), accounts};
}
async function snapshot(at: bigint) {
  const [a, b, creatorTokenRaw, reviewerTokenRaw, creatorEthWei, creatorNonce, reviewerNonce] = await Promise.all([
    projectAt(0, at), projectAt(1, at),
    read(at, token, mockUSDCAbi, 'balanceOf', [creator]), read(at, token, mockUSDCAbi, 'balanceOf', [reviewer]),
    client.getBalance({address: creator, blockNumber: at}),
    client.getTransactionCount({address: creator, blockNumber: at}),
    client.getTransactionCount({address: reviewer, blockNumber: at}),
  ]);
  return {blockNumber: String(at), projects: [a, b], creatorTokenRaw: String(creatorTokenRaw),
    reviewerTokenRaw: String(reviewerTokenRaw), creatorEthWei: String(creatorEthWei), creatorNonce, reviewerNonce};
}
const before = await snapshot(receipt.blockNumber - 1n);
const after = await snapshot(receipt.blockNumber);
const current = await snapshot(head.number);
check(isDeepStrictEqual(before.projects, review.current.projects), 'all A/B state before finalize matches Review 1 baseline');
const expected = structuredClone(review.current.projects);
expected[1].state.projectState = '3'; // Completed
expected[1].state.totalReleaseCredited = '1000000000';
expected[1].state.creatorWithdrawable = '1000000000';
expected[1].milestones[1].state = '5'; // Released
check(isDeepStrictEqual(after.projects, expected), 'exact B Approved→Released/Completed and +700 credit; all A/accounting/token invariant at receipt');
check(isDeepStrictEqual(current.projects, expected), 'head still exact post-finalize state; no extra release or withdrawal');
check(before.creatorTokenRaw === after.creatorTokenRaw && after.creatorTokenRaw === current.creatorTokenRaw
  && before.reviewerTokenRaw === after.reviewerTokenRaw && after.reviewerTokenRaw === current.reviewerTokenRaw,
  'wallet token balances unchanged');
check(before.creatorNonce === pre.creator.latestNonce && after.creatorNonce === before.creatorNonce + 1
  && current.creatorNonce === after.creatorNonce && before.reviewerNonce === pre.reviewer.latestNonce
  && current.reviewerNonce === before.reviewerNonce, 'exactly one Creator wallet tx; Reviewer unchanged');
const gasFeeWei = receipt.gasUsed * receipt.effectiveGasPrice;
check(BigInt(before.creatorEthWei) - BigInt(after.creatorEthWei) === gasFeeWei
  && after.creatorEthWei === current.creatorEthWei, 'Creator ETH decrease equals gas fee only');
const [creatorPendingNonce, reviewerPendingNonce] = await Promise.all([
  client.getTransactionCount({address: creator, blockTag: 'pending'}),
  client.getTransactionCount({address: reviewer, blockTag: 'pending'}),
]);
check(creatorPendingNonce === current.creatorNonce && reviewerPendingNonce === current.reviewerNonce,
  'no pending Creator/Reviewer transaction');
const b = current.projects[1];
check(BigInt(b.state.creatorWithdrawable) + BigInt(b.state.remainingRefundPool) <= BigInt(b.escrowTokenRaw)
  && BigInt(b.state.totalReleaseCredited) + BigInt(b.state.refundPool) <= BigInt(b.state.totalContributed)
  && BigInt(b.state.creatorWithdrawable) + BigInt(b.state.totalCreatorWithdrawn) === BigInt(b.state.totalReleaseCredited),
  'solvency/credit/refund invariants');
const normalize = (value: unknown) => JSON.parse(JSON.stringify(value, (_, field) => typeof field === 'bigint' ? String(field) : field));
console.log(JSON.stringify(normalize({status: 'FINALIZE_1_RECEIPT_EVENT_RPC_ACCOUNTING_A_ISOLATION_PASS',
  checkedAt: new Date().toISOString(), chainId, transactionHash: hash, transaction: tx, receipt,
  decodedEvent: event, receiptBlockTimestamp: mined.timestamp, gasFeeWei, before, after, current,
  creatorPendingNonce, reviewerPendingNonce,
  browser: 'Post-Finalize 1 B and A Reload pending; do not close checkpoint from RPC/indexer alone.'
}), null, 2));
