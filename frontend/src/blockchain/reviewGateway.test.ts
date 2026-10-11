import {beforeEach, expect, it, vi} from 'vitest';
import {zeroHash} from 'viem';
import {ReviewerGateway} from './reviewerGateway';
import {readProjectReview} from './reviewGateway';
import {discoverInvitations} from './reviewDiscovery';
import {acceptanceReasons, invitationStatus} from './reviewModel';
import {creator, projectId, proposalId, reviewConfig, reviewFixture, activeReviewFixture} from './reviewFixtures.test-support';
import {inspectProvider, selectWalletProvider, type SelectedWalletProvider} from './walletProvider';
import type {ProjectReviewSnapshot} from './reviewModel';
const mocks = vi.hoisted(() => ({public: {getLogs: vi.fn(), getBlockNumber: vi.fn(), getBlock: vi.fn(), getCode: vi.fn(), readContract: vi.fn(), simulateContract: vi.fn(), waitForTransactionReceipt: vi.fn(), getTransactionReceipt: vi.fn()}, wallet: {getChainId: vi.fn(), writeContract: vi.fn()}}));
vi.mock('viem', async original => ({...await original<typeof import('viem')>(), createPublicClient: () => mocks.public, createWalletClient: () => mocks.wallet}));
vi.mock('./walletProvider', async original => ({...await original<typeof import('./walletProvider')>(), inspectProvider: vi.fn(), selectWalletProvider: vi.fn()}));
const provider = {provider: {}, label: 'Wallet'} as SelectedWalletProvider, hash = `0x${'f'.repeat(64)}` as const;
let s: ProjectReviewSnapshot, gateway: ReviewerGateway;
beforeEach(() => {
  vi.restoreAllMocks(); vi.resetAllMocks(); s = reviewFixture(); gateway = new ReviewerGateway(reviewConfig);
  vi.spyOn(gateway, 'read').mockImplementation(async (account, _minimum, pinned) => ({...s.account!, timestamp: s.timestamp, account, blockNumber: pinned ?? s.blockNumber}));
  mocks.public.getLogs.mockResolvedValue([]);
  mocks.public.getBlockNumber.mockResolvedValue(100n); mocks.public.getBlock.mockImplementation(async () => ({hash: s.blockHash, timestamp: s.timestamp})); mocks.public.getCode.mockResolvedValue('0x1234');
  mocks.public.readContract.mockImplementation(async ({address, functionName}: {address: string; functionName: string}) => {
    const values: Record<string, unknown> = {projectIdByEscrow: projectId, creator: s.creator, reviewer: reviewConfig.coordinatorAddress, fundingToken: reviewConfig.mockUSDCAddress, projectState: s.projectState, currentMilestoneId: s.currentMilestone, milestoneCount: 1n, getMilestone: s.milestone, getProposal: s.proposal, getReview: s.review, reviewIdFor: s.reviewId, locks: s.lock,
      reviewPeriod: s.reviewPeriod ?? 172800n, retryPeriod: s.retryPeriod ?? 172800n, allowance: s.coordinatorAllowance ?? 0n, INACTIVITY_SLASH: 10_000_000n, slashCredit: s.creatorSlashCredit ?? 0n, ACCEPTANCE_TIMEOUT: 86400n, MINIMUM_REVIEW_TIME: 86400n, REWARD_PER_REVIEW: 10_000_000n, REVIEW_PERIOD: 172800n, RETRY_PERIOD: 172800n};
    return functionName === 'getProject' ? address === reviewConfig.registryAddress ? {creator: s.creator, escrow: s.escrow} : s.project : values[functionName];
  });
  mocks.public.simulateContract.mockResolvedValue({request: {}}); mocks.public.waitForTransactionReceipt.mockResolvedValue({status: 'success', blockNumber: 100n, blockHash: s.blockHash});
  mocks.wallet.getChainId.mockResolvedValue(11155111); mocks.wallet.writeContract.mockResolvedValue(hash);
  vi.mocked(selectWalletProvider).mockResolvedValue(provider); vi.mocked(inspectProvider).mockImplementation(async () => ({account: s.account!.account, detectedChainId: 11155111}) as never);
});
const accept = () => gateway.execute(provider, s.account!.account, {kind: 'acceptReview', projectId, proposalId}, vi.fn());
it('pins Registry/escrow/coordinator/stake/lock at one block and supports wallet-free public reads', async () => {
  const data = await readProjectReview(gateway, projectId);
  expect(data.creator).toBe(creator); expect(data.account).toBeUndefined(); expect(data.blockNumber).toBe(100n);
  expect(mocks.public.readContract.mock.calls.every(([r]) => r.blockNumber === 100n)).toBe(true);
  expect(gateway.read).toHaveBeenCalledWith(expect.any(String), 0n, 100n);
});
it('rejects identity, policy, reorg and readback older than receipt', async () => {
  s.project.creator = reviewConfig.mockUSDCAddress;
  await expect(readProjectReview(gateway, projectId)).rejects.toThrow('không phù hợp');
  s = reviewFixture(); mocks.public.getBlock.mockResolvedValue({hash, timestamp: 1000n});
  await expect(readProjectReview(gateway, projectId)).rejects.toThrow('reorg');
  await expect(readProjectReview(gateway, projectId, undefined, undefined, 101n)).rejects.toThrow('block xác nhận');
});
it('creator proposes an unstaked wallet; does not read that candidate stake and uses actual method/args', async () => {
  s.project.openProposal = zeroHash; s.proposal.exists = false; s.project.reserved = 0n;
  vi.mocked(inspectProvider).mockResolvedValue({account: creator, detectedChainId: 11155111} as never);
  await gateway.execute(provider, creator, {kind: 'proposeReview', projectId, milestoneId: 0n, reviewer: s.proposal.proposedReviewer}, vi.fn());
  expect(gateway.read).toHaveBeenCalledWith(creator, 0n, 100n);
  expect(mocks.public.simulateContract).toHaveBeenCalledWith(expect.objectContaining({address: reviewConfig.coordinatorAddress, functionName: 'proposeReview', args: [projectId, 0n, s.proposal.proposedReviewer], blockNumber: 100n}));
  expect(inspectProvider).toHaveBeenCalledTimes(3);
});
it('blocks unrelated creator and invalid reviewer before wallet signature', async () => {
  await expect(gateway.execute(provider, s.account!.account, {kind: 'proposeReview', projectId, milestoneId: 0n, reviewer: creator}, vi.fn())).rejects.toThrow('không có quyền');
  expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
});
it('freshly rechecks withdrawal availability despite previously eligible display snapshot', async () => {
  const old = await readProjectReview(gateway, projectId, s.account!.account); expect(old.account!.eligible).toBe(true);
  Object.assign(s.account!, {pending: 150_000_000n, readyAt: 99999n, available: 50_000_000n, capacity: 0n, eligible: false});
  await expect(accept()).rejects.toThrow('Yêu cầu rút'); expect(mocks.wallet.writeContract).not.toHaveBeenCalled(); expect(s.proposal.open).toBe(true);
});
it('stake after proposal makes a fresh acceptance succeed and receipt readback shows lock/count/availability', async () => {
  Object.assign(s.account!, {principal: 0n, locked: 0n, active: 0n, available: 0n, capacity: 0n, eligible: false});
  await expect(accept()).rejects.toThrow('Tổng stake');
  Object.assign(s.account!, {principal: 100_000_000n, available: 100_000_000n, capacity: 1n, eligible: true});
  await accept(); expect(mocks.public.simulateContract).toHaveBeenCalledWith(expect.objectContaining({functionName: 'acceptReview', args: [proposalId]}));
  s.proposal.open = false; s.project.openProposal = zeroHash; s.project.openReview = s.reviewId; s.review.state = 1; s.review.assignedReviewer = s.account!.account; s.lock = [s.account!.account, creator, 1, false];
  Object.assign(s.account!, {locked: 100_000_000n, active: 1n, available: 0n, capacity: 0n, eligible: false});
  const data = await readProjectReview(gateway, projectId, s.account!.account, 100n, 100n);
  expect(data.lock[2]).toBe(1); expect(data.account!.active).toBe(1n); expect(data.account!.available).toBe(0n); expect(data.review.state).toBe(1);
});
it('rejects expired, wrong reviewer, stale proposal ID and current full capacity', async () => {
  s.timestamp = 87401n; await expect(accept()).rejects.toThrow('hết hạn'); s = reviewFixture();
  vi.mocked(inspectProvider).mockResolvedValue({account: creator, detectedChainId: 11155111} as never);
  await expect(gateway.execute(provider, creator, {kind: 'acceptReview', projectId, proposalId}, vi.fn())).rejects.toThrow('ví reviewer khác');
  vi.mocked(inspectProvider).mockImplementation(async () => ({account: s.account!.account, detectedChainId: 11155111}) as never);
  await expect(gateway.execute(provider, s.account!.account, {kind: 'acceptReview', projectId, proposalId: zeroHash}, vi.fn())).rejects.toThrow('đã thay đổi');
  Object.assign(s.account!, {principal: 500_000_000n, locked: 400_000_000n, active: 4n, available: 100_000_000n, capacity: 0n, eligible: false});
  await expect(accept()).rejects.toThrow('tối đa 4'); expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
});
it('failed lock simulation never assigns reviewer or persists acceptance', async () => {
  mocks.public.simulateContract.mockRejectedValue({data: {errorName: 'InsufficientAvailableStake', args: [100_000_000n, 0n]}});
  await expect(accept()).rejects.toThrow(); expect(s.proposal.open).toBe(true); expect(s.review.state).toBe(0); expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
});
it('account/network/session changes during simulation invalidate signing', async () => {
  vi.mocked(inspectProvider).mockResolvedValueOnce({account: s.account!.account, detectedChainId: 11155111} as never).mockResolvedValueOnce({account: s.account!.account, detectedChainId: 11155111} as never).mockResolvedValueOnce({account: creator, detectedChainId: 11155111} as never);
  await expect(accept()).rejects.toThrow('account'); expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
  vi.mocked(inspectProvider).mockResolvedValue({account: s.account!.account, detectedChainId: 1} as never); await expect(accept()).rejects.toThrow('Wrong network');
});
it.each(['proposeReview', 'acceptReview'] as const)('preserves %s hash on unknown confirmation; receipt-only recheck never resends', async kind => {
  const sender = kind === 'proposeReview' ? creator : s.account!.account;
  if (kind === 'proposeReview') {s.project.openProposal = zeroHash; s.proposal.exists = false;}
  vi.mocked(inspectProvider).mockResolvedValue({account: sender, detectedChainId: 11155111} as never);
  mocks.public.waitForTransactionReceipt.mockRejectedValue(new Error('timeout')); const update = vi.fn();
  const action = kind === 'proposeReview' ? {kind, projectId, milestoneId: 0n, reviewer: s.proposal.proposedReviewer} : {kind, projectId, proposalId};
  await expect(gateway.execute(provider, sender, action, update)).rejects.toMatchObject({phase: 'confirmation_unknown', hash});
  expect(update).toHaveBeenLastCalledWith(expect.objectContaining({phase: 'confirmation_unknown', hash}));
  mocks.public.getTransactionReceipt.mockResolvedValue({status: 'success', blockNumber: 100n, blockHash: s.blockHash}); await gateway.recheck(hash); expect(mocks.wallet.writeContract).toHaveBeenCalledTimes(1);
});
it('session generation change during simulation aborts even if account returns to original wallet', async () => {
  let valid = true; mocks.public.simulateContract.mockImplementation(async () => {valid = false; return {request: {}};});
  await expect(gateway.execute(provider, s.account!.account, {kind: 'acceptReview', projectId, proposalId}, vi.fn(), () => valid)).rejects.toThrow('phiên');
  expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
});

