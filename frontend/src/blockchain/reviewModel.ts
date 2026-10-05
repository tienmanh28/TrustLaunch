import {isAddress, zeroAddress, zeroHash, type Address, type Hash} from 'viem';
import type {ReviewerConfig} from './config';
import {capacityReasons, checkReviewerSnapshot, type ReviewerSnapshot} from './reviewerModel';

export interface AttemptSnapshot {projectId: Hash; milestoneId: bigint; attempt: number; evidenceHash: Hash; criteriaHash: Hash; deadline: bigint}
export interface ReviewProposal {exists: boolean; open: boolean; id: Hash; reviewId: Hash; proposedReviewer: Address; nonce: bigint; acceptBy: bigint; snapshot: AttemptSnapshot}
export interface CoordinatorProject {exists: boolean; closed: boolean; creator: Address; escrow: Address; available: bigint; reserved: bigint; refundable: bigint; openProposal: Hash; openReview: Hash}
export interface ReviewRecord {state: number; assignedReviewer: Address; snapshot: AttemptSnapshot}
export interface ReviewMilestone {state: number; rejectionCount: number; evidenceHash: Hash; criteriaHash: Hash; reviewDeadline: bigint; evidenceURI: string}
export interface ProjectReviewSnapshot {
  projectId: Hash; creator: Address; escrow: Address; blockNumber: bigint; blockHash: Hash; timestamp: bigint;
  currentReviewState: number; supported: boolean; project: CoordinatorProject; proposal: ReviewProposal; review: ReviewRecord; reviewId: Hash;
  lock: readonly [Address, Address, number, boolean]; currentMilestone: bigint; projectState: number;
  milestone: ReviewMilestone; acceptanceTimeout: bigint; minimumReviewTime: bigint; reward: bigint;
  account?: ReviewerSnapshot;
}
export type ReviewAction = {kind: 'proposeReview'; projectId: Hash; milestoneId: bigint; reviewer: Address}
  | {kind: 'acceptReview'; projectId: Hash; proposalId: Hash};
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
export function invitationStatus(s: ProjectReviewSnapshot): 'pending' | 'expired' | 'accepted' | 'stale' | 'none' {
  if (!s.proposal.exists) return 'none';
  if (s.review.state !== 0 && s.reviewId === s.proposal.reviewId) return s.review.state === 1 ? 'accepted' : 'stale';
  if (!s.proposal.open || s.project.openProposal !== s.proposal.id || !matchesProposal(s)) return 'stale';
  return s.timestamp > s.proposal.acceptBy ? 'expired' : 'pending';
}
export const invitationLabels = {pending: 'Đang chờ reviewer', expired: 'Đã hết hạn', accepted: 'Đã chấp nhận · đánh giá đang hoạt động', stale: 'Đã thay thế / không còn hiệu lực', none: 'Chưa có lời mời · đánh giá chưa bắt đầu'};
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
