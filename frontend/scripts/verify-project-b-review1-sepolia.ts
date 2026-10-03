import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {createPublicClient, decodeEventLog, http, type Address} from 'viem';
import {sepolia} from 'viem/chains';
import {milestoneEscrowAbi, mockUSDCAbi} from '../src/blockchain/abi';
import {projectRegistryAbi} from '../src/blockchain/registry';

// Read-only receipt, state and isolation verification. No transaction is sent.
if (!process.env.INDEX_RPC_URL?.startsWith('https://')) throw new Error('Provide INDEX_RPC_URL');
const client = createPublicClient({chain: sepolia, transport: http(process.env.INDEX_RPC_URL, {timeout: 15000, retryCount: 1})});
const root = resolve(import.meta.dirname, '../../docs/evidence/phase2-sepolia-b');
const pre = JSON.parse(readFileSync(resolve(root, 'review-1-approve-pre-sign-2026-09-29.json'), 'utf8'));
if (pre.status !== 'REVIEW_1_APPROVE_PRE_SIGN_PASS' || pre.browserSnapshot?.blockNumber !== '11802313') throw new Error('Review 1 gate evidence missing');
const hash = '0x6cf07803220e39e67431798a169d9414b46c6567bd964a8e27aef077aa4600ce' as const;
const [a, b] = pre.projects;
const creator = pre.creator.account as Address;
const reviewer = pre.reviewer.account as Address;
const escrowA = a.escrow as Address;
const escrowB = b.escrow as Address;
const token = pre.token as Address;
const registry = pre.registry as Address;
const expectedInput = pre.choices[0].calldata.toLowerCase();
function check(ok: unknown, label: string): asserts ok {if (!ok) throw new Error(`FAIL: ${label}`);}
const read = (at: bigint, address: Address, abi: unknown, functionName: string, args?: readonly unknown[]): Promise<any> =>
  client.readContract({address, abi, functionName, args, blockNumber: at} as never);
const [chainId, tx, receipt, head] = await Promise.all([
  client.getChainId(), client.getTransaction({hash}), client.getTransactionReceipt({hash}), client.getBlock(),
]);
check(chainId === 11155111 && tx.chainId === 11155111 && receipt.status === 'success', 'Sepolia successful receipt');
check(tx.from.toLowerCase() === reviewer.toLowerCase() && receipt.from.toLowerCase() === reviewer.toLowerCase()
  && tx.value === 0n && tx.nonce === pre.reviewer.pendingNonce, 'Reviewer sender/value/nonce');
check(receipt.transactionHash.toLowerCase() === hash && receipt.blockNumber > BigInt(pre.blockNumber), 'receipt follows pre-sign');
const actualInput = tx.input.toLowerCase();
const packedCall = escrowB.slice(2).toLowerCase() + '0'.repeat(64) + expectedInput.slice(2);
check(tx.to?.toLowerCase() === escrowB.toLowerCase() ? actualInput === expectedInput
  : actualInput.includes(packedCall) && actualInput.indexOf(expectedInput.slice(2)) === actualInput.lastIndexOf(expectedInput.slice(2)),
  'exactly one direct or packed B approveMilestone(1) call');
const mined = await client.getBlock({blockNumber: receipt.blockNumber});
check(mined.hash === receipt.blockHash, 'canonical receipt block');
const bLogs = receipt.logs.filter(log => log.address.toLowerCase() === escrowB.toLowerCase());
check(bLogs.length === 1, 'exactly one B escrow event');
const event = decodeEventLog({abi: milestoneEscrowAbi, ...bLogs[0]});
check(event.eventName === 'MilestoneDecisionRecorded' && event.args.milestoneId === 1n
  && event.args.approved === true && event.args.rejectionCount === 0, 'approve milestone 1 event');
check(receipt.logs.every(log => ![escrowA, token, registry].some(address => log.address.toLowerCase() === address.toLowerCase())),
  'no Project A/token/Registry event');
