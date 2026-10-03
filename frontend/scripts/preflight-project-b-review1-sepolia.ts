import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {createPublicClient, encodeFunctionData, http, keccak256, toBytes, type Address} from 'viem';
import {sepolia} from 'viem/chains';
import {milestoneEscrowAbi, mockUSDCAbi} from '../src/blockchain/abi';
import {projectRegistryAbi} from '../src/blockchain/registry';

// Read-only review preparation or selected-action pre-sign; never sends a transaction.
if (!process.env.INDEX_RPC_URL?.startsWith('https://')) throw new Error('Provide INDEX_RPC_URL');
const client = createPublicClient({chain: sepolia, transport: http(process.env.INDEX_RPC_URL, {timeout: 15000, retryCount: 1})});
const root = resolve(import.meta.dirname, '../../docs/evidence/phase2-sepolia-b');
const submitted = JSON.parse(readFileSync(resolve(root, 'submit-1-receipt-verification-2026-09-29.json'), 'utf8'));
const reviewPre = JSON.parse(readFileSync(resolve(root, 'review-0-pre-sign-2026-09-28.json'), 'utf8'));
function check(ok: unknown, label: string): asserts ok { if (!ok) throw new Error(`FAIL: ${label}`); }
check(submitted.status === 'SUBMIT_1_RECEIPT_EVENT_RPC_ACCOUNTING_A_ISOLATION_PASS', 'Submit 1 receipt baseline');
const expected = submitted.current.projects as any[];
const registry = reviewPre.registry as Address;
const creator = expected[0].state.creator as Address;
const reviewer = expected[0].state.reviewer as Address;
const token = expected[0].state.fundingToken as Address;
const escrowB = expected[1].escrow as Address;
const report = readFileSync(resolve(root, 'milestone-1-report-v1.md'));
const criterion = 'Publish the Phase 2 project B milestone 2 report';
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
  check(isDeepStrictEqual(project, old), `project ${index} unchanged since Submit 1 at ${at}`);
  return project;
}
const [chainId, block] = await Promise.all([client.getChainId(), client.getBlock()]);
check(chainId === 11155111, 'Sepolia chain');
const at = block.number;
const browserBlock = process.env.BROWSER_SNAPSHOT_BLOCK ? BigInt(process.env.BROWSER_SNAPSHOT_BLOCK) : undefined;
check(browserBlock === undefined || browserBlock <= at, 'browser block no later than head');
check(!process.env.REVIEW_ACTION || process.env.REVIEW_ACTION === 'approve', 'supported selected review action');
const browserProjects = browserBlock === undefined ? undefined : await Promise.all([
  projectAt(0, browserBlock), projectAt(1, browserBlock),
]);
const [registryCount, registryToken, decimals, a, b, reviewerEthWei, reviewerTokenRaw,
  reviewerNonce, reviewerPendingNonce, creatorNonce, creatorPendingNonce, gasPriceWei] = await Promise.all([
    read(at, registry, projectRegistryAbi, 'projectCount'),
    read(at, registry, projectRegistryAbi, 'fundingToken'),
    read(at, token, mockUSDCAbi, 'decimals'),
    projectAt(0, at), projectAt(1, at),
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
  'no new Creator/Reviewer wallet transaction');
check(reviewerEthWei >= 20_000_000_000_000_000n && String(reviewerTokenRaw) === submitted.current.reviewerTokenRaw,
  'Reviewer operating ETH and token unchanged');
check(a.state.projectState === '0' && a.milestones.every((m: any) => m.state === '0')
  && b.state.projectState === '1' && b.state.currentMilestoneId === '1'
  && b.milestones[0].state === '5' && b.milestones[1].state === '2'
  && b.milestones[1].rejectionCount === '0' && b.milestones[1].retryDeadline === '0',
  'A isolation and B current Submitted milestone 1');
check(block.timestamp <= BigInt(b.milestones[1].reviewDeadline), 'review deadline still open');
check(b.milestones[1].criteriaHash === keccak256(toBytes(criterion))
  && report.toString('utf8').includes(`Criterion: ${criterion}.`), 'criterion commitment/report content');
check(report.length === 1628 && keccak256(report) === b.milestones[1].evidenceHash
  && b.milestones[1].evidenceURI === 'ipfs://bafkreihsh27sn266yetqaji7guegcfkcl4hroupazp3dcnxpu7wumlkv6a',
  'submitted evidence matches frozen report/hash/URI');
check(b.state.totalContributed === '1000000000' && b.state.totalReleaseCredited === '300000000'
  && b.state.creatorWithdrawable === '300000000' && b.state.remainingRefundPool === '0'
  && b.escrowTokenRaw === '1000000000', 'B accounting');
const publicReadback = [];
for (const gateway of ['https://gateway.pinata.cloud/ipfs/', 'https://ipfs.filebase.io/ipfs/']) {
  const response = await fetch(gateway + b.milestones[1].evidenceURI.slice(7), {signal: AbortSignal.timeout(15000)});
  check(response.ok, `${gateway} HTTP ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  check(Buffer.from(bytes).equals(report) && keccak256(bytes) === b.milestones[1].evidenceHash,
    `${gateway} exact report bytes`);
  publicReadback.push({gateway, status: response.status, bytes: bytes.length, hash: keccak256(bytes)});
}
const choices = [];
const requestedChoices: ('approveMilestone' | 'rejectMilestone')[] = process.env.REVIEW_ACTION === 'approve'
  ? ['approveMilestone'] : ['approveMilestone', 'rejectMilestone'];
for (const functionName of requestedChoices) {
  await client.simulateContract({account: reviewer, address: escrowB, abi: milestoneEscrowAbi,
    functionName, args: [1n], blockNumber: at});
  const directGasEstimate = await client.estimateContractGas({account: reviewer, address: escrowB,
    abi: milestoneEscrowAbi, functionName, args: [1n], blockNumber: at});
  check(reviewerEthWei > directGasEstimate * gasPriceWei * 2n, `${functionName} direct gas budget`);
  choices.push({functionName, args: ['1'], calldata: encodeFunctionData({abi: milestoneEscrowAbi,
    functionName, args: [1n]}), simulation: 'PASS', directGasEstimate: String(directGasEstimate)});
}
console.log(JSON.stringify({status: process.env.REVIEW_ACTION === 'approve'
  ? 'REVIEW_1_APPROVE_PRE_SIGN_PASS' : 'REVIEW_1_READ_ONLY_PREFLIGHT_BOTH_CHOICES_PASS_SIGNING_CLOSED',
  checkedAt: new Date().toISOString(), chainId, blockNumber: String(at), blockTimestamp: String(block.timestamp),
  browserSnapshot: browserBlock === undefined ? undefined : {blockNumber: String(browserBlock), projects: browserProjects},
  registry, token, projects: [a, b], reviewer: {account: reviewer, ethWei: String(reviewerEthWei),
    tokenRaw: String(reviewerTokenRaw), latestNonce: reviewerNonce, pendingNonce: reviewerPendingNonce},
  creator: {account: creator, latestNonce: creatorNonce, pendingNonce: creatorPendingNonce},
  evidence: {file: 'milestone-1-report-v1.md', bytes: report.length, hash: keccak256(report),
    uri: b.milestones[1].evidenceURI, criterion, publicReadback},
  reviewDeadline: b.milestones[1].reviewDeadline, choices, gasPriceWei: String(gasPriceWei),
  signingGate: process.env.REVIEW_ACTION === 'approve'
    ? 'ELIGIBLE_FOR_ONE_APPROVE_1_SIGNATURE_SUBJECT_TO_FINAL_USER_POPUP_CHECK'
    : 'CLOSED: reviewer content decision and browser Reviewer/provider exact-block evidence required',
  limitations: 'Direct eth_call simulation shows executable action at this block. No transaction sent.'
}, null, 2));
