import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {createPublicClient, encodeFunctionData, http, type Address} from 'viem';
import {sepolia} from 'viem/chains';
import {milestoneEscrowAbi, mockUSDCAbi} from '../src/blockchain/abi';
import {projectRegistryAbi} from '../src/blockchain/registry';

// Read-only review preparation or selected-action pre-sign; never sends a transaction.
if (!process.env.INDEX_RPC_URL?.startsWith('https://')) throw new Error('Provide INDEX_RPC_URL');
const client = createPublicClient({chain: sepolia, transport: http(process.env.INDEX_RPC_URL, {timeout: 15000, retryCount: 1})});
const root = resolve(import.meta.dirname, '../../docs/evidence/phase2-sepolia-b');
const submitted = JSON.parse(readFileSync(resolve(root, 'review-1-receipt-verification-2026-09-29.json'), 'utf8'));
const reviewPre = JSON.parse(readFileSync(resolve(root, 'review-0-pre-sign-2026-09-28.json'), 'utf8'));
function check(ok: unknown, label: string): asserts ok { if (!ok) throw new Error(`FAIL: ${label}`); }
check(submitted.status === 'REVIEW_1_RECEIPT_EVENT_RPC_ACCOUNTING_A_ISOLATION_PASS', 'Review 1 receipt baseline');
const expected = submitted.current.projects as any[];
const registry = reviewPre.registry as Address;
const creator = expected[0].state.creator as Address;
const reviewer = expected[0].state.reviewer as Address;
const token = expected[0].state.fundingToken as Address;
const escrowB = expected[1].escrow as Address;
const read = (at: bigint, address: Address, abi: unknown, functionName: string, args?: readonly unknown[]): Promise<any> =>
  client.readContract({address, abi, functionName, args, blockNumber: at} as never);
async function projectAt(index: number, at: bigint) {
  const old = expected[index];
  const escrow = old.escrow as Address;
  const [record, id, reverse, code, escrowTokenRaw] = await Promise.all([
    read(at, registry, projectRegistryAbi, 'getProject', [old.id]),
    read(at, registry, projectRegistryAbi, 'projectIdAt', [BigInt(index)]),
    read(at, registry, projectRegistryAbi, 'projectIdByEscrow', [escrow]),
    client.getCode({address: escrow, blockNumber: at}),
    read(at, token, mockUSDCAbi, 'balanceOf', [escrow]),
  ]);
  check(record.escrow.toLowerCase() === escrow.toLowerCase() && record.creator.toLowerCase() === creator.toLowerCase()
    && id === old.id && reverse === old.id && !!code && code !== '0x', `project ${index} Registry/code at ${at}`);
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
  const project = {id: old.id, escrow, state, milestones, escrowTokenRaw: String(escrowTokenRaw), accounts};
  check(isDeepStrictEqual(project, old), `project ${index} unchanged since Review 1 at ${at}`);
  return project;
}
const [chainId, block] = await Promise.all([client.getChainId(), client.getBlock()]);
check(chainId === 11155111, 'Sepolia chain');
const at = block.number;
const browserBBlock = 11802423n;
const browserABlock = 11802429n;
const signingBrowserBlockInput = process.env.FINALIZE_1_BROWSER_B_BLOCK;
check(!signingBrowserBlockInput || /^\d+$/.test(signingBrowserBlockInput), 'Creator browser block format');
const signingBrowserBlock = signingBrowserBlockInput ? BigInt(signingBrowserBlockInput) : undefined;
check(at >= browserABlock && browserBBlock >= BigInt(submitted.receipt.blockNumber), 'browser blocks after receipt and no later than head');
check(signingBrowserBlock === undefined || signingBrowserBlock >= browserBBlock && signingBrowserBlock <= at,
  'Creator browser block after Review 1 closure and no later than head');
const browserProjects = await Promise.all([projectAt(0, browserABlock), projectAt(1, browserBBlock)]);
const signingBrowserProject = signingBrowserBlock === undefined ? undefined : await projectAt(1, signingBrowserBlock);
const [aBrowserLogs, bBrowserLogs] = await Promise.all([
  client.getLogs({address: expected[0].escrow as Address, fromBlock: BigInt(submitted.receipt.blockNumber) + 1n, toBlock: browserABlock}),
  client.getLogs({address: escrowB, fromBlock: BigInt(submitted.receipt.blockNumber) + 1n, toBlock: browserBBlock}),
]);
check(aBrowserLogs.length === 0 && bBrowserLogs.length === 0, 'no post-Review escrow events before browser snapshots');
const signingBrowserLogs = signingBrowserBlock === undefined ? undefined : await client.getLogs({
  address: escrowB, fromBlock: browserBBlock + 1n, toBlock: signingBrowserBlock,
});
check(signingBrowserLogs === undefined || signingBrowserLogs.length === 0, 'no B escrow event before Creator browser snapshot');
const [registryCount, registryToken, decimals, a, b, creatorEthWei, reviewerEthWei, reviewerTokenRaw,
  reviewerNonce, reviewerPendingNonce, creatorNonce, creatorPendingNonce, gasPriceWei] = await Promise.all([
    read(at, registry, projectRegistryAbi, 'projectCount'),
    read(at, registry, projectRegistryAbi, 'fundingToken'),
    read(at, token, mockUSDCAbi, 'decimals'),
    projectAt(0, at), projectAt(1, at),
    client.getBalance({address: creator, blockNumber: at}),
    client.getBalance({address: reviewer, blockNumber: at}),
    read(at, token, mockUSDCAbi, 'balanceOf', [reviewer]),
    client.getTransactionCount({address: reviewer, blockTag: 'latest'}),
    client.getTransactionCount({address: reviewer, blockTag: 'pending'}),
    client.getTransactionCount({address: creator, blockTag: 'latest'}),
    client.getTransactionCount({address: creator, blockTag: 'pending'}),
    client.getGasPrice(),
  ]);
