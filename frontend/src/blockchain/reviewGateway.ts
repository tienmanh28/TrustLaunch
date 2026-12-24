import {reviewerActionOutcome} from './actionOutcome';
import {REVIEW_REWARD} from './reviewPolicy';
import {createWalletClient, custom, parseAbiItem, zeroAddress, zeroHash, type Address, type Hash} from 'viem';
import {coordinatorAbi} from './coordinatorAbi';
import {mockUSDCAbi, milestoneEscrowAbi} from './abi';
import {reviewerStakingAbi} from './reviewerAbi';
import {projectRegistryAbi} from './registry';
import {ReviewerPreflightError} from './reviewerModel';
import {chainForId} from './config';
import type {ReviewerGateway} from './reviewerGateway';
import {inspectProvider, sessionWalletTransport, selectWalletProvider, type SelectedWalletProvider} from './walletProvider';
import {simulateBeforeSubmission, runTransaction, WrongNetworkError} from './transactions';
import type {TransactionUpdate} from './types';
import type {OnchainSnapshot} from './types';
import {cleanupReasons, enrollmentReasons, changedAttempt, timeoutReasons, decisionReasons, sameAttempt, validRationaleHash, acceptanceReasons, proposalReasons, reviewerAddressReason, sameAddress, type CoordinatorProject, type ProjectReviewSnapshot, type ReviewAction, type ReviewMilestone, type ReviewProposal, type ReviewRecord} from './reviewModel';

