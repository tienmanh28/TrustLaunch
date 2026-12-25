import {isAddress, isHex, keccak256, toBytes, zeroAddress, zeroHash, type Address, type Hash} from 'viem';
import type {ReviewerConfig} from './config';
import {ReviewerPreflightError, capacityReasons, checkReviewerSnapshot, type ReviewerSnapshot} from './reviewerModel';
import {messages} from '../i18n';

const t = () => messages('core').reviewModel;

export interface AttemptSnapshot {projectId: Hash; milestoneId: bigint; attempt: number; evidenceHash: Hash; criteriaHash: Hash; deadline: bigint}
export interface ReviewProposal {exists: boolean; open: boolean; id: Hash; reviewId: Hash; proposedReviewer: Address; nonce: bigint; acceptBy: bigint; snapshot: AttemptSnapshot}
export interface CoordinatorProject {exists: boolean; closed: boolean; creator: Address; escrow: Address; available: bigint; reserved: bigint; refundable: bigint; openProposal: Hash; openReview: Hash}
export interface ReviewRecord {state: number; assignedReviewer: Address; snapshot: AttemptSnapshot}
export interface ReviewMilestone {state: number; rejectionCount: number; evidenceHash: Hash; criteriaHash: Hash; reviewDeadline: bigint; retryDeadline?: bigint; evidenceURI: string}
export interface ProjectReviewSnapshot {
  proposalCloseReason?: number;
  proposalHistoryError?: string;
  reviewPeriod?: bigint; retryPeriod?: bigint; coordinatorAllowance?: bigint;
  reviewerBudgetFunded?: bigint;
  attempts?: {id: Hash; review: ReviewRecord; lock: ProjectReviewSnapshot["lock"]}[]; inactivitySlash?: bigint; creatorSlashCredit?: bigint;
  metadataURI?: string; metadataHash?: Hash;
  projectId: Hash; creator: Address; escrow: Address; blockNumber: bigint; blockHash: Hash; timestamp: bigint;
  currentReviewState: number; supported: boolean; project: CoordinatorProject; proposal: ReviewProposal; review: ReviewRecord; reviewId: Hash;
  lock: readonly [Address, Address, number, boolean]; currentMilestone: bigint; projectState: number;
  milestone: ReviewMilestone; acceptanceTimeout: bigint; minimumReviewTime: bigint; reward: bigint;
  account?: ReviewerSnapshot;
}
export type ReviewAction = {kind: 'registerProject'; projectId: Hash; amount: bigint} | {kind: 'approveReviewBudget'; projectId: Hash; amount: bigint}
  | {kind: 'cancelProposal'; projectId: Hash; proposalId: Hash} | {kind: 'expireProposal'; projectId: Hash; proposalId: Hash}
  | {kind: 'proposeReview'; snapshot?: AttemptSnapshot; projectId: Hash; milestoneId: bigint; reviewer: Address}
  | {kind: 'acceptReview'; projectId: Hash; proposalId: Hash}
  | {kind: 'settleTimeout'; projectId: Hash; reviewId: Hash; snapshot: AttemptSnapshot}
  | {kind: 'recordDecision'; projectId: Hash; reviewId: Hash; snapshot: AttemptSnapshot; approved: boolean; rationaleHash: Hash};