const decision = (approved = true, original = structuredClone(s)) => gateway.execute(provider, s.account!.account, {kind: 'recordDecision', projectId, reviewId: original.reviewId, snapshot: original.review.snapshot, approved, rationaleHash: hash}, vi.fn());
it.each([true, false])('decision %s uses actual calldata pinned to fresh snapshot', async approved => {
  s = activeReviewFixture(); await decision(approved);
  expect(mocks.public.simulateContract).toHaveBeenCalledWith(expect.objectContaining({functionName: 'recordDecision', args: [s.reviewId, approved, hash], blockNumber: 100n}));
});
it.each([-1n, 0n, 1n])('decision deadline offset %s mirrors chain <= deadline', async offset => {
  s = activeReviewFixture(); s.timestamp = s.review.snapshot.deadline + offset;
  if (offset <= 0n) {await decision(); expect(mocks.wallet.writeContract).toHaveBeenCalledTimes(1);}
  else {await expect(decision()).rejects.toThrow('Quá hạn'); expect(mocks.wallet.writeContract).not.toHaveBeenCalled();}
});
it('prepared attempt1 cannot send after replacement attempt2 even with same reviewer', async () => {
  s = activeReviewFixture(); const original = structuredClone(s);
  s.reviewId = hash; s.project.openReview = hash; s.review.snapshot = {...s.review.snapshot, attempt: 2}; s.milestone.rejectionCount = 1;
  await expect(decision(false, original)).rejects.toThrow('Review attempt has changed'); expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
});
it('decision blocks wrong wallet/network and zero rationale', async () => {
  s = activeReviewFixture(); s.review.assignedReviewer = creator;
  await expect(decision()).rejects.toThrow('Chỉ reviewer'); s = activeReviewFixture();
  vi.mocked(inspectProvider).mockResolvedValue({account: s.account!.account, detectedChainId: 1} as never);
  await expect(decision()).rejects.toThrow('Wrong network');
  vi.mocked(inspectProvider).mockResolvedValue({account: s.account!.account, detectedChainId: 11155111} as never);
  await expect(gateway.execute(provider, s.account!.account, {kind: 'recordDecision', projectId, reviewId: s.reviewId, snapshot: s.review.snapshot, approved: true, rationaleHash: zeroHash}, vi.fn())).rejects.toThrow('bytes32'); expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
});
it.each([true, false])('unknown decision %s preserves hash and rechecks receipt without resend', async approved => {
  s = activeReviewFixture(); mocks.public.waitForTransactionReceipt.mockRejectedValue(new Error('timeout'));
  await expect(decision(approved)).rejects.toMatchObject({phase: 'confirmation_unknown', hash});
  mocks.public.getTransactionReceipt.mockResolvedValue({status: 'success', blockNumber: 100n, blockHash: s.blockHash}); await gateway.recheck(hash); expect(mocks.wallet.writeContract).toHaveBeenCalledTimes(1);
});
it('escrow forwarding simulation revert keeps coordinator/escrow/collateral/reward unchanged', async () => {
  s = activeReviewFixture(); const original = structuredClone(s);
  mocks.public.simulateContract.mockRejectedValue({data: {errorName: 'InvalidMilestoneState', args: [0n, 4]}});
  await expect(decision(false)).rejects.toThrow(); expect(s).toEqual(original); expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
});

