import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {createPublicClient, encodeFunctionData, http, type Address} from 'viem';
import {sepolia} from 'viem/chains';
import {milestoneEscrowAbi, mockUSDCAbi} from '../src/blockchain/abi';
import {projectRegistryAbi} from '../src/blockchain/registry';

// Read-only browser isolation closure and preparation for the next signing gate.
const rpc = process.env.INDEX_RPC_URL;
if (!rpc?.startsWith('https://')) throw new Error('Provide INDEX_RPC_URL');
const client = createPublicClient({chain: sepolia, transport: http(rpc, {timeout: 15000, retryCount: 1})});
const root = resolve(import.meta.dirname, '../../docs/evidence/phase2-sepolia-b');
const verified = JSON.parse(readFileSync(resolve(root, 'review-0-receipt-verification-2026-09-28.json'), 'utf8'));
if (verified.status !== 'REVIEW_0_RECEIPT_EVENT_RPC_ACCOUNTING_ISOLATION_PASS') throw new Error('Review 0 receipt verification required');
const preSign = JSON.parse(readFileSync(resolve(root, 'review-0-pre-sign-2026-09-28.json'), 'utf8'));
if (preSign.status !== 'REVIEW_0_READ_ONLY_PREFLIGHT_SIMULATION_PASS') throw new Error('Review 0 pre-sign baseline required');
const expected = verified.current.projects as any[];
const registry = preSign.registry as Address;
const token = expected[0].state.fundingToken as Address;
const creator = expected[0].state.creator as Address;
const reviewer = expected[0].state.reviewer as Address;
const browserBlockInput = process.env.BROWSER_SNAPSHOT_BLOCK;
if (browserBlockInput && !/^\d+$/.test(browserBlockInput)) throw new Error('BROWSER_SNAPSHOT_BLOCK must be a decimal block number');
const browserBlocks = browserBlockInput
  ? [BigInt(browserBlockInput), BigInt(browserBlockInput)]
  : [11800264n, 11800255n]; // A, B; historical closure when no browser block is provided
function check(ok: unknown, label: string): asserts ok { if (!ok) throw new Error(`FAIL: ${label}`); }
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
  check(isDeepStrictEqual(project, old), `project ${index} all state/accounting at ${at} matches Review 0 receipt`);
  return project;
}

const [chainId, head] = await Promise.all([client.getChainId(), client.getBlock()]);
check(chainId === 11155111 && head.number >= browserBlocks[0], 'Sepolia chain and head after browser blocks');
const browser = await Promise.all(browserBlocks.map(async (at, index) => {
  const block = await client.getBlock({blockNumber: at});
  const project = await projectAt(index, at);
  return {project: index === 0 ? 'A' : 'B', blockNumber: String(at), blockHash: block.hash,
    blockTimestamp: String(block.timestamp), escrow: project.escrow, state: project.state,
    milestones: project.milestones, escrowTokenRaw: project.escrowTokenRaw,
    accounts: project.accounts};
}));
check(browser[0].state.projectState === '0' && browser[0].state.totalContributed === '0'
  && browser[0].milestones[0].state === '0', 'A browser Funding/Pending/0');
check(browser[1].state.projectState === '1' && browser[1].state.totalContributed === '1000000000'
  && browser[1].milestones[0].state === '3', 'B browser Active/Approved/1000');
check(browser.every(item => item.state.totalReleaseCredited === '0' && item.state.creatorWithdrawable === '0'
  && item.state.remainingRefundPool === '0'), 'browser blocks have no creator credit/refund');

const at = head.number;
const [registryCount, registryToken, decimals, code, projectA, projectB, creatorEth, creatorNonce,
  creatorPendingNonce, reviewerNonce, reviewerPendingNonce, gasPriceWei] = await Promise.all([
    read(at, registry, projectRegistryAbi, 'projectCount'),
    read(at, registry, projectRegistryAbi, 'fundingToken'),
    read(at, token, mockUSDCAbi, 'decimals'),
    client.getCode({address: token, blockNumber: at}),
    projectAt(0, at), projectAt(1, at),
    client.getBalance({address: creator, blockNumber: at}),
    client.getTransactionCount({address: creator, blockTag: 'latest'}),
    client.getTransactionCount({address: creator, blockTag: 'pending'}),
    client.getTransactionCount({address: reviewer, blockTag: 'latest'}),
    client.getTransactionCount({address: reviewer, blockTag: 'pending'}),
    client.getGasPrice(),
  ]);
check(registryCount === 2n && registryToken.toLowerCase() === token.toLowerCase() && decimals === 6
  && !!code && code !== '0x', 'fresh Registry/token/decimals/code');
check(creatorNonce === verified.current.wallets[0].nonce && reviewerNonce === verified.current.wallets[1].nonce
  && creatorPendingNonce === creatorNonce && reviewerPendingNonce === reviewerNonce, 'no wallet transaction since Review 0');