export const sameAddress = (a?: string, b?: string) => !!a && !!b && a.toLowerCase() === b.toLowerCase();
export function reviewerAddressReason(input: string, s: ProjectReviewSnapshot, config: ReviewerConfig) {
  if (!isAddress(input)) return t().addressFormat;
  if ([zeroAddress, s.creator, s.escrow, config.coordinatorAddress, config.stakingAddress].some(a => sameAddress(a, input)))
    return t().addressRefused;
  return '';
}
export function liveSubmitted(s: ProjectReviewSnapshot) {
  const m = s.milestone;
  return s.projectState === 1 && m.state === 2 && m.rejectionCount < 2
    && m.reviewDeadline >= 172800n && m.reviewDeadline - 172800n <= s.timestamp;
}
export function matchesProposal(s: ProjectReviewSnapshot) {
  const p = s.proposal.snapshot, m = s.milestone;
  return liveSubmitted(s) && p.projectId === s.projectId && p.milestoneId === s.currentMilestone
    && p.attempt >= 1 && p.attempt <= 2 && p.attempt === m.rejectionCount + 1
    && p.deadline === m.reviewDeadline && p.evidenceHash === m.evidenceHash && p.criteriaHash === m.criteriaHash;
}
export function invitationStatus(s: ProjectReviewSnapshot): 'pending' | 'expired' | 'accepted' | 'stale' | 'none' | 'cancelled' | 'closedExpired' | 'closedStale' {
  if (!s.proposal.exists) return 'none';
  if (s.review.state !== 0 && s.reviewId === s.proposal.reviewId) return s.review.state === 1 ? 'accepted' : 'stale';
  if (!s.proposal.open && s.proposalCloseReason !== undefined) return (['cancelled', 'closedExpired', 'closedStale'] as const)[s.proposalCloseReason] ?? 'stale';
  if (!s.proposal.open || s.project.openProposal !== s.proposal.id || !matchesProposal(s)) return 'stale';
  return s.timestamp > s.proposal.acceptBy ? 'expired' : 'pending';
}
export const invitationLabels = {get cancelled() {return t().invitationCancelled;}, get closedExpired() {return t().invitationClosedExpired;}, get closedStale() {return t().invitationClosedStale;}, get pending() {return t().invitationPending;}, get expired() {return t().invitationExpired;}, get accepted() {return t().invitationAccepted;}, get stale() {return t().invitationStale;}, get none() {return t().invitationNone;}};
export function proposalReasons(s: ProjectReviewSnapshot, account?: Address) {
  const reasons: string[] = [];
  if (!sameAddress(account, s.creator)) reasons.push(t().walletNotAllowed);
  if (!s.supported || !s.project.exists) reasons.push(t().setupIncomplete);
  if (s.project.closed || !liveSubmitted(s)) reasons.push(t().cannotInviteYet);
  if (s.project.openProposal !== zeroHash || s.project.openReview !== zeroHash) reasons.push(t().stillOpen);
  if (s.currentReviewState !== 0) reasons.push(t().attemptHandled);
  if (s.project.available < s.reward) reasons.push(t().budgetLow);
  if (s.milestone.reviewDeadline < s.timestamp + s.minimumReviewTime) reasons.push(t().under24Hours);
  return reasons;
}
export function acceptanceReasons(s: ProjectReviewSnapshot, account?: Address) {
  const reasons: string[] = [];
  if (!sameAddress(account, s.proposal.proposedReviewer)) reasons.push(t().otherReviewer);
  const status = invitationStatus(s);
  if (status === 'expired') reasons.push(t().invitationOver);
  else if (status !== 'pending') reasons.push(t().invitationChangedOpen);
  if (!s.supported || !s.project.exists || s.project.closed || s.project.reserved !== s.reward || s.review.state !== 0)
    reasons.push(t().reviewStateBlocks);
  if (s.proposal.snapshot.deadline < s.timestamp + s.minimumReviewTime) reasons.push(t().under24Hours);
  if (!s.account || !sameAddress(s.account.account, account) || s.account.blockNumber !== s.blockNumber || s.account.blockHash !== s.blockHash)
    reasons.push(t().stakeUnread);
  else {
    checkReviewerSnapshot(s.account);
    if (!s.account.eligible || s.account.capacity === 0n) reasons.push(...capacityReasons(s.account));
  }
  return reasons;
}
export function proposalExpiryEstimate(s: ProjectReviewSnapshot) {
  const latest = s.milestone.reviewDeadline - s.minimumReviewTime;
  return latest < s.timestamp + s.acceptanceTimeout ? latest : s.timestamp + s.acceptanceTimeout;
}

export const changedAttempt = () => t().changedAttempt;
export function matchesReview(s: ProjectReviewSnapshot) {
  const r = s.review.snapshot, m = s.milestone;
  return liveSubmitted(s) && r.projectId === s.projectId && r.milestoneId === s.currentMilestone
    && r.attempt === m.rejectionCount + 1 && r.attempt >= 1 && r.attempt <= 2
    && r.deadline === m.reviewDeadline && r.evidenceHash === m.evidenceHash && r.criteriaHash === m.criteriaHash;
}
export function decisionReasons(s: ProjectReviewSnapshot, account?: Address) {
  const reasons: string[] = [];
  if (!sameAddress(account, s.review.assignedReviewer)) reasons.push(t().onlyAssigned);
  if (!s.supported || !s.project.exists || s.project.closed || s.review.state !== 1 || s.project.openReview !== s.reviewId
    || s.project.reserved !== s.reward || !matchesReview(s)) reasons.push(t().stateBlocksDecision);
  if (s.timestamp > s.review.snapshot.deadline) reasons.push(t().overdueNoDecision);
  if (s.lock[2] !== 1 || !sameAddress(s.lock[0], s.review.assignedReviewer)) reasons.push(t().lockUnverified);
  return reasons;
}
export function sameAttempt(a: AttemptSnapshot, b: AttemptSnapshot) {
  return a.projectId === b.projectId && a.milestoneId === b.milestoneId && a.attempt === b.attempt
    && a.deadline === b.deadline && a.evidenceHash === b.evidenceHash && a.criteriaHash === b.criteriaHash;
}
export function rationale(input: string) {
  const text = input.replace(/\r\n?/g, '\n');
  if (!text.trim()) throw new ReviewerPreflightError(t().rationaleEmpty);
  return {text, hash: keccak256(toBytes(text))};
}
export function validRationaleHash(hash: string) {return isHex(hash, {strict: true}) && hash.length === 66 && hash !== zeroHash;}
export function reviewStatus(s: ProjectReviewSnapshot) {
  return [t().notAccepted, s.timestamp > s.review.snapshot.deadline ? t().overdue : s.review.snapshot.deadline - s.timestamp <= 3600n ? t().awaitingDecisionSoon : t().awaitingDecision, t().milestoneApproved, t().milestoneRejected, t().timeoutProcessed][s.review.state] ?? t().unsupportedState;
}

