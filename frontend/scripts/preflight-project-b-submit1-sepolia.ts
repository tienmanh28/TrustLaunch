import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {createHash} from 'node:crypto';
import {createPublicClient, encodeFunctionData, http, keccak256, toBytes, type Address} from 'viem';
import {sepolia} from 'viem/chains';
import {milestoneEscrowAbi, mockUSDCAbi} from '../src/blockchain/abi';
import {projectRegistryAbi} from '../src/blockchain/registry';

// Read-only browser closure and next-step preparation; never sends a transaction.
if (!process.env.INDEX_RPC_URL?.startsWith('https://')) throw new Error('Provide INDEX_RPC_URL');
const client = createPublicClient({chain: sepolia, transport: http(process.env.INDEX_RPC_URL, {timeout: 15000, retryCount: 1})});
const root = resolve(import.meta.dirname, '../../docs/evidence/phase2-sepolia-b');
const finalized = JSON.parse(readFileSync(resolve(root, 'finalize-0-receipt-verification-2026-09-29.json'), 'utf8'));
const reviewPre = JSON.parse(readFileSync(resolve(root, 'review-0-pre-sign-2026-09-28.json'), 'utf8'));
function check(ok: unknown, label: string): asserts ok { if (!ok) throw new Error(`FAIL: ${label}`); }
check(finalized.status === 'FINALIZE_0_RECEIPT_EVENT_RPC_ACCOUNTING_A_ISOLATION_PASS', 'Finalize 0 receipt baseline');
const expected = finalized.current.projects as any[];
const registry = reviewPre.registry as Address;
const token = expected[0].state.fundingToken as Address;
const creator = expected[0].state.creator as Address;
const reviewer = expected[0].state.reviewer as Address;
const bEscrow = expected[1].escrow as Address;
const browserBBlockInput = process.env.BROWSER_B_SNAPSHOT_BLOCK ?? '11802100';
if (!/^\d+$/.test(browserBBlockInput)) throw new Error('BROWSER_B_SNAPSHOT_BLOCK must be a decimal block number');
const browserBBlock = BigInt(browserBBlockInput);
const report = readFileSync(resolve(root, 'milestone-1-report-v1.md'));
const reportHash = keccak256(report);
const reportSha256 = createHash('sha256').update(report).digest('hex');
const evidenceURI = 'ipfs://bafkreihsh27sn266yetqaji7guegcfkcl4hroupazp3dcnxpu7wumlkv6a';
const criterion = 'Publish the Phase 2 project B milestone 2 report';
check(report.length === 1628 && reportHash === '0x9d5ede1b3a43b55d32febd640e32ad8fe993c7c06ac83a72165d3a8d3bd3e61d', 'frozen report bytes/hash');
check(report.toString('utf8').includes(`Criterion: ${criterion}.`), 'report criterion');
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
  check(isDeepStrictEqual(project, old), `project ${index} exact post-Finalize baseline at ${at}`);
  return project;
}
const [chainId, head] = await Promise.all([client.getChainId(), client.getBlock()]);
check(chainId === 11155111 && head.number >= 11802105n && head.number >= browserBBlock, 'Sepolia head after browser blocks');
const browser = await Promise.all([11802105n, browserBBlock].map(async (at, index) => {
  const block = await client.getBlock({blockNumber: at});
  const project = await projectAt(index, at);
  return {project: index === 0 ? 'A' : 'B', blockNumber: String(at), blockHash: block.hash,
    blockTimestamp: String(block.timestamp), ...project};
}));
const at = head.number;
const [a, b, count, registryToken, decimals, creatorEth, creatorToken, creatorNonce,
  creatorPendingNonce, reviewerNonce, reviewerPendingNonce, gasPriceWei] = await Promise.all([
    projectAt(0, at), projectAt(1, at),
    read(at, registry, projectRegistryAbi, 'projectCount'),
    read(at, registry, projectRegistryAbi, 'fundingToken'),
    read(at, token, mockUSDCAbi, 'decimals'),
    client.getBalance({address: creator, blockNumber: at}),
    read(at, token, mockUSDCAbi, 'balanceOf', [creator]),
    client.getTransactionCount({address: creator, blockTag: 'latest'}),
    client.getTransactionCount({address: creator, blockTag: 'pending'}),
    client.getTransactionCount({address: reviewer, blockTag: 'latest'}),
    client.getTransactionCount({address: reviewer, blockTag: 'pending'}),
    client.getGasPrice(),
  ]);
