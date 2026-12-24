import {beforeEach, describe, expect, it, vi} from 'vitest';
import type {Address, Hash, PublicClient} from 'viem';
import {executeIssue, type CredentialConfig} from './credential';
import {SepoliaGateway, type ContractAction} from './gateway';
import {RegistryGateway} from './registryGateway';
import {ReviewerGateway} from './reviewerGateway';
import type {ReviewerAction} from './reviewerModel';
import {contractLogs, eventLog, lastSimulatedLogs, type TestLog} from './contractLogs.test-support';
import {activeReviewFixture, projectId, reviewConfig} from './reviewFixtures.test-support';
import type {TransactionUpdate} from './types';
import {inspectProvider, selectWalletProvider, type SelectedWalletProvider} from './walletProvider';

// A wallet may carry out the action inside another transaction: on 2026-12-24 MetaMask's "Added protection" wrapped
// contribute() in DelegationManager.redeemDelegations (Sepolia tx 0x4c5775f1…ea545). The mined transaction's to/data
// then say nothing about TrustLaunch, and its status can be `success` even though the inner call failed. Only the
// contract's own event proves the action.
const mocks = vi.hoisted(() => ({public: {getChainId: vi.fn(), getBlockNumber: vi.fn(), getBlock: vi.fn(), getCode: vi.fn(), readContract: vi.fn(),
  simulateContract: vi.fn(), waitForTransactionReceipt: vi.fn(), getTransactionReceipt: vi.fn()}, wallet: {getChainId: vi.fn(), writeContract: vi.fn(), getAddresses: vi.fn()}}));
vi.mock('viem', async original => ({...await original<typeof import('viem')>(), createPublicClient: () => mocks.public, createWalletClient: () => mocks.wallet}));
vi.mock('./walletProvider', async original => ({...await original<typeof import('./walletProvider')>(), inspectProvider: vi.fn(), selectWalletProvider: vi.fn()}));
vi.mock('./activationGuard', async original => ({...await original<object>(), guardActivation: vi.fn(async () => undefined)}));

const account = activeReviewFixture().account!.account, stranger = `0x${'5'.repeat(40)}` as const;
const hash = `0x${'f'.repeat(64)}` as const, blockHash = activeReviewFixture().blockHash, delegationManager = '0xdb9B1e94B5b69Df7e401DDbedE43491141047dB3' as const;
const escrow = `0x${'8'.repeat(40)}` as const, credential = `0x${'1'.repeat(40)}` as const;
const selected = {provider: {request: vi.fn()}, label: 'Wallet'} as unknown as SelectedWalletProvider;
/** A receipt whose outer transaction went to DelegationManager. */
const wrapped = (logs: TestLog[]) => ({status: 'success', transactionHash: hash, blockNumber: 100n, blockHash, to: delegationManager, type: 'eip7702', logs});
type Update = (update: TransactionUpdate) => void;
type Mode = 'carried out' | 'nothing happened' | 'other contract' | 'other wallet';
let mode: Mode;
beforeEach(() => {
  vi.resetAllMocks(); mode = 'carried out';
  mocks.public.getChainId.mockResolvedValue(11155111); mocks.wallet.getChainId.mockResolvedValue(11155111); mocks.wallet.getAddresses.mockResolvedValue([account]);
  mocks.public.getBlockNumber.mockResolvedValue(100n); mocks.public.getBlock.mockResolvedValue({hash: blockHash, number: 100n, timestamp: 1000n}); mocks.public.getCode.mockResolvedValue('0x1234');
  vi.mocked(selectWalletProvider).mockResolvedValue(selected); vi.mocked(inspectProvider).mockResolvedValue({account, detectedChainId: 11155111} as never);
  mocks.public.simulateContract.mockResolvedValue({request: {}}); mocks.wallet.writeContract.mockResolvedValue(hash);
  mocks.public.waitForTransactionReceipt.mockImplementation(async () => {
    const call = mocks.public.simulateContract.mock.calls.at(-1)![0];
    return wrapped(mode === 'nothing happened' ? [] : mode === 'other contract' ? contractLogs({...call, address: stranger})
      : mode === 'other wallet' ? contractLogs({...call, account: stranger}) : lastSimulatedLogs(mocks.public.simulateContract));
  });
});
async function outcome(run: (update: Update) => Promise<unknown>) {
  const update = vi.fn<Update>(), error = await run(update).then(() => undefined, cause => cause as {phase?: string; hash?: Hash; message: string});
  return {error, phases: update.mock.calls.map(([u]) => u.phase as string), last: update.mock.calls.at(-1)?.[0]};
}
async function expectNotExecuted(run: Parameters<typeof outcome>[0]) {
  const {error, phases, last} = await outcome(run);
  expect(phases).not.toContain('confirmed');
  expect(error).toMatchObject({phase: 'not_executed', hash});
  // The block is passed on so that the page re-reads the chain at or after it.
  expect(last).toMatchObject({phase: 'not_executed', hash, receiptBlockNumber: 100n, message: expect.stringContaining('chưa được thực hiện')});
}
async function expectConfirmed(run: Parameters<typeof outcome>[0]) {
  const {error, last} = await outcome(run);
  expect(error).toBeUndefined(); expect(last).toMatchObject({phase: 'confirmed', hash});
}