check(projectB.state.projectState === '1' && projectB.state.currentMilestoneId === '0'
  && projectB.milestones[0].state === '3' && projectB.milestones[1].state === '0'
  && projectB.escrowTokenRaw === '1000000000', 'B pre-finalize state');
check(projectA.state.projectState === '0' && projectA.milestones[0].state === '0', 'A isolation at fresh head');
check(projectB.escrow.toLowerCase() === '0x4358D56F29aEDb5Ddb630669D830594E16d54F51'.toLowerCase()
  && creator.toLowerCase() === '0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce'.toLowerCase(),
  'expected B escrow and Creator');
check(projectB.state.fundingGoal === '1000000000' && projectB.state.totalContributed === '1000000000'
  && projectB.state.totalReleaseCredited === '0' && projectB.state.creatorWithdrawable === '0'
  && projectB.state.totalCreatorWithdrawn === '0' && projectB.state.refundPool === '0'
  && projectB.state.remainingRefundPool === '0' && projectB.state.remainingRefundPrincipal === '0'
  && projectB.state.totalRefunded === '0', 'B contribution/credit/refund accounting before finalize');
check(projectB.milestones[0].allocation === '300000000' && projectB.milestones[1].allocation === '700000000'
  && BigInt(projectB.milestones[0].allocation) + BigInt(projectB.milestones[1].allocation)
    === BigInt(projectB.state.totalContributed), 'milestone allocations sum to contributed principal');
check(BigInt(projectB.state.totalReleaseCredited) + BigInt(projectB.state.refundPool)
  <= BigInt(projectB.state.totalContributed)
  && BigInt(projectB.state.creatorWithdrawable) + BigInt(projectB.state.remainingRefundPool)
    <= BigInt(projectB.escrowTokenRaw), 'pre-finalize solvency/accounting invariants');
const simulation = await client.simulateContract({account: creator, address: projectB.escrow as Address,
  abi: milestoneEscrowAbi, functionName: 'finalizeMilestone', args: [0n], blockNumber: at});
const directGasEstimate = await client.estimateContractGas({account: creator, address: projectB.escrow as Address,
  abi: milestoneEscrowAbi, functionName: 'finalizeMilestone', args: [0n], blockNumber: at});
check(creatorEth >= 25_000_000_000_000_000n && creatorEth > directGasEstimate * gasPriceWei * 2n,
  'Creator operating ETH and 2x direct estimate budget');
const after = {projectState: 'Active', currentMilestoneId: '1', milestone0: 'Released',
  milestone1: 'InProgress', totalReleaseCreditedRaw: '300000000', creatorWithdrawableRaw: '300000000',
  totalCreatorWithdrawnRaw: '0', totalContributedRaw: '1000000000', escrowTokenRaw: '1000000000',
  refundPoolRaw: '0', remainingRefundPoolRaw: '0', remainingRefundPrincipalRaw: '0', totalRefundedRaw: '0',
  expectedEscrowEvents: [{name: 'MilestoneFinalized', milestoneId: '0', amountRaw: '300000000'}],
  expectedTokenTransfers: 0, projectA: 'unchanged'};
check(BigInt(after.totalReleaseCreditedRaw) + BigInt(after.refundPoolRaw) <= BigInt(after.totalContributedRaw)
  && BigInt(after.creatorWithdrawableRaw) + BigInt(after.remainingRefundPoolRaw) <= BigInt(after.escrowTokenRaw),
  'expected post-finalize accounting is solvent');
console.log(JSON.stringify({status: 'REVIEW_0_BROWSER_RPC_ISOLATION_PASS_FINALIZE_0_SIMULATION_PASS',
  checkedAt: new Date().toISOString(), chainId, browser, fresh: {blockNumber: String(at),
    blockHash: head.hash, blockTimestamp: String(head.timestamp), projectA, projectB,
    creatorEthWei: String(creatorEth), creatorNonce, creatorPendingNonce, reviewerNonce, reviewerPendingNonce},
  action: {sender: creator, target: projectB.escrow, function: 'finalizeMilestone', args: ['0'],
    valueWei: '0', calldata: encodeFunctionData({abi: milestoneEscrowAbi,
      functionName: 'finalizeMilestone', args: [0n]})},
  simulation: simulation.request.functionName === 'finalizeMilestone' ? 'PASS' : 'FAIL',
  directGasEstimate: String(directGasEstimate), gasPriceWei: String(gasPriceWei),
  estimatedDirectFeeWei: String(directGasEstimate * gasPriceWei), expectedAfterFinalize: after,
  signingGate: browserBlockInput ? 'ELIGIBLE_FOR_SINGLE_FINALIZE_0_SIGNATURE_AFTER_BROWSER_MATCH' : 'CLOSED: fresh browser Creator/provider and fresh RPC pre-sign check required before any Finalize signature',
  limitations: 'Direct eth_call/estimateGas do not include smart-wallet outer execution, MetaMask fee quote, or future state. No transaction sent.'
}, null, 2));