check(registryCount === 2n && registryToken.toLowerCase() === token.toLowerCase() && decimals === 6,
  'Registry/token/decimals');
check(reviewerNonce === submitted.current.reviewerNonce && reviewerPendingNonce === reviewerNonce
  && creatorNonce === submitted.current.creatorNonce && creatorPendingNonce === creatorNonce,
  'no new Creator/Reviewer wallet transaction since Review 1');
check(reviewerEthWei >= 20_000_000_000_000_000n && String(reviewerTokenRaw) === submitted.current.reviewerTokenRaw,
  'Reviewer operating ETH and token unchanged');
check(a.state.projectState === '0' && a.milestones.every((m: any) => m.state === '0')
  && b.state.projectState === '1' && b.state.currentMilestoneId === '1'
  && b.milestones[0].state === '5' && b.milestones[1].state === '3'
  && b.milestones[1].rejectionCount === '0' && b.milestones[1].retryDeadline === '0',
  'A isolation and B current Approved milestone 1');
check(b.milestones[0].allocation === '300000000' && b.milestones[1].allocation === '700000000', 'B milestone allocations');
check(b.state.totalContributed === '1000000000' && b.state.totalReleaseCredited === '300000000'
  && b.state.creatorWithdrawable === '300000000' && b.state.remainingRefundPool === '0'
  && b.escrowTokenRaw === '1000000000', 'B accounting');
check(b.state.totalCreatorWithdrawn === '0' && b.state.refundPool === '0' && b.state.totalRefunded === '0', 'no withdraw/refund');
check(creatorEthWei >= 20_000_000_000_000_000n, 'Creator operating ETH');
const action = {functionName: 'finalizeMilestone', args: ['1'], calldata: encodeFunctionData({abi: milestoneEscrowAbi, functionName: 'finalizeMilestone', args: [1n]}), valueWei: '0'};
await client.simulateContract({account: creator, address: escrowB, abi: milestoneEscrowAbi, functionName: 'finalizeMilestone', args: [1n], blockNumber: at});
const directGasEstimate = await client.estimateContractGas({account: creator, address: escrowB, abi: milestoneEscrowAbi, functionName: 'finalizeMilestone', args: [1n], blockNumber: at});
check(creatorEthWei > directGasEstimate * gasPriceWei * 2n, 'Creator 2x direct gas budget');
const expectedAfter = {projectState: 'Completed', currentMilestoneId: '1', milestone0: 'Released', milestone1: 'Released', totalReleaseCreditedRaw: '1000000000', creatorWithdrawableRaw: '1000000000', totalCreatorWithdrawnRaw: '0', totalContributedRaw: '1000000000', escrowTokenRaw: '1000000000', refundPoolRaw: '0', remainingRefundPoolRaw: '0', totalRefundedRaw: '0', expectedEvent: {name: 'MilestoneFinalized', milestoneId: '1', releaseCreditRaw: '700000000'}, expectedTokenTransfers: 0, projectA: 'unchanged'};
check(BigInt(expectedAfter.totalReleaseCreditedRaw) === BigInt(b.milestones[0].allocation) + BigInt(b.milestones[1].allocation) && BigInt(expectedAfter.creatorWithdrawableRaw) <= BigInt(expectedAfter.escrowTokenRaw), 'post-finalize accounting solvent and no double-credit');
console.log(JSON.stringify({status: signingBrowserBlock === undefined
  ? 'REVIEW_1_BROWSER_RPC_CLOSED_FINALIZE_1_PREPARATION_PASS'
  : 'FINALIZE_1_CREATOR_BROWSER_RPC_PRE_SIGN_PASS',
  checkedAt: new Date().toISOString(), chainId, blockNumber: String(at), blockTimestamp: String(block.timestamp), registry, token,
  browser: {projectA: {blockNumber: String(browserABlock), project: browserProjects[0], newEscrowLogs: aBrowserLogs.length}, projectB: {blockNumber: String(browserBBlock), project: browserProjects[1], newEscrowLogs: bBrowserLogs.length}},
  creatorBrowser: signingBrowserBlock === undefined ? undefined : {blockNumber: String(signingBrowserBlock), projectB: signingBrowserProject, newEscrowLogs: signingBrowserLogs?.length},
  projects: [a, b], creator: {account: creator, ethWei: String(creatorEthWei), latestNonce: creatorNonce, pendingNonce: creatorPendingNonce},
  reviewer: {account: reviewer, ethWei: String(reviewerEthWei), tokenRaw: String(reviewerTokenRaw), latestNonce: reviewerNonce, pendingNonce: reviewerPendingNonce},
  action: {sender: creator, target: escrowB, ...action}, simulation: 'PASS', directGasEstimate: String(directGasEstimate), gasPriceWei: String(gasPriceWei), expectedAfter,
  signingGate: signingBrowserBlock === undefined
    ? 'CLOSED: browser still connected as Reviewer; require Creator browser/provider fresh snapshot before a Creator signature'
    : 'ELIGIBLE_FOR_ONE_FINALIZE_1_SIGNATURE_SUBJECT_TO_FINAL_USER_POPUP_CHECK',
  limitations: 'Direct eth_call and gas estimate exclude MetaMask executor overhead and future state. No transaction sent.'
}, null, 2));