const escrowActions: ContractAction[] = [{kind: 'faucet'}, {kind: 'approve', amount: 5n}, {kind: 'approve', amount: 0n}, {kind: 'contribute', amount: 5n}, {kind: 'activate'},
  {kind: 'triggerFundingRefund'}, {kind: 'submitEvidence', milestoneId: 0n, evidenceHash: hash, evidenceURI: 'ipfs://x'}, {kind: 'approveMilestone', milestoneId: 0n},
  {kind: 'rejectMilestone', milestoneId: 0n}, {kind: 'processTimeout', milestoneId: 0n}, {kind: 'finalize', milestoneId: 0n}, {kind: 'withdraw'}, {kind: 'claimRefund'}];
describe.each(escrowActions)('project page action $kind', action => {
  const run = async (update: Update) => {
    const gateway = new SepoliaGateway({chainId: 11155111, mockUSDCAddress: reviewConfig.mockUSDCAddress, escrowAddress: escrow, escrowDeploymentBlock: 1n});
    vi.spyOn(gateway as unknown as {guardContribution: () => Promise<void>}, 'guardContribution').mockResolvedValue();
    await gateway.authorizedAccount();
    return gateway.execute(account, action, update);
  };
  it('is confirmed from the contract event when the wallet wrapped the call', () => expectConfirmed(run));
  it.each(['nothing happened', 'other contract'] as const)('is a failure when the outer transaction succeeded but: %s', async value => {mode = value; await expectNotExecuted(run);});
});
it.each(['faucet', 'withdraw', 'claimRefund'] as const)('does not take another wallet’s event as proof of %s', async kind => {
  mode = 'other wallet';
  const gateway = new SepoliaGateway({chainId: 11155111, mockUSDCAddress: reviewConfig.mockUSDCAddress, escrowAddress: escrow, escrowDeploymentBlock: 1n});
  await gateway.authorizedAccount(); await expectNotExecuted(update => gateway.execute(account, {kind}, update));
});

