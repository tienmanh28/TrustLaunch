import {isAddress, isHex, keccak256, toBytes, zeroAddress, zeroHash, type Address, type Hash} from 'viem';
import type {ReviewerConfig} from './config';
import {ReviewerPreflightError, capacityReasons, checkReviewerSnapshot, type ReviewerSnapshot} from './reviewerModel';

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
  if (!isAddress(input)) return 'Nhập địa chỉ ví reviewer hợp lệ.';
  if ([zeroAddress, s.creator, s.escrow, config.coordinatorAddress, config.stakingAddress].some(a => sameAddress(a, input)))
    return 'Địa chỉ reviewer không được phép: không dùng ví người tạo hoặc địa chỉ hợp đồng hệ thống.';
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
export const invitationLabels = {cancelled: 'Đã hủy lời mời', closedExpired: 'Đã dọn lời mời hết hạn', closedStale: 'Đã dọn lời mời không còn hiệu lực', pending: 'Đang chờ reviewer', expired: 'Hết thời hạn chấp nhận — chưa dọn trạng thái', accepted: 'Đã chấp nhận · đánh giá đang hoạt động', stale: 'Đã thay thế / không còn hiệu lực', none: 'Chưa có lời mời · đánh giá chưa bắt đầu'};
export function proposalReasons(s: ProjectReviewSnapshot, account?: Address) {
  const reasons: string[] = [];
  if (!sameAddress(account, s.creator)) reasons.push('Ví này không có quyền thực hiện thao tác. Kiểm tra ví đang kết nối.');
  if (!s.supported || !s.project.exists) reasons.push('Chưa hoàn tất thiết lập hệ thống đánh giá.');
  if (s.project.closed || !liveSubmitted(s)) reasons.push('Trạng thái dự án hoặc milestone chưa cho phép mời reviewer.');
  if (s.project.openProposal !== zeroHash || s.project.openReview !== zeroHash) reasons.push('Còn lời mời hoặc đánh giá chưa xử lý. Hoàn tất bước đó trước.');
  if (s.currentReviewState !== 0) reasons.push('Lần đánh giá này đã được xử lý; không thể thực hiện lại.');
  if (s.project.available < s.reward) reasons.push('Ngân sách phí reviewer không đủ cho thao tác này.');
  if (s.milestone.reviewDeadline < s.timestamp + s.minimumReviewTime) reasons.push('Không còn đủ 24 giờ để nhận đánh giá trước hạn.');
  return reasons;
}
export function acceptanceReasons(s: ProjectReviewSnapshot, account?: Address) {
  const reasons: string[] = [];
  if (!sameAddress(account, s.proposal.proposedReviewer)) reasons.push('Lời mời này dành cho ví reviewer khác.');
  const status = invitationStatus(s);
  if (status === 'expired') reasons.push('Lời mời đã hết hạn.');
  else if (status !== 'pending') reasons.push('Lời mời đã thay đổi hoặc đã đóng. Mở lời mời hiện tại.');
  if (!s.supported || !s.project.exists || s.project.closed || s.project.reserved !== s.reward || s.review.state !== 0)
    reasons.push('Đánh giá không ở trạng thái cho phép thao tác này. Đọc lại chain.');
  if (s.proposal.snapshot.deadline < s.timestamp + s.minimumReviewTime) reasons.push('Không còn đủ 24 giờ để nhận đánh giá trước hạn.');
  if (!s.account || !sameAddress(s.account.account, account) || s.account.blockNumber !== s.blockNumber || s.account.blockHash !== s.blockHash)
    reasons.push('Chưa đọc được stake hiện tại cùng snapshot. Đọc lại từ chain.');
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

export const changedAttempt = 'Review attempt has changed. Reload current state before signing.';
export function matchesReview(s: ProjectReviewSnapshot) {
  const r = s.review.snapshot, m = s.milestone;
  return liveSubmitted(s) && r.projectId === s.projectId && r.milestoneId === s.currentMilestone
    && r.attempt === m.rejectionCount + 1 && r.attempt >= 1 && r.attempt <= 2
    && r.deadline === m.reviewDeadline && r.evidenceHash === m.evidenceHash && r.criteriaHash === m.criteriaHash;
}
export function decisionReasons(s: ProjectReviewSnapshot, account?: Address) {
  const reasons: string[] = [];
  if (!sameAddress(account, s.review.assignedReviewer)) reasons.push('Chỉ reviewer được phân công hiện tại có thể quyết định milestone.');
  if (!s.supported || !s.project.exists || s.project.closed || s.review.state !== 1 || s.project.openReview !== s.reviewId
    || s.project.reserved !== s.reward || !matchesReview(s)) reasons.push('Đánh giá không ở trạng thái cho phép quyết định. Đọc lại chain.');
  if (s.timestamp > s.review.snapshot.deadline) reasons.push('Quá hạn — chưa xử lý timeout. Không thể ghi nhận quyết định sau hạn.');
  if (s.lock[2] !== 1 || !sameAddress(s.lock[0], s.review.assignedReviewer)) reasons.push('Chưa xác minh được khóa bảo đảm của đánh giá.');
  return reasons;
}
export function sameAttempt(a: AttemptSnapshot, b: AttemptSnapshot) {
  return a.projectId === b.projectId && a.milestoneId === b.milestoneId && a.attempt === b.attempt
    && a.deadline === b.deadline && a.evidenceHash === b.evidenceHash && a.criteriaHash === b.criteriaHash;
}
export function rationale(input: string) {
  const text = input.replace(/\r\n?/g, '\n');
  if (!text.trim()) throw new ReviewerPreflightError('Nhập lý do quyết định không rỗng.');
  return {text, hash: keccak256(toBytes(text))};
}
export function validRationaleHash(hash: string) {return isHex(hash, {strict: true}) && hash.length === 66 && hash !== zeroHash;}
export function reviewStatus(s: ProjectReviewSnapshot) {
  return ['Chưa nhận đánh giá', s.timestamp > s.review.snapshot.deadline ? 'Quá hạn — chưa xử lý timeout' : s.review.snapshot.deadline - s.timestamp <= 3600n ? 'Đang chờ reviewer quyết định · Sắp đến hạn' : 'Đang chờ reviewer quyết định', 'Đã chấp nhận milestone', 'Đã từ chối milestone', 'Đã xử lý timeout'][s.review.state] ?? 'Trạng thái chưa được hỗ trợ';
}

// Mirrors both _matches and the reachable old-attempt reconciliation branch.
export function timeoutReasons(s: ProjectReviewSnapshot) {
  const reasons: string[] = [], r = s.review, a = r.snapshot, m = s.milestone;
  if (!s.supported || !s.project.exists || r.state !== 1 || s.project.openReview !== s.reviewId || s.project.reserved !== s.reward)
    reasons.push('Đánh giá không ở trạng thái cho phép xử lý timeout. Đọc lại chain.');
  if (s.timestamp <= a.deadline) reasons.push('Chưa qua hạn đánh giá; chỉ xử lý timeout khi chain timestamp > deadline.');
  const reconciled = a.projectId === s.projectId && a.milestoneId === s.currentMilestone && m.criteriaHash === a.criteriaHash
    && ((a.attempt === 1 && m.rejectionCount === 1 && s.projectState === 1 && [2, 4].includes(m.state))
      || (m.rejectionCount >= a.attempt && m.rejectionCount <= 2 && m.state === 6 && s.projectState === 2));
  if (!matchesReview(s) && !reconciled) reasons.push('Trạng thái escrow không tương thích với timeout của lần đánh giá này.');
  if (s.lock[2] !== 1 || !sameAddress(s.lock[0], r.assignedReviewer) || !sameAddress(s.lock[1], s.creator))
    reasons.push('Chưa xác minh được khóa bảo đảm của đánh giá.');
  return reasons;
}
export function retryStatus(s: ProjectReviewSnapshot) {
  if (s.milestone.rejectionCount >= 2 || s.milestone.rejectionCount === 1 && s.projectState === 2
    || s.review.snapshot.milestoneId === s.currentMilestone && s.review.snapshot.attempt === 2 && s.review.state >= 2) return 'Đã hết lượt review lại';
  if (s.milestone.rejectionCount === 1 && s.milestone.state === 4) return s.timestamp > (s.milestone.retryDeadline ?? 0n)
    ? 'Đã qua hạn gửi lại evidence — không thể bắt đầu lần thử 2' : 'Attempt 2 — Chưa bắt đầu · Đang chờ evidence mới';
  if (s.milestone.rejectionCount === 1 && s.milestone.state === 2 && s.currentReviewState === 0)
    return s.project.openReview !== zeroHash ? 'Lần thử 2 đã có evidence mới — cần xử lý collateral lần cũ trước khi mời reviewer' : s.project.openProposal !== zeroHash ? 'Lần thử 2 — Đang chờ reviewer nhận lời mời' : 'Có thể mời reviewer cho lần thử 2';
  return '';
}

export function cleanupReasons(s: ProjectReviewSnapshot, account: Address | undefined, kind: 'cancelProposal' | 'expireProposal') {
  const reasons: string[] = [];
  if (!s.supported || !s.project.exists || !s.proposal.open || s.project.openProposal !== s.proposal.id)
    reasons.push('Lời mời đã thay đổi hoặc đã đóng.');
  if (kind === 'cancelProposal' && !sameAddress(account, s.creator)) reasons.push('Chỉ Creator có thể hủy lời mời reviewer.');
  if (kind === 'expireProposal' && matchesProposal(s) && s.timestamp <= s.proposal.acceptBy)
    reasons.push('Chưa qua hạn chấp nhận; tại đúng hạn lời mời vẫn còn hiệu lực.');
  return reasons;
}
export function enrollmentReasons(s: ProjectReviewSnapshot, account?: Address, approval = false) {
  const reasons: string[] = [];
  if (!sameAddress(account, s.creator)) reasons.push('Chỉ Creator có thể đăng ký hệ thống reviewer.');
  if (!s.supported) reasons.push('Reviewer của escrow không phải Coordinator đã xác minh.');
  if (s.project.exists) reasons.push('Dự án đã đăng ký hệ thống reviewer.');
  if (s.projectState !== 0 || s.currentMilestone !== 0n || s.milestone.state !== 0 || s.milestone.rejectionCount !== 0)
    reasons.push('Chỉ đăng ký trong Funding, trước khi bắt đầu milestone đầu tiên.');
  if (s.reviewPeriod !== 172800n || s.retryPeriod !== 172800n || !s.reviewerBudgetFunded)
    reasons.push('Review và retry phải bằng 48 giờ; cần ít nhất một milestone.');
  if (!s.account || s.account.balance < (s.reviewerBudgetFunded ?? 0n)) reasons.push('Số dư mUSDC không đủ ngân sách reviewer.');
  if (!approval && (s.coordinatorAllowance ?? 0n) < (s.reviewerBudgetFunded ?? 0n)) reasons.push('Cần approve mUSDC cho Coordinator trước khi đăng ký.');
  return reasons;
}