const timeout = (original = structuredClone(s), sender = s.account!.account) => gateway.execute(provider, sender, {kind: 'settleTimeout', projectId, reviewId: original.reviewId, snapshot: original.review.snapshot}, vi.fn());
it.each([-1n, 0n, 1n])('timeout boundary D + %s uses fresh chain time', async offset => {
  s = activeReviewFixture(); s.timestamp = s.review.snapshot.deadline + offset;
  if (offset > 0n) {await timeout(); expect(mocks.public.simulateContract).toHaveBeenCalledWith(expect.objectContaining({functionName: 'settleTimeout', args: [s.reviewId], blockNumber: 100n}));}
  else {await expect(timeout()).rejects.toThrow('Chưa qua hạn'); expect(mocks.wallet.writeContract).not.toHaveBeenCalled();}
});
it.each(['creator', 'reviewer', 'observer'])('permissionless timeout by %s', async role => {
  s = activeReviewFixture(); s.timestamp = s.review.snapshot.deadline + 1n;
  const sender = role === 'creator' ? creator : role === 'observer' ? reviewConfig.registryAddress : s.account!.account;
  vi.mocked(inspectProvider).mockResolvedValue({account: sender, detectedChainId: 11155111} as never);
  await timeout(s, sender); expect(mocks.wallet.writeContract).toHaveBeenCalledOnce();
});
it('decision settles first: timeout cannot sign; timeout settles first: old decision cannot sign', async () => {
  s = activeReviewFixture(); s.timestamp = s.review.snapshot.deadline + 1n; s.review.state = 2; s.project.openReview = zeroHash;
  await expect(timeout()).rejects.toThrow('trạng thái'); s.review.state = 4; s.lock = [s.review.assignedReviewer, creator, 2, true];
  await expect(decision()).rejects.toThrow('trạng thái'); expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
});
it('direct escrow timeout and new submission reconcile old obligation without targeting new deadline', async () => {
  s = activeReviewFixture(); s.timestamp = s.review.snapshot.deadline + 1n;
  s.milestone.rejectionCount = 1; s.milestone.state = 4; await timeout();
  s.milestone.state = 2; s.milestone.reviewDeadline = s.timestamp + 172800n; s.milestone.evidenceHash = hash;
  await timeout(); expect(mocks.public.simulateContract).toHaveBeenLastCalledWith(expect.objectContaining({args: [s.reviewId]}));
});
it('unknown timeout preserves hash and rechecks without resend', async () => {
  s = activeReviewFixture(); s.timestamp = s.review.snapshot.deadline + 1n; mocks.public.waitForTransactionReceipt.mockRejectedValue(new Error('poll timeout'));
  await expect(timeout()).rejects.toMatchObject({phase: 'confirmation_unknown', hash});
  mocks.public.getTransactionReceipt.mockResolvedValue({status: 'success', blockNumber: 100n, blockHash: s.blockHash}); await gateway.recheck(hash); expect(mocks.wallet.writeContract).toHaveBeenCalledOnce();
});
it('settled timeout readback takes actual collateral and global compensation values', async () => {
  s = activeReviewFixture(); s.review.state = 4; s.lock = [s.review.assignedReviewer, creator, 2, true]; s.creatorSlashCredit = 20_000_000n;
  Object.assign(s.account!, {principal: 190_000_000n, locked: 0n, available: 190_000_000n, active: 0n, capacity: 1n});
  const fresh = await readProjectReview(gateway, projectId, s.account!.account);
  expect(fresh.creatorSlashCredit).toBe(20_000_000n); expect(fresh.inactivitySlash).toBe(10_000_000n); expect(fresh.lock).toEqual(s.lock); expect(fresh.account!.principal).toBe(190_000_000n);
  await expect(timeout()).rejects.toThrow('trạng thái');
});
it('prepared proposal cannot retarget from attempt1 to fresh retry evidence',async()=>{
  s=activeReviewFixture();const snapshot=structuredClone(s.review.snapshot);s.project.openReview=zeroHash;s.project.reserved=0n;s.currentReviewState=0;s.milestone.rejectionCount=1;s.milestone.reviewDeadline=s.timestamp+172800n;
  vi.mocked(inspectProvider).mockResolvedValue({account:creator,detectedChainId:11155111} as never);
  await expect(gateway.execute(provider,creator,{kind:'proposeReview',projectId,milestoneId:0n,reviewer:s.review.assignedReviewer,snapshot},vi.fn())).rejects.toThrow('Review attempt has changed');expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
});