check(count === 2n && registryToken.toLowerCase() === token.toLowerCase() && decimals === 6, 'Registry/token/decimals');
check(creatorNonce === finalized.current.creatorNonce && creatorPendingNonce === creatorNonce
  && reviewerNonce === finalized.current.reviewerNonce && reviewerPendingNonce === reviewerNonce,
  'no further Creator/Reviewer wallet transaction');
check(creatorEth >= 25_000_000_000_000_000n && String(creatorToken) === finalized.current.creatorTokenRaw,
  'Creator gas budget and token unchanged');
check(a.state.projectState === '0' && a.milestones.every((milestone: any) => milestone.state === '0')
  && b.state.projectState === '1' && b.state.currentMilestoneId === '1'
  && b.milestones[0].state === '5' && b.milestones[1].state === '1'
  && b.milestones[1].evidenceHash === `0x${'0'.repeat(64)}` && b.milestones[1].evidenceURI === ''
  && b.milestones[1].reviewDeadline === '0' && b.milestones[1].rejectionCount === '0', 'A/B and milestone 1 readiness');
check(b.milestones[1].criteriaHash === keccak256(toBytes(criterion))
  && head.timestamp <= BigInt(b.milestones[1].submissionDeadline), 'criterion commitment and submission deadline');
check(b.state.totalContributed === '1000000000' && b.state.totalReleaseCredited === '300000000'
  && b.state.creatorWithdrawable === '300000000' && b.state.remainingRefundPool === '0'
  && b.escrowTokenRaw === '1000000000', 'B accounting after Finalize 0');
const args = [1n, reportHash, evidenceURI] as const;
await client.simulateContract({account: creator, address: bEscrow, abi: milestoneEscrowAbi,
  functionName: 'submitEvidence', args, blockNumber: at});
const directGasEstimate = await client.estimateContractGas({account: creator, address: bEscrow,
  abi: milestoneEscrowAbi, functionName: 'submitEvidence', args, blockNumber: at});
check(creatorEth > directGasEstimate * gasPriceWei * 2n, 'gas budget exceeds 2x direct estimate');
const publicReadback = [];
for (const gateway of ['https://gateway.pinata.cloud/ipfs/', 'https://ipfs.filebase.io/ipfs/']) {
  try {
    const response = await fetch(gateway + evidenceURI.slice(7), {signal: AbortSignal.timeout(15000)});
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    check(Buffer.from(bytes).equals(report) && keccak256(bytes) === reportHash, `${gateway} exact report bytes`);
    publicReadback.push({gateway, status: 'PASS', bytes: bytes.length, hash: keccak256(bytes)});
  } catch (cause) {
    publicReadback.push({gateway, status: 'UNAVAILABLE_OR_MISMATCH', reason: cause instanceof Error ? cause.message : String(cause)});
  }
}
console.log(JSON.stringify({status: publicReadback.every(item => item.status === 'PASS')
  ? 'FINALIZE_0_BROWSER_RPC_CLOSED_SUBMIT_1_PREPARATION_PASS'
  : 'FINALIZE_0_BROWSER_RPC_CLOSED_SUBMIT_1_PUBLIC_EVIDENCE_PENDING',
  checkedAt: new Date().toISOString(), chainId, browser,
  fresh: {blockNumber: String(at), blockHash: head.hash, blockTimestamp: String(head.timestamp),
    projectA: a, projectB: b, creatorEthWei: String(creatorEth), creatorTokenRaw: String(creatorToken),
    creatorNonce, creatorPendingNonce, reviewerNonce, reviewerPendingNonce},
  evidence: {file: 'milestone-1-report-v1.md', bytes: report.length, keccak256: reportHash,
    sha256: reportSha256, uri: evidenceURI, publicReadback},
  action: {sender: creator, target: bEscrow, function: 'submitEvidence', milestoneId: '1',
    args: ['1', reportHash, evidenceURI], valueWei: '0',
    calldata: encodeFunctionData({abi: milestoneEscrowAbi, functionName: 'submitEvidence', args})},
  simulation: 'PASS', directGasEstimate: String(directGasEstimate), gasPriceWei: String(gasPriceWei),
  signingGate: 'CLOSED: preparation only; browser file/hash/URI and fresh pre-sign gate required before one user signature',
  limitations: 'Direct eth_call/estimateGas exclude smart-wallet outer execution. No transaction sent.'
}, null, 2));