export async function readProjectReview(gateway: ReviewerGateway, projectId: Hash, account?: Address, pinnedBlock?: bigint, minimumBlock = 0n): Promise<ProjectReviewSnapshot> {
  const client = gateway.publicClient, config = gateway.config;
  const blockNumber = pinnedBlock ?? await client.getBlockNumber();
  if (blockNumber < minimumBlock) throw new Error('Stake snapshot RPC chưa đến block xác nhận giao dịch.');
  const read = <T>(address: Address, abi: typeof mockUSDCAbi | typeof coordinatorAbi | typeof milestoneEscrowAbi | typeof projectRegistryAbi | typeof reviewerStakingAbi, functionName: string, args: readonly unknown[] = []) =>
    client.readContract({address, abi, functionName, args, blockNumber} as never) as Promise<T>;
  const [verified, identity, project, proposal, policy] = await Promise.all([
    gateway.read(account ?? zeroAddress, minimumBlock, blockNumber),
    read<{creator: Address; escrow: Address; metadataURI: string; metadataHash: Hash}>(config.registryAddress, projectRegistryAbi, 'getProject', [projectId]),
    read<CoordinatorProject>(config.coordinatorAddress, coordinatorAbi, 'getProject', [projectId]),
    read<ReviewProposal>(config.coordinatorAddress, coordinatorAbi, 'getProposal', [projectId]),
    Promise.all(['ACCEPTANCE_TIMEOUT', 'MINIMUM_REVIEW_TIME', 'REWARD_PER_REVIEW', 'REVIEW_PERIOD', 'RETRY_PERIOD'].map(name => read<bigint>(config.coordinatorAddress, coordinatorAbi, name))),
  ]);
  if (policy[0] !== 86400n || policy[1] !== 86400n || policy[2] !== REVIEW_REWARD || policy[3] !== 172800n || policy[4] !== 172800n)
    throw new Error('Cấu hình policy đánh giá chưa được hỗ trợ.');
  const escrow = identity.escrow;
  const [code, reverse, creator, reviewer, token, projectState, currentMilestone, milestoneCount] = await Promise.all([
    client.getCode({address: escrow, blockNumber}),
    read<Hash>(config.registryAddress, projectRegistryAbi, 'projectIdByEscrow', [escrow]),
    read<Address>(escrow, milestoneEscrowAbi, 'creator'), read<Address>(escrow, milestoneEscrowAbi, 'reviewer'),
    read<Address>(escrow, milestoneEscrowAbi, 'fundingToken'), read<number>(escrow, milestoneEscrowAbi, 'projectState'),
    read<bigint>(escrow, milestoneEscrowAbi, 'currentMilestoneId'),
    read<bigint>(escrow, milestoneEscrowAbi, 'milestoneCount'),
  ]);
  if (!code || code === '0x' || reverse !== projectId || !sameAddress(creator, identity.creator) || !sameAddress(token, config.mockUSDCAddress)
    || project.exists && (!sameAddress(project.creator, creator) || !sameAddress(project.escrow, escrow)))
    throw new Error('Cấu hình hợp đồng giữ vốn không phù hợp.');
  const [reviewPeriod, retryPeriod, coordinatorAllowance] = await Promise.all([
    read<bigint>(escrow, milestoneEscrowAbi, 'reviewPeriod'), read<bigint>(escrow, milestoneEscrowAbi, 'retryPeriod'),
    account ? read<bigint>(config.mockUSDCAddress, mockUSDCAbi, 'allowance', [account, config.coordinatorAddress]) : Promise.resolve(0n),
  ]);
  const milestone = await read<ReviewMilestone>(escrow, milestoneEscrowAbi, 'getMilestone', [currentMilestone]);
  const currentReviewId = await read<Hash>(config.coordinatorAddress, coordinatorAbi, 'reviewIdFor', [projectId, currentMilestone, Math.min(2, milestone.rejectionCount + 1)]);
  const reviewId = project.openReview !== zeroHash ? project.openReview : proposal.exists ? proposal.reviewId : currentReviewId;
  const [review, currentReview, lock] = await Promise.all([
    read<ReviewRecord>(config.coordinatorAddress, coordinatorAbi, 'getReview', [reviewId]),
    reviewId === currentReviewId ? Promise.resolve(undefined) : read<ReviewRecord>(config.coordinatorAddress, coordinatorAbi, 'getReview', [currentReviewId]),
    read<ProjectReviewSnapshot['lock']>(config.stakingAddress, reviewerStakingAbi, 'locks', [reviewId]),
  ]);
  const [inactivitySlash, creatorSlashCredit, attempts] = await Promise.all([
    read<bigint>(config.stakingAddress, reviewerStakingAbi, 'INACTIVITY_SLASH'),
    read<bigint>(config.stakingAddress, reviewerStakingAbi, 'slashCredit', [creator]),
    Promise.all([1, 2].map(async attempt => {
      const id = await read<Hash>(config.coordinatorAddress, coordinatorAbi, 'reviewIdFor', [projectId, currentMilestone, attempt]);
      const [record, collateral] = await Promise.all([id === reviewId ? Promise.resolve(review) : id === currentReviewId && currentReview ? Promise.resolve(currentReview) : read<ReviewRecord>(config.coordinatorAddress, coordinatorAbi, 'getReview', [id]), id === reviewId ? Promise.resolve(lock) : read<ProjectReviewSnapshot['lock']>(config.stakingAddress, reviewerStakingAbi, 'locks', [id])]);
      return {id, review: record, lock: collateral};
    })),
  ]);
  let proposalCloseReason: number | undefined, proposalHistoryError: string | undefined;
  if (proposal.exists && !proposal.open && review.state === 0) {
    // Latest retained proposal only, bounded recent window. Missing history
    // remains unknown; never infer a close reason from wall-clock expiry.
    const start = config.coordinatorDeploymentBlock ?? config.registryDeploymentBlock;
    const fromBlock = blockNumber > start + 20_000n ? blockNumber - 20_000n : start;
    try {
      const logs = await client.getLogs({address: config.coordinatorAddress,
        event: parseAbiItem('event ProposalClosed(bytes32 indexed proposalId, bytes32 indexed reviewId, uint8 reason)'),
        args: {proposalId: proposal.id}, fromBlock, toBlock: blockNumber});
      const log = logs.at(-1);
      if (log && log.blockNumber !== null && (await client.getBlock({blockNumber: log.blockNumber})).hash === log.blockHash)
        proposalCloseReason = Number(log.args.reason);
    } catch (cause) {
      // A historical close reason is presentation only. Its absence must not
      // discard freshly verified current proposals in the same discovery page.
      proposalHistoryError = cause instanceof Error ? cause.message : String(cause);
    }
  }
  if ((await client.getBlock({blockNumber})).hash !== verified.blockHash) throw new Error('Stake snapshot đã thay đổi do reorg. Đọc lại chain.');
  return {proposalCloseReason, proposalHistoryError, reviewPeriod, retryPeriod, coordinatorAllowance, reviewerBudgetFunded: 2n * milestoneCount * policy[2], metadataURI: identity.metadataURI, metadataHash: identity.metadataHash, projectId, creator, escrow, blockNumber, blockHash: verified.blockHash, timestamp: verified.timestamp,
    attempts, inactivitySlash, creatorSlashCredit, supported: sameAddress(reviewer, config.coordinatorAddress), project, proposal, review, reviewId, lock,
    currentReviewState: (currentReview ?? review).state, currentMilestone, projectState, milestone,
    acceptanceTimeout: policy[0], minimumReviewTime: policy[1], reward: policy[2], account: account ? verified : undefined};
}
// Strict signing reader: identical mandatory checks to readProjectReview above,
// with independent requests scheduled together. No reused display snapshots.
export async function readProjectReviewForPreflight(gateway: ReviewerGateway, projectId: Hash, account?: Address, pinnedBlock?: bigint, minimumBlock = 0n): Promise<ProjectReviewSnapshot> {
  const client = gateway.publicClient, config = gateway.config;
  const blockNumber = pinnedBlock ?? await client.getBlockNumber();
  if (blockNumber < minimumBlock) throw new Error('Stake snapshot RPC chưa đến block xác nhận giao dịch.');
  const read = <T>(address: Address, abi: typeof mockUSDCAbi | typeof coordinatorAbi | typeof milestoneEscrowAbi | typeof projectRegistryAbi | typeof reviewerStakingAbi, functionName: string, args: readonly unknown[] = []) =>
    client.readContract({address, abi, functionName, args, blockNumber} as never) as Promise<T>;
  const [verified, identity, project, proposal, policy] = await Promise.all([
    gateway.read(account ?? zeroAddress, minimumBlock, blockNumber),
    read<{creator: Address; escrow: Address; metadataURI: string; metadataHash: Hash}>(config.registryAddress, projectRegistryAbi, 'getProject', [projectId]),
    read<CoordinatorProject>(config.coordinatorAddress, coordinatorAbi, 'getProject', [projectId]),
    read<ReviewProposal>(config.coordinatorAddress, coordinatorAbi, 'getProposal', [projectId]),
    Promise.all(['ACCEPTANCE_TIMEOUT', 'MINIMUM_REVIEW_TIME', 'REWARD_PER_REVIEW', 'REVIEW_PERIOD', 'RETRY_PERIOD'].map(name => read<bigint>(config.coordinatorAddress, coordinatorAbi, name))),
  ]);
  if (policy[0] !== 86400n || policy[1] !== 86400n || policy[2] !== REVIEW_REWARD || policy[3] !== 172800n || policy[4] !== 172800n)
    throw new Error('Cấu hình policy đánh giá chưa được hỗ trợ.');
  const escrow = identity.escrow;
  const [code, reverse, creator, reviewer, token, projectState, currentMilestone, milestoneCount, reviewPeriod, retryPeriod, coordinatorAllowance, inactivitySlash, creatorSlashCredit] = await Promise.all([
    client.getCode({address: escrow, blockNumber}),
    read<Hash>(config.registryAddress, projectRegistryAbi, 'projectIdByEscrow', [escrow]),
    read<Address>(escrow, milestoneEscrowAbi, 'creator'), read<Address>(escrow, milestoneEscrowAbi, 'reviewer'),
    read<Address>(escrow, milestoneEscrowAbi, 'fundingToken'), read<number>(escrow, milestoneEscrowAbi, 'projectState'),
    read<bigint>(escrow, milestoneEscrowAbi, 'currentMilestoneId'),
    read<bigint>(escrow, milestoneEscrowAbi, 'milestoneCount'),
    read<bigint>(escrow, milestoneEscrowAbi, 'reviewPeriod'), read<bigint>(escrow, milestoneEscrowAbi, 'retryPeriod'),
    account ? read<bigint>(config.mockUSDCAddress, mockUSDCAbi, 'allowance', [account, config.coordinatorAddress]) : Promise.resolve(0n),
    read<bigint>(config.stakingAddress, reviewerStakingAbi, 'INACTIVITY_SLASH'),
    read<bigint>(config.stakingAddress, reviewerStakingAbi, 'slashCredit', [identity.creator]),
  ]);
  if (!code || code === '0x' || reverse !== projectId || !sameAddress(creator, identity.creator) || !sameAddress(token, config.mockUSDCAddress)
    || project.exists && (!sameAddress(project.creator, creator) || !sameAddress(project.escrow, escrow)))
    throw new Error('Cấu hình hợp đồng giữ vốn không phù hợp.');
  // The only remaining getter dependency is currentMilestone -> milestone/IDs
  // -> records. Both attempt IDs are fresh reads, never cached UI scheduling hints.
  const [milestone, ids] = await Promise.all([
    read<ReviewMilestone>(escrow, milestoneEscrowAbi, 'getMilestone', [currentMilestone]),
    Promise.all([1, 2].map(attempt => read<Hash>(config.coordinatorAddress, coordinatorAbi, 'reviewIdFor', [projectId, currentMilestone, attempt]))),
  ]);
  const currentReviewId = ids[Math.min(2, milestone.rejectionCount + 1) - 1];
  const reviewId = project.openReview !== zeroHash ? project.openReview : proposal.exists ? proposal.reviewId : currentReviewId;
  const unique = [...new Set([...ids, reviewId])];
  const records = new Map(await Promise.all(unique.map(async id => {
    const [review, lock] = await Promise.all([read<ReviewRecord>(config.coordinatorAddress, coordinatorAbi, 'getReview', [id]),
      read<ProjectReviewSnapshot['lock']>(config.stakingAddress, reviewerStakingAbi, 'locks', [id])]);
    return [id, {review, lock}] as const;
  })));
  const {review, lock} = records.get(reviewId)!;
  const currentReview = records.get(currentReviewId)!.review;
  const attempts = ids.map(id => ({id, ...records.get(id)!}));
  let proposalCloseReason: number | undefined, proposalHistoryError: string | undefined;
  // Proposal-close logs are optional presentation data. Signing preflight uses
  // current proposal/review getters and canonical B only, with no getLogs path.
  if ((await client.getBlock({blockNumber})).hash !== verified.blockHash) throw new Error('Stake snapshot đã thay đổi do reorg. Đọc lại chain.');
  return {proposalCloseReason, proposalHistoryError, reviewPeriod, retryPeriod, coordinatorAllowance, reviewerBudgetFunded: 2n * milestoneCount * policy[2], metadataURI: identity.metadataURI, metadataHash: identity.metadataHash, projectId, creator, escrow, blockNumber, blockHash: verified.blockHash, timestamp: verified.timestamp,
    attempts, inactivitySlash, creatorSlashCredit, supported: sameAddress(reviewer, config.coordinatorAddress), project, proposal, review, reviewId, lock,
    currentReviewState: (currentReview ?? review).state, currentMilestone, projectState, milestone,
    acceptanceTimeout: policy[0], minimumReviewTime: policy[1], reward: policy[2], account: account ? verified : undefined};
}
export async function executeReview(gateway: ReviewerGateway, selected: SelectedWalletProvider, account: Address, action: ReviewAction, onUpdate: (update: TransactionUpdate) => void, sessionValid: () => boolean = () => true) {
  const verify = async () => {
    if (!sessionValid()) throw new Error('Ví đã đổi phiên. Chuẩn bị lại thao tác trước khi ký.');
    const current = await selectWalletProvider(gateway.config.chainId, selected);
    if (current.provider !== selected.provider) throw new Error('Ví đã đổi provider. Đọc lại từ chain trước khi ký.');
    const diagnostic = await inspectProvider(selected, gateway.config.chainId);
    if (diagnostic.detectedChainId !== gateway.config.chainId) throw new WrongNetworkError(gateway.config.chainId, diagnostic.detectedChainId ?? 0);
    if (!sameAddress(diagnostic.account, account)) throw new Error('Ví đã đổi account. Đọc lại từ chain trước khi ký.');
      if (!sessionValid()) throw new Error('Ví đã đổi phiên. Chuẩn bị lại thao tác trước khi ký.');
  };
  await verify();
  const fresh = await readProjectReviewForPreflight(gateway, action.projectId, account);
  const enrollment = action.kind === 'registerProject' || action.kind === 'approveReviewBudget';
  const cleanup = action.kind === 'cancelProposal' || action.kind === 'expireProposal';
  const reasons = enrollment ? enrollmentReasons(fresh, account, action.kind === 'approveReviewBudget') : cleanup ? cleanupReasons(fresh, account, action.kind as 'cancelProposal' | 'expireProposal') : action.kind === 'proposeReview' ? proposalReasons(fresh, account) : action.kind === 'acceptReview' ? acceptanceReasons(fresh, account) : action.kind === 'settleTimeout' ? timeoutReasons(fresh) : decisionReasons(fresh, account);
  if (action.kind === 'registerProject' || action.kind === 'approveReviewBudget') {
    if (action.amount !== fresh.reviewerBudgetFunded) reasons.push('Ngân sách đã thay đổi; xác nhận lại.');
  } else if (action.kind === 'proposeReview') {
    if (action.snapshot && !sameAttempt(action.snapshot, {projectId: fresh.projectId, milestoneId: fresh.currentMilestone, attempt: fresh.milestone.rejectionCount + 1, deadline: fresh.milestone.reviewDeadline, evidenceHash: fresh.milestone.evidenceHash, criteriaHash: fresh.milestone.criteriaHash})) throw new ReviewerPreflightError(changedAttempt);
    const addressReason = reviewerAddressReason(action.reviewer, fresh, gateway.config);
    if (addressReason) reasons.push(addressReason);
    if (action.milestoneId !== fresh.currentMilestone) reasons.push('Milestone hoặc lần đánh giá đã thay đổi.');
  } else if ((action.kind === 'recordDecision' || action.kind === 'settleTimeout')) {
    if (action.reviewId !== fresh.reviewId || !sameAttempt(action.snapshot, fresh.review.snapshot)) throw new ReviewerPreflightError(changedAttempt);
    if (action.kind === 'recordDecision' && !validRationaleHash(action.rationaleHash)) reasons.push('Hash lý do quyết định phải là bytes32 khác zero.');
  } else if (action.proposalId !== fresh.proposal.id) reasons.push('Lời mời đã thay đổi hoặc đã đóng.');
  if (reasons.length) throw new ReviewerPreflightError(reasons.join(' '));
  await verify();
  const wallet = createWalletClient({chain: chainForId(gateway.config.chainId), transport: sessionWalletTransport(selected.provider, sessionValid)});
  const abi = [...coordinatorAbi, ...reviewerStakingAbi.filter(item => item.type === 'error'), ...milestoneEscrowAbi.filter(item => item.type === 'error'), ...projectRegistryAbi.filter(item => item.type === 'error')] as const;
  return runTransaction({expectedChainId: gateway.config.chainId, getChainId: () => wallet.getChainId(), onUpdate,
    outcome: reviewerActionOutcome(gateway.config, account, action),
    prepareSignature: async () => {
      const call = reviewCall(action, gateway.config.coordinatorAddress);
      const simulation = await simulateBeforeSubmission(() => gateway.publicClient.simulateContract({account,
        address: action.kind === 'approveReviewBudget' ? gateway.config.mockUSDCAddress : gateway.config.coordinatorAddress,
        abi: action.kind === 'approveReviewBudget' ? mockUSDCAbi : abi,
        ...call, blockNumber: fresh.blockNumber} as never));
      await verify();
      return () => wallet.writeContract(simulation.request as never);
    }, waitForReceipt: async hash => {
      const receipt = await gateway.publicClient.waitForTransactionReceipt({hash});
      if (typeof receipt.blockNumber !== 'bigint' || receipt.blockNumber < 0n
        || typeof receipt.blockHash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(receipt.blockHash)) throw new Error('Receipt chưa có block xác minh được.');
      const canonical = await gateway.publicClient.getBlock({blockNumber: receipt.blockNumber});
      if (!canonical.hash || canonical.hash.toLowerCase() !== receipt.blockHash.toLowerCase()) throw new Error('Receipt chưa nằm trên chain canonical.');
      return receipt;
    },
  });
}