function terminalBudget() {s.projectState=3;s.project.openProposal=zeroHash;s.project.openReview=zeroHash;s.project.reserved=0n;s.project.available=10_000_000n;vi.mocked(inspectProvider).mockResolvedValue({account:creator,detectedChainId:11155111} as never);}
it('terminal closure then creator refund uses separate pinned writes and does not claw back unclaimed reviewer credit',async()=>{
  terminalBudget();s.account!.rewardAvailable=10_000_000n;
  await gateway.execute(provider,creator,{kind:'closeProjectBudget',projectId,amount:10_000_000n},vi.fn());
  expect(mocks.public.simulateContract).toHaveBeenLastCalledWith(expect.objectContaining({functionName:'closeProjectBudget',args:[projectId],blockNumber:100n}));
  s.project.closed=true;s.project.available=0n;s.project.refundable=10_000_000n;
  await gateway.execute(provider,creator,{kind:'claimProjectRefund',projectId,amount:10_000_000n},vi.fn());
  expect(mocks.public.simulateContract).toHaveBeenLastCalledWith(expect.objectContaining({functionName:'claimProjectRefund',args:[projectId],blockNumber:100n}));expect(s.account!.rewardAvailable).toBe(10_000_000n);
});
it.each(['proposal','review','reserved','approved','retry'] as const)('budget close and refund blocked during %s',async category=>{
  terminalBudget();
  if(category==='proposal')s.project.openProposal=s.proposal.id;
  if(category==='review')s.project.openReview=s.reviewId;
  if(category==='reserved')s.project.reserved=10_000_000n;
  if(category==='approved'||category==='retry'){s.projectState=1;s.milestone.state=category==='approved'?3:4;}
  await expect(gateway.execute(provider,creator,{kind:'closeProjectBudget',projectId,amount:10_000_000n},vi.fn())).rejects.toThrow();
  s.project.closed=true;s.project.refundable=10_000_000n;
  await expect(gateway.execute(provider,creator,{kind:'claimProjectRefund',projectId,amount:10_000_000n},vi.fn())).rejects.toThrow();expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
});
it('refund requires cleanup, creator, positive current amount and fresh confirmation context',async()=>{
  terminalBudget();
  const action={kind:'claimProjectRefund' as const,projectId,amount:10_000_000n};
  await expect(gateway.execute(provider,creator,action,vi.fn())).rejects.toThrow('Chưa chốt');
  s.project.closed=true;s.project.refundable=10_000_000n;
  vi.mocked(inspectProvider).mockResolvedValue({account:s.account!.account,detectedChainId:11155111} as never);
  await expect(gateway.execute(provider,s.account!.account,action,vi.fn())).rejects.toThrow('Creator');
  vi.mocked(inspectProvider).mockResolvedValue({account:creator,detectedChainId:11155111} as never);
  s.project.refundable=20_000_000n;await expect(gateway.execute(provider,creator,action,vi.fn())).rejects.toThrow('đã thay đổi');
  s.project.refundable=0n;await expect(gateway.execute(provider,creator,action,vi.fn())).rejects.toThrow('Chưa có');expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
});
it('zero available terminal budget can close but never claim zero',async()=>{
 terminalBudget();s.project.available=0n;await gateway.execute(provider,creator,{kind:'closeProjectBudget',projectId,amount:0n},vi.fn());
 s.project.closed=true;await expect(gateway.execute(provider,creator,{kind:'claimProjectRefund',projectId,amount:0n},vi.fn())).rejects.toThrow('Chưa có');expect(mocks.wallet.writeContract).toHaveBeenCalledTimes(1);
});
it('unknown refund hash survives polling failure, receipt-only recheck does not resend',async()=>{
 terminalBudget();s.project.closed=true;s.project.refundable=10_000_000n;mocks.public.waitForTransactionReceipt.mockRejectedValue(new Error('poll timeout'));
 await expect(gateway.execute(provider,creator,{kind:'claimProjectRefund',projectId,amount:10_000_000n},vi.fn())).rejects.toMatchObject({phase:'confirmation_unknown',hash});
 mocks.public.getTransactionReceipt.mockResolvedValue({status:'success',blockNumber:100n,blockHash:s.blockHash});await gateway.recheck(hash);expect(mocks.wallet.writeContract).toHaveBeenCalledTimes(1);
});