const decision = (): ReviewerAction => {const s = activeReviewFixture(); return {kind: 'recordDecision', projectId, reviewId: s.reviewId, snapshot: s.review.snapshot, approved: true, rationaleHash: hash};};
function reviewerGateway() {
  const s = activeReviewFixture(), a = s.account!;
  const values: Record<string, unknown> = {slashCredit: 0n, rewardCredit: 7n, principal: a.principal, lockedStake: a.locked, pendingWithdrawal: a.pending, withdrawalReadyAt: a.readyAt, activeReviewCount: a.active,
    availableStake: a.available, remainingCapacity: a.capacity, isEligible: a.eligible, balanceOf: a.balance, allowance: 100_000_000n, MINIMUM_STAKE: a.minimum, BOND_PER_REVIEW: a.bond, MAX_CONCURRENT_REVIEWS: a.max,
    WITHDRAWAL_DELAY: a.delay, token: reviewConfig.mockUSDCAddress, fundingToken: reviewConfig.mockUSDCAddress, coordinator: reviewConfig.coordinatorAddress, registry: reviewConfig.registryAddress, staking: reviewConfig.stakingAddress,
    decimals: 6, projectIdByEscrow: projectId, creator: s.creator, reviewer: reviewConfig.coordinatorAddress, projectState: s.projectState, currentMilestoneId: 0n, milestoneCount: 1n, getMilestone: s.milestone, getProposal: s.proposal,
    getReview: s.review, reviewIdFor: s.reviewId, locks: s.lock, reviewPeriod: 172800n, retryPeriod: 172800n, INACTIVITY_SLASH: 10_000_000n, ACCEPTANCE_TIMEOUT: 86400n, MINIMUM_REVIEW_TIME: 86400n, REWARD_PER_REVIEW: 10_000_000n, REVIEW_PERIOD: 172800n, RETRY_PERIOD: 172800n};
  mocks.public.readContract.mockImplementation(async ({address, functionName}: {address: Address; functionName: string}) => {
    if (functionName === 'getProject') return address === reviewConfig.registryAddress ? {creator: s.creator, escrow: s.escrow} : s.project;
    if (!(functionName in values)) throw new Error(`unexpected read ${functionName}`);
    return values[functionName];
  });
  return new ReviewerGateway(reviewConfig);
}
// One action per submission path: stake contract, token approval, review coordinator, money claim.
describe.each([{kind: 'stake', amount: 1n}, {kind: 'approve', amount: 1n}, decision(), {kind: 'claimRewards', amount: 7n}] as ReviewerAction[])('reviewer page action $kind', action => {
  const run = (update: Update) => reviewerGateway().execute(selected, account, action, update);
  it('is confirmed from the contract event when the wallet wrapped the call', () => expectConfirmed(run));
  it.each(['nothing happened', 'other contract', 'other wallet'] as const)('is a failure when the outer transaction succeeded but: %s', async value => {mode = value; await expectNotExecuted(run);});
  it('manual recheck of an unknown receipt applies the same rule and never sends again', async () => {
    const gateway = reviewerGateway(), call = {account, address: action.kind === 'stake' ? reviewConfig.stakingAddress : action.kind === 'approve' ? reviewConfig.mockUSDCAddress : reviewConfig.coordinatorAddress, functionName: action.kind,
      args: action.kind === 'approve' ? [reviewConfig.stakingAddress, 1n] : action.kind === 'recordDecision' ? [action.reviewId, true, hash] : [1n]};
    mocks.public.getTransactionReceipt.mockResolvedValue(wrapped([]));
    await expect(gateway.recheck(hash, account, action)).rejects.toMatchObject({phase: 'not_executed', hash});
    mocks.public.getTransactionReceipt.mockResolvedValue(wrapped(contractLogs(call)));
    await expect(gateway.recheck(hash, account, action)).resolves.toMatchObject({status: 'success'});
    mocks.public.getTransactionReceipt.mockResolvedValue({...wrapped([]), status: 'reverted'});
    await expect(gateway.recheck(hash, account, action)).resolves.toMatchObject({status: 'reverted'});
    expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
  });
});

describe('credential issue', () => {
  const config = {chainId: 11155111, credentialAddress: credential, registryAddress: reviewConfig.registryAddress, coordinatorAddress: reviewConfig.coordinatorAddress} as CredentialConfig;
  const run = (update: Update) => {
    mocks.public.readContract.mockImplementation(async ({functionName}: {functionName: string}) => ({coordinator: config.coordinatorAddress, registry: config.registryAddress, isIssued: false, tokenIdFor: 1n, projectState: 3, reviewer: config.coordinatorAddress} as Record<string, unknown>)[functionName]);
    return executeIssue(mocks.public as unknown as PublicClient, config, selected, account, projectId, escrow, update);
  };
  it('is confirmed from the contract event when the wallet wrapped the call', () => expectConfirmed(run));
  it.each(['nothing happened', 'other contract'] as const)('is a failure when the outer transaction succeeded but: %s', async value => {mode = value; await expectNotExecuted(run);});
});

it('project creation is a failure when the outer transaction succeeded without ProjectCreated', async () => {
  mocks.public.waitForTransactionReceipt.mockResolvedValue(wrapped([eventLog(reviewConfig.mockUSDCAddress, 'Transfer', [account, stranger, 1n])]));
  mocks.public.readContract.mockResolvedValue(reviewConfig.mockUSDCAddress);
  // The live v2 Registry: creation is refused on a superseded release.
  const gateway = new RegistryGateway({chainId: 11155111, registryAddress: '0xA85edaA3a1D3D6f2Dac3EaAAE58992D2b55C4619', registryDeploymentBlock: 1n, mockUSDCAddress: reviewConfig.mockUSDCAddress});
  const input = {slug: 'wrapped', reviewer: stranger, fundingGoal: 1n, fundingDeadline: 2n, reviewPeriod: 1n, retryPeriod: 1n, metadataHash: hash, metadataURI: 'ipfs://m', milestones: [{allocation: 1n, submissionDeadline: 3n, criteriaHash: hash}]};
  await expectNotExecuted(update => gateway.createProject(account, input, update, selected.provider as never));
});