async function projectAt(index: number, at: bigint) {
  const old = pre.projects[index];
  const escrow = old.escrow as Address;
  const [record, id, reverse, escrowTokenRaw] = await Promise.all([
    read(at, registry, projectRegistryAbi, 'getProject', [old.id]),
    read(at, registry, projectRegistryAbi, 'projectIdAt', [BigInt(index)]),
    read(at, registry, projectRegistryAbi, 'projectIdByEscrow', [escrow]),
    read(at, token, mockUSDCAbi, 'balanceOf', [escrow]),
  ]);
  check(record.escrow.toLowerCase() === escrow.toLowerCase() && record.creator.toLowerCase() === creator.toLowerCase()
    && id === old.id && reverse === old.id, `Registry project ${index} at ${at}`);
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
  const [projectA, projectB, creatorTokenRaw, reviewerTokenRaw, creatorEthWei, reviewerEthWei, creatorNonce, reviewerNonce] = await Promise.all([
    projectAt(0, at), projectAt(1, at),
    read(at, token, mockUSDCAbi, 'balanceOf', [creator]), read(at, token, mockUSDCAbi, 'balanceOf', [reviewer]),
    client.getBalance({address: creator, blockNumber: at}), client.getBalance({address: reviewer, blockNumber: at}),
    client.getTransactionCount({address: creator, blockNumber: at}), client.getTransactionCount({address: reviewer, blockNumber: at}),
  ]);
  return {blockNumber: String(at), projects: [projectA, projectB], creatorTokenRaw: String(creatorTokenRaw),
    reviewerTokenRaw: String(reviewerTokenRaw), creatorEthWei: String(creatorEthWei), reviewerEthWei: String(reviewerEthWei),
    creatorNonce, reviewerNonce};
}
const before = await snapshot(receipt.blockNumber - 1n);
const after = await snapshot(receipt.blockNumber);
const current = await snapshot(head.number);
check(isDeepStrictEqual(before.projects, pre.projects), 'pre-receipt A/B match pre-sign');
const expected = structuredClone(pre.projects);
expected[1].milestones[1].state = '3';
check(isDeepStrictEqual(after.projects, expected), 'only B milestone 1 Submitted to Approved at receipt');
check(isDeepStrictEqual(current.projects, expected), 'head A/B still exact post-approve state');
check(before.creatorTokenRaw === after.creatorTokenRaw && after.creatorTokenRaw === current.creatorTokenRaw
  && before.reviewerTokenRaw === after.reviewerTokenRaw && after.reviewerTokenRaw === current.reviewerTokenRaw,
  'no wallet token transfer');
check(before.creatorNonce === pre.creator.latestNonce && after.creatorNonce === before.creatorNonce
  && current.creatorNonce === before.creatorNonce && before.reviewerNonce === pre.reviewer.latestNonce
  && after.reviewerNonce === before.reviewerNonce + 1 && current.reviewerNonce === after.reviewerNonce,
  'only one Reviewer nonce spent');
const gasFeeWei = receipt.gasUsed * receipt.effectiveGasPrice;
check(BigInt(before.reviewerEthWei) - BigInt(after.reviewerEthWei) === gasFeeWei
  && after.reviewerEthWei === current.reviewerEthWei && before.creatorEthWei === after.creatorEthWei
  && after.creatorEthWei === current.creatorEthWei, 'only Reviewer paid gas');
const [creatorPendingNonce, reviewerPendingNonce] = await Promise.all([
  client.getTransactionCount({address: creator, blockTag: 'pending'}),
  client.getTransactionCount({address: reviewer, blockTag: 'pending'}),
]);
check(creatorPendingNonce === current.creatorNonce && reviewerPendingNonce === current.reviewerNonce,
  'no Creator/Reviewer pending tx');
const state = current.projects[1].state;
check(state.totalContributed === '1000000000' && state.totalReleaseCredited === '300000000'
  && state.creatorWithdrawable === '300000000' && state.remainingRefundPool === '0'
  && state.totalCreatorWithdrawn === '0' && current.projects[1].escrowTokenRaw === '1000000000',
  'B accounting, no extra credit or withdrawal');
const normalize = (value: unknown) => JSON.parse(JSON.stringify(value, (_, v) => typeof v === 'bigint' ? String(v) : v));
console.log(JSON.stringify(normalize({status: 'REVIEW_1_RECEIPT_EVENT_RPC_ACCOUNTING_A_ISOLATION_PASS',
  checkedAt: new Date().toISOString(), chainId, transactionHash: hash, transaction: tx, receipt,
  decodedEvent: event, receiptBlockTimestamp: mined.timestamp, gasFeeWei,
  before, after, current, creatorPendingNonce, reviewerPendingNonce,
  browser: 'Project B and A post-review Reload exact-block verification pending; checkpoint remains open.'
}), null, 2));