it('Refundable terminal project without outstanding economics closes using current available budget',async()=>{
 terminalBudget();s.projectState=2;await gateway.execute(provider,creator,{kind:'closeProjectBudget',projectId,amount:10_000_000n},vi.fn());expect(mocks.public.simulateContract).toHaveBeenCalledWith(expect.objectContaining({functionName:'closeProjectBudget'}));
});

it.each([-1n, 0n, 1n])('expiry cleanup exact acceptBy offset %s', async offset => {
  s.timestamp = s.proposal.acceptBy + offset;
  const run = () => gateway.execute(provider, s.account!.account, {kind: 'expireProposal', projectId, proposalId}, vi.fn());
  if (offset > 0n) {await run(); expect(mocks.public.simulateContract).toHaveBeenCalledWith(expect.objectContaining({functionName: 'expireProposal', args: [proposalId], blockNumber: 100n}));}
  else {await expect(run()).rejects.toThrow('đúng hạn'); expect(mocks.wallet.writeContract).not.toHaveBeenCalled();}
});
it('creator cancels; unrelated wallet cannot cancel; stale snapshot permits permissionless expiry before deadline', async () => {
  await expect(gateway.execute(provider, s.account!.account, {kind: 'cancelProposal', projectId, proposalId}, vi.fn())).rejects.toThrow('Creator');
  vi.mocked(inspectProvider).mockResolvedValue({account: creator, detectedChainId: 11155111} as never);
  await gateway.execute(provider, creator, {kind: 'cancelProposal', projectId, proposalId}, vi.fn());
  expect(mocks.public.simulateContract).toHaveBeenCalledWith(expect.objectContaining({functionName: 'cancelProposal', args: [proposalId]}));
  s.milestone.evidenceHash = hash;
  await gateway.execute(provider, creator, {kind: 'expireProposal', projectId, proposalId}, vi.fn());
});
it('accept first blocks prepared cancellation; cleanup first blocks stale acceptance and unlocks replacement only on readback', async () => {
  vi.mocked(inspectProvider).mockResolvedValue({account: creator, detectedChainId: 11155111} as never);
  s.proposal.open = false; s.project.openProposal = zeroHash; s.project.openReview = s.reviewId; s.review.state = 1;
  await expect(gateway.execute(provider, creator, {kind: 'cancelProposal', projectId, proposalId}, vi.fn())).rejects.toThrow('đóng');
  s = reviewFixture(); s.proposal.open = false; s.project.openProposal = zeroHash; s.project.reserved = 0n; s.project.available = 20_000_000n;
  vi.mocked(inspectProvider).mockResolvedValue({account: s.account!.account, detectedChainId: 11155111} as never);
  await expect(accept()).rejects.toThrow('đóng'); expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
  vi.mocked(inspectProvider).mockResolvedValue({account: creator, detectedChainId: 11155111} as never);
  await gateway.execute(provider, creator, {kind: 'proposeReview', projectId, milestoneId: 0n, reviewer: s.proposal.proposedReviewer}, vi.fn());
});
it.each(['cancelProposal', 'expireProposal', 'registerProject', 'approveReviewBudget'] as const)('%s retains unknown hash and receipt-only recheck', async kind => {
  vi.mocked(inspectProvider).mockResolvedValue({account: creator, detectedChainId: 11155111} as never);
  if (kind === 'expireProposal') s.timestamp = s.proposal.acceptBy + 1n;
  if (kind === 'registerProject' || kind === 'approveReviewBudget') {
    s.project.exists = false; s.projectState = 0; s.milestone.state = 0;
    const original = mocks.public.readContract.getMockImplementation()!;
    mocks.public.readContract.mockImplementation(async args => (({reviewPeriod: 172800n, retryPeriod: 172800n, allowance: 20_000_000n} as Record<string, bigint>)[args.functionName] ?? original(args)));
  }
  mocks.public.waitForTransactionReceipt.mockRejectedValue(new Error('timeout'));
  const action = kind === 'registerProject' || kind === 'approveReviewBudget' ? {kind, projectId, amount: 20_000_000n} : {kind, projectId, proposalId};
  await expect(gateway.execute(provider, creator, action, vi.fn())).rejects.toMatchObject({phase: 'confirmation_unknown', hash});
  mocks.public.getTransactionReceipt.mockResolvedValue({status: 'success', blockNumber: 100n, blockHash: s.blockHash});
  await gateway.recheck(hash); expect(mocks.wallet.writeContract).toHaveBeenCalledTimes(1);
});