function reviewCall(action: ReviewAction, coordinator: Address) {
  switch (action.kind) {
    case 'approveReviewBudget': return {functionName: 'approve', args: [coordinator, action.amount]};
    case 'registerProject': return {functionName: action.kind, args: [action.projectId]};
    case 'cancelProposal': case 'expireProposal': case 'acceptReview': return {functionName: action.kind, args: [action.proposalId]};
    case 'proposeReview': return {functionName: action.kind, args: [action.projectId, action.milestoneId, action.reviewer]};
    case 'settleTimeout': return {functionName: action.kind, args: [action.reviewId]};
    case 'recordDecision': return {functionName: action.kind, args: [action.reviewId, action.approved, action.rationaleHash]};
  }
}

// Display only: the already verified escrow snapshot supplies scheduling hints,
// never authority. Every binding, term, milestone and ledger is read fresh at B;
// a stale/mismatched hint fails closed. Signing keeps readProjectReview above.
export async function readProjectReviewForDisplay(gateway: ReviewerGateway, projectId: Hash, account: Address | undefined,
  escrow: Address, hint: OnchainSnapshot, includeProposalHistory = true): Promise<ProjectReviewSnapshot> {
  const client = gateway.publicClient, config = gateway.config, blockNumber = hint.blockNumber;
  const read = <T>(address: Address, abi: typeof mockUSDCAbi | typeof coordinatorAbi | typeof milestoneEscrowAbi | typeof projectRegistryAbi | typeof reviewerStakingAbi, functionName: string, args: readonly unknown[] = []) =>
    client.readContract({address, abi, functionName, args, blockNumber} as never) as Promise<T>;
  const [verified, identity, project, proposal, policy, code, reverse, creator, reviewer, token, projectState, currentMilestone, milestoneCount,
    reviewPeriod, retryPeriod, coordinatorAllowance, milestone, ids, inactivitySlash, creatorSlashCredit] = await Promise.all([
    gateway.read(account ?? zeroAddress, 0n, blockNumber),
    read<{creator: Address; escrow: Address; metadataURI: string; metadataHash: Hash}>(config.registryAddress, projectRegistryAbi, 'getProject', [projectId]),
    read<CoordinatorProject>(config.coordinatorAddress, coordinatorAbi, 'getProject', [projectId]),
    read<ReviewProposal>(config.coordinatorAddress, coordinatorAbi, 'getProposal', [projectId]),
    Promise.all(['ACCEPTANCE_TIMEOUT', 'MINIMUM_REVIEW_TIME', 'REWARD_PER_REVIEW', 'REVIEW_PERIOD', 'RETRY_PERIOD'].map(name => read<bigint>(config.coordinatorAddress, coordinatorAbi, name))),
    client.getCode({address: escrow, blockNumber}), read<Hash>(config.registryAddress, projectRegistryAbi, 'projectIdByEscrow', [escrow]),
    read<Address>(escrow, milestoneEscrowAbi, 'creator'), read<Address>(escrow, milestoneEscrowAbi, 'reviewer'),
    read<Address>(escrow, milestoneEscrowAbi, 'fundingToken'), read<number>(escrow, milestoneEscrowAbi, 'projectState'),
    read<bigint>(escrow, milestoneEscrowAbi, 'currentMilestoneId'), read<bigint>(escrow, milestoneEscrowAbi, 'milestoneCount'),
    read<bigint>(escrow, milestoneEscrowAbi, 'reviewPeriod'), read<bigint>(escrow, milestoneEscrowAbi, 'retryPeriod'),
    account ? read<bigint>(config.mockUSDCAddress, mockUSDCAbi, 'allowance', [account, config.coordinatorAddress]) : Promise.resolve(0n),
    read<ReviewMilestone>(escrow, milestoneEscrowAbi, 'getMilestone', [hint.currentMilestoneId]),
    Promise.all([1, 2].map(attempt => read<Hash>(config.coordinatorAddress, coordinatorAbi, 'reviewIdFor', [projectId, hint.currentMilestoneId, attempt]))),
    read<bigint>(config.stakingAddress, reviewerStakingAbi, 'INACTIVITY_SLASH'),
    read<bigint>(config.stakingAddress, reviewerStakingAbi, 'slashCredit', [hint.creator]),
  ]);
  if (policy[0] !== 86400n || policy[1] !== 86400n || policy[2] !== REVIEW_REWARD || policy[3] !== 172800n || policy[4] !== 172800n)
    throw new Error('Cấu hình policy đánh giá chưa được hỗ trợ.');
  if (!code || code === '0x' || reverse !== projectId || !sameAddress(identity.escrow, escrow) || !sameAddress(creator, identity.creator)
    || !sameAddress(token, config.mockUSDCAddress) || project.exists && (!sameAddress(project.creator, creator) || !sameAddress(project.escrow, escrow)))
    throw new Error('Cấu hình hợp đồng giữ vốn không phù hợp.');
  const hintedMilestone = hint.milestones[Number(hint.currentMilestoneId)];
  if (!sameAddress(hint.creator, creator) || !sameAddress(hint.fundingToken, token) || !sameAddress(hint.reviewer, reviewer)
    || hint.currentMilestoneId !== currentMilestone || hint.projectState !== projectState || BigInt(hint.milestones.length) !== milestoneCount
    || hint.reviewPeriod !== reviewPeriod || hint.retryPeriod !== retryPeriod || !hintedMilestone
    || Object.entries(milestone).some(([key, value]) => value !== hintedMilestone[key as keyof typeof hintedMilestone]))
    throw new Error('Project snapshots disagree');
  const currentReviewId = ids[Math.min(2, milestone.rejectionCount + 1) - 1];
  const reviewId = project.openReview !== zeroHash ? project.openReview : proposal.exists ? proposal.reviewId : currentReviewId;
  const unique = [...new Set([...ids, reviewId])];
  const records = new Map(await Promise.all(unique.map(async id => {
    const [review, lock] = await Promise.all([read<ReviewRecord>(config.coordinatorAddress, coordinatorAbi, 'getReview', [id]),
      read<ProjectReviewSnapshot['lock']>(config.stakingAddress, reviewerStakingAbi, 'locks', [id])]);
    return [id, {review, lock}] as const;
  })));
  const {review, lock} = records.get(reviewId)!;
  const attempts = ids.map(id => ({id, ...records.get(id)!}));
  let proposalCloseReason: number | undefined, proposalHistoryError: string | undefined;
  if (includeProposalHistory && proposal.exists && !proposal.open && review.state === 0) {
    const start = config.coordinatorDeploymentBlock ?? config.registryDeploymentBlock;
    const fromBlock = blockNumber > start + 20_000n ? blockNumber - 20_000n : start;
    try {
      const logs = await client.getLogs({address: config.coordinatorAddress,
        event: parseAbiItem('event ProposalClosed(bytes32 indexed proposalId, bytes32 indexed reviewId, uint8 reason)'),
        args: {proposalId: proposal.id}, fromBlock, toBlock: blockNumber});
      const log = logs.at(-1);
      if (log && log.blockNumber !== null && (await client.getBlock({blockNumber: log.blockNumber})).hash === log.blockHash)
        proposalCloseReason = Number(log.args.reason);
    } catch (cause) {proposalHistoryError = cause instanceof Error ? cause.message : String(cause);}
  }
  if ((await client.getBlock({blockNumber})).hash !== verified.blockHash) throw new Error('Stake snapshot đã thay đổi do reorg. Đọc lại chain.');
  return {proposalCloseReason, proposalHistoryError, reviewPeriod, retryPeriod, coordinatorAllowance, reviewerBudgetFunded: 2n * milestoneCount * policy[2],
    metadataURI: identity.metadataURI, metadataHash: identity.metadataHash, projectId, creator, escrow, blockNumber, blockHash: verified.blockHash, timestamp: verified.timestamp,
    attempts, inactivitySlash, creatorSlashCredit, supported: sameAddress(reviewer, config.coordinatorAddress), project, proposal, review, reviewId, lock,
    currentReviewState: records.get(currentReviewId)!.review.state, currentMilestone, projectState, milestone,
    acceptanceTimeout: policy[0], minimumReviewTime: policy[1], reward: policy[2], account: account ? verified : undefined};
}

