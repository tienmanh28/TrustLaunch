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
const pre = JSON.parse(readFileSync(resolve(root, 'submit-1-pre-sign-2026-09-29.json'), 'utf8'));
const finalized = JSON.parse(readFileSync(resolve(root, 'finalize-0-receipt-verification-2026-09-29.json'), 'utf8'));
const reviewPre = JSON.parse(readFileSync(resolve(root, 'review-0-pre-sign-2026-09-28.json'), 'utf8'));
function check(ok: unknown, label: string): asserts ok { if (!ok) throw new Error(`FAIL: ${label}`); }
check(pre.status === 'FINALIZE_0_BROWSER_RPC_CLOSED_SUBMIT_1_PREPARATION_PASS', 'Submit 1 pre-sign evidence');
const hash = '0x4123b90a957b2a0609fc2298d7e9ebc988aa08729144b1a125e759b614f5427e' as const;
const creator = pre.action.sender as Address;
const reviewer = pre.fresh.projectB.state.reviewer as Address;
const escrowA = pre.fresh.projectA.escrow as Address;
const escrowB = pre.action.target as Address;
const token = pre.fresh.projectB.state.fundingToken as Address;
const registry = reviewPre.registry as Address;
const read = (at: bigint, address: Address, abi: unknown, functionName: string, args?: readonly unknown[]): Promise<any> =>
  client.readContract({address, abi, functionName, args, blockNumber: at} as never);
const [chainId, tx, receipt, head] = await Promise.all([
  client.getChainId(), client.getTransaction({hash}), client.getTransactionReceipt({hash}), client.getBlock(),
]);
check(chainId === 11155111 && tx.chainId === 11155111 && receipt.status === 'success', 'Sepolia successful receipt');
check(receipt.transactionHash.toLowerCase() === hash && receipt.from.toLowerCase() === creator.toLowerCase()
  && tx.from.toLowerCase() === creator.toLowerCase() && tx.value === 0n
  && tx.nonce === pre.fresh.creatorNonce, 'Creator sender, value, nonce');
const expectedInput = pre.action.calldata.toLowerCase();
const actualInput = tx.input.toLowerCase();
const packedCall = escrowB.slice(2).toLowerCase() + '0'.repeat(64) + expectedInput.slice(2);
check(tx.to?.toLowerCase() === escrowB.toLowerCase() ? actualInput === expectedInput
  : actualInput.includes(packedCall) && actualInput.indexOf(expectedInput.slice(2)) === actualInput.lastIndexOf(expectedInput.slice(2)),
  'direct or packed one inner B submitEvidence(1) exact calldata');
const mined = await client.getBlock({blockNumber: receipt.blockNumber});
check(mined.hash === receipt.blockHash && receipt.blockNumber > BigInt(pre.fresh.blockNumber), 'canonical post-pre-sign receipt block');
const bLogs = receipt.logs.filter(log => log.address.toLowerCase() === escrowB.toLowerCase());
check(bLogs.length === 1, 'one B escrow event');
const event = decodeEventLog({abi: milestoneEscrowAbi, ...bLogs[0]});
check(event.eventName === 'EvidenceSubmitted' && event.args.milestoneId === 1n
  && event.args.attempt === 1 && event.args.evidenceHash.toLowerCase() === pre.evidence.keccak256.toLowerCase()
  && event.args.evidenceURI === pre.evidence.uri
  && event.args.reviewDeadline === mined.timestamp + 172800n, 'EvidenceSubmitted(1,1,hash,URI,reviewDeadline)');
check(receipt.logs.every(log => ![token, escrowA, registry].some(address => address.toLowerCase() === log.address.toLowerCase())),
  'no token Transfer or A/Registry event in receipt');

async function projectAt(index: number, at: bigint) {
  const old = finalized.current.projects[index];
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
check(isDeepStrictEqual(before.projects, finalized.current.projects), 'all A/B state before Submit 1 matches Finalize 0 baseline');
const expected = structuredClone(finalized.current.projects);
expected[1].milestones[1].state = '2'; // Submitted
expected[1].milestones[1].evidenceHash = pre.evidence.keccak256;
expected[1].milestones[1].evidenceURI = pre.evidence.uri;
expected[1].milestones[1].reviewDeadline = String(mined.timestamp + 172800n);
check(isDeepStrictEqual(after.projects, expected), 'only B milestone 1 evidence/submitted/deadline changed at receipt');
check(isDeepStrictEqual(current.projects, expected), 'head still exact post-submit state; no review/finalize/withdraw');
check(before.creatorTokenRaw === after.creatorTokenRaw && after.creatorTokenRaw === current.creatorTokenRaw
  && before.reviewerTokenRaw === after.reviewerTokenRaw && after.reviewerTokenRaw === current.reviewerTokenRaw,
  'wallet token balances unchanged');
check(before.creatorNonce === pre.fresh.creatorNonce && after.creatorNonce === before.creatorNonce + 1
  && current.creatorNonce === after.creatorNonce && before.reviewerNonce === pre.fresh.reviewerNonce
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
let browserSnapshot: Awaited<ReturnType<typeof snapshot>> | undefined;
const browserBlockInput = process.env.BROWSER_B_SNAPSHOT_BLOCK;
if (browserBlockInput !== undefined) {
  check(/^\d+$/.test(browserBlockInput), 'browser block format');
  const browserBlock = BigInt(browserBlockInput);
  check(browserBlock >= receipt.blockNumber && browserBlock <= head.number, 'browser block after receipt and before head');
  browserSnapshot = await snapshot(browserBlock);
  check(isDeepStrictEqual(browserSnapshot.projects, expected), 'B/A exact browser block match post-Submit 1 baseline');
}
let aBrowserSnapshot: Awaited<ReturnType<typeof snapshot>> | undefined;
const aBrowserBlockInput = process.env.BROWSER_A_SNAPSHOT_BLOCK;
if (aBrowserBlockInput !== undefined) {
  check(/^\d+$/.test(aBrowserBlockInput), 'A browser block format');
  const browserBlock = BigInt(aBrowserBlockInput);
  check(browserBlock >= receipt.blockNumber && browserBlock <= head.number, 'A browser block after receipt and before head');
  aBrowserSnapshot = await snapshot(browserBlock);
  check(isDeepStrictEqual(aBrowserSnapshot.projects, expected), 'A/B exact A browser block match post-Submit 1 baseline');
}
const normalize = (value: unknown) => JSON.parse(JSON.stringify(value, (_, field) => typeof field === 'bigint' ? String(field) : field));
console.log(JSON.stringify(normalize({status: 'SUBMIT_1_RECEIPT_EVENT_RPC_ACCOUNTING_A_ISOLATION_PASS',
  checkedAt: new Date().toISOString(), chainId, transactionHash: hash, transaction: tx, receipt,
  decodedEvent: event, receiptBlockTimestamp: mined.timestamp, gasFeeWei, before, after, current,
  creatorPendingNonce, reviewerPendingNonce, browserSnapshot, aBrowserSnapshot,
  browser: 'Post-Submit 1 B and A Reload pending; do not close checkpoint from RPC/indexer alone.'
}), null, 2));