it.each([0, 1, 2])('closed proposal reason %s comes only from canonical bounded event lookup', async reason => {
 s.proposal.open=false;s.project.openProposal=zeroHash;s.project.reserved=0n;
 mocks.public.getLogs.mockResolvedValue([{args:{reason},blockNumber:99n,blockHash:s.blockHash}]);
 const data=await readProjectReview(gateway,projectId);expect(data.proposalCloseReason).toBe(reason);expect(mocks.public.getLogs).toHaveBeenCalledWith(expect.objectContaining({args:{proposalId},fromBlock:1n,toBlock:100n}));
});
it('approval targets Coordinator separately; allowance, balance and role are reread before register', async()=>{
 s.project.exists=false;s.projectState=0;s.milestone.state=0;
 vi.mocked(inspectProvider).mockResolvedValue({account:creator,detectedChainId:11155111} as never);
 await gateway.execute(provider,creator,{kind:'approveReviewBudget',projectId,amount:20_000_000n},vi.fn());
 expect(mocks.public.simulateContract).toHaveBeenCalledWith(expect.objectContaining({address:reviewConfig.mockUSDCAddress,functionName:'approve',args:[reviewConfig.coordinatorAddress,20_000_000n],blockNumber:100n}));
 expect(s.project.exists).toBe(false);await expect(gateway.execute(provider,creator,{kind:'registerProject',projectId,amount:20_000_000n},vi.fn())).rejects.toThrow('approve');
 s.coordinatorAllowance=20_000_000n;s.account!.balance=0n;await expect(gateway.execute(provider,creator,{kind:'registerProject',projectId,amount:20_000_000n},vi.fn())).rejects.toThrow('Số dư');
 s.account!.balance=100_000_000n;await gateway.execute(provider,creator,{kind:'registerProject',projectId,amount:20_000_000n},vi.fn());expect(mocks.public.simulateContract).toHaveBeenCalledWith(expect.objectContaining({functionName:'registerProject',args:[projectId]}));
});