// Presentation only. Call after publishing verified current data; never await
// this history from a signing preflight or the initial page-ready path.
export async function readProposalCloseHistory(gateway: ReviewerGateway, snapshot: ProjectReviewSnapshot): Promise<Pick<ProjectReviewSnapshot, 'proposalCloseReason' | 'proposalHistoryError'>> {
  if (!snapshot.proposal.exists || snapshot.proposal.open || snapshot.review.state !== 0) return {};
  const start = gateway.config.coordinatorDeploymentBlock ?? gateway.config.registryDeploymentBlock;
  const fromBlock = snapshot.blockNumber > start + 20_000n ? snapshot.blockNumber - 20_000n : start;
  try {
    const logs = await gateway.publicClient.getLogs({address: gateway.config.coordinatorAddress,
      event: parseAbiItem('event ProposalClosed(bytes32 indexed proposalId, bytes32 indexed reviewId, uint8 reason)'),
      args: {proposalId: snapshot.proposal.id}, fromBlock, toBlock: snapshot.blockNumber});
    const log = logs.at(-1);
    if (!log || log.blockNumber === null) return {};
    if ((await gateway.publicClient.getBlock({blockNumber: log.blockNumber})).hash !== log.blockHash
      || (await gateway.publicClient.getBlock({blockNumber: snapshot.blockNumber})).hash !== snapshot.blockHash)
      throw new Error('Proposal history canonical block changed');
    return {proposalCloseReason: Number(log.args.reason)};
  } catch (cause) {return {proposalHistoryError: cause instanceof Error ? cause.message : String(cause)};}
}