// Mirrors both _matches and the reachable old-attempt reconciliation branch.
export function timeoutReasons(s: ProjectReviewSnapshot) {
  const reasons: string[] = [], r = s.review, a = r.snapshot, m = s.milestone;
  if (!s.supported || !s.project.exists || r.state !== 1 || s.project.openReview !== s.reviewId || s.project.reserved !== s.reward)
    reasons.push(t().stateBlocksTimeout);
  if (s.timestamp <= a.deadline) reasons.push(t().deadlineNotPassed);
  const reconciled = a.projectId === s.projectId && a.milestoneId === s.currentMilestone && m.criteriaHash === a.criteriaHash
    && ((a.attempt === 1 && m.rejectionCount === 1 && s.projectState === 1 && [2, 4].includes(m.state))
      || (m.rejectionCount >= a.attempt && m.rejectionCount <= 2 && m.state === 6 && s.projectState === 2));
  if (!matchesReview(s) && !reconciled) reasons.push(t().escrowMismatch);
  if (s.lock[2] !== 1 || !sameAddress(s.lock[0], r.assignedReviewer) || !sameAddress(s.lock[1], s.creator))
    reasons.push(t().lockUnverified);
  return reasons;
}
export function retryStatus(s: ProjectReviewSnapshot) {
  if (s.milestone.rejectionCount >= 2 || s.milestone.rejectionCount === 1 && s.projectState === 2
    || s.review.snapshot.milestoneId === s.currentMilestone && s.review.snapshot.attempt === 2 && s.review.state >= 2) return t().noAttemptsLeft;
  if (s.milestone.rejectionCount === 1 && s.milestone.state === 4) return s.timestamp > (s.milestone.retryDeadline ?? 0n)
    ? t().resubmitExpired : t().round2AwaitingEvidence;
  if (s.milestone.rejectionCount === 1 && s.milestone.state === 2 && s.currentReviewState === 0)
    return s.project.openReview !== zeroHash ? t().round2SettleFirst : s.project.openProposal !== zeroHash ? t().round2AwaitingReviewer : t().round2Ready;
  return '';
}

export function cleanupReasons(s: ProjectReviewSnapshot, account: Address | undefined, kind: 'cancelProposal' | 'expireProposal') {
  const reasons: string[] = [];
  if (!s.supported || !s.project.exists || !s.proposal.open || s.project.openProposal !== s.proposal.id)
    reasons.push(t().invitationChanged);
  if (kind === 'cancelProposal' && !sameAddress(account, s.creator)) reasons.push(t().onlyCreatorCancels);
  if (kind === 'expireProposal' && matchesProposal(s) && s.timestamp <= s.proposal.acceptBy)
    reasons.push(t().invitationStillValid);
  return reasons;
}
export function enrollmentReasons(s: ProjectReviewSnapshot, account?: Address, approval = false) {
  const reasons: string[] = [];
  if (!sameAddress(account, s.creator)) reasons.push(t().onlyCreatorRegisters);
  if (!s.supported) reasons.push(t().unknownCoordinator);
  if (s.project.exists) reasons.push(t().alreadyRegistered);
  if (s.projectState !== 0 || s.currentMilestone !== 0n || s.milestone.state !== 0 || s.milestone.rejectionCount !== 0)
    reasons.push(t().registerWindow);
  if (s.reviewPeriod !== 172800n || s.retryPeriod !== 172800n || !s.reviewerBudgetFunded)
    reasons.push(t().unsupportedTerms);
  if (!s.account || s.account.balance < (s.reviewerBudgetFunded ?? 0n)) reasons.push(t().balanceBelowBudget);
  if (!approval && (s.coordinatorAllowance ?? 0n) < (s.reviewerBudgetFunded ?? 0n)) reasons.push(t().approveFirst);
  return reasons;
}