it('keeps a directly verified current invitation when an old closed candidate has pruned close-reason history', async () => {
  s.milestone.rejectionCount = 1; s.proposal.snapshot.attempt = 2;
  const old = structuredClone(s);
  old.projectId = `0x${'7'.repeat(64)}`;
  old.escrow = `0x${'1'.repeat(40)}`;
  old.reviewId = `0x${'9'.repeat(64)}`;
  old.project.escrow = old.escrow;
  old.project.openProposal = zeroHash;
  old.project.reserved = 0n;
  old.proposal.id = `0x${'a'.repeat(64)}`;
  old.proposal.open = false;
  old.proposal.reviewId = old.reviewId;
  old.proposal.snapshot.projectId = old.projectId;
  old.review.snapshot.projectId = old.projectId;
  const original = mocks.public.readContract.getMockImplementation()!;
  mocks.public.readContract.mockImplementation(async args => {
    const {address, functionName, args: inputs} = args;
    if (functionName === 'projectIdByEscrow' && inputs[0] === old.escrow) return old.projectId;
    if (functionName === 'getProject' && inputs[0] === old.projectId)
      return address === reviewConfig.registryAddress ? {creator: old.creator, escrow: old.escrow} : old.project;
    if (functionName === 'getProposal' && inputs[0] === old.projectId) return old.proposal;
    if (functionName === 'reviewIdFor' && inputs[0] === old.projectId) return old.reviewId;
    if (functionName === 'getReview' && inputs[0] === old.reviewId) return old.review;
    if (functionName === 'locks' && inputs[0] === old.reviewId) return old.lock;
    if (address === old.escrow) {
      const values: Record<string, unknown> = {creator: old.creator, reviewer: reviewConfig.coordinatorAddress,
        fundingToken: reviewConfig.mockUSDCAddress, projectState: old.projectState,
        currentMilestoneId: old.currentMilestone, milestoneCount: 1n, getMilestone: old.milestone,
        reviewPeriod: 172800n, retryPeriod: 172800n};
      return values[functionName];
    }
    return original(args);
  });
  mocks.public.getLogs.mockImplementation(async ({event}) => {
    if (event.name === 'ProposalClosed') throw new Error('pruned history unavailable; eth_getLogs ProposalClosed');
    if (event.name === 'ReviewProposed') return [s, old].map(card => ({args: {projectId: card.projectId},
      blockHash: s.blockHash, transactionHash: hash, logIndex: card === s ? 1 : 2, removed: false}));
    return [];
  });
  const result = await discoverInvitations(gateway, s.account!.account);
  const pending = result.cards.filter(card => invitationStatus(card) === 'pending');
  expect(pending.map(card => card.proposal.id)).toEqual([s.proposal.id]);
  expect(acceptanceReasons(pending[0], s.account!.account)).toEqual([]);
  expect(result.historyDegraded).toBe(true);
  expect(result.historyError).toContain('eth_getLogs ProposalClosed');
  expect(result.cards.find(card => card.projectId === old.projectId)?.proposalCloseReason).toBeUndefined();
  expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
});

it('still rejects discovery when the mandatory current proposal read fails', async () => {
  mocks.public.getLogs.mockResolvedValue([{args: {projectId}, blockHash: s.blockHash,
    transactionHash: hash, logIndex: 1, removed: false}]);
  const original = mocks.public.readContract.getMockImplementation()!;
  mocks.public.readContract.mockImplementation(async args => {
    if (args.functionName === 'getProposal') throw new Error('getProposal fresh state unavailable');
    return original(args);
  });
  await expect(discoverInvitations(gateway, s.account!.account)).rejects.toThrow('getProposal fresh state unavailable');
  expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
});
