import type {ProjectReviewSnapshot} from '../../blockchain/reviewModel';
import {decisionReasons} from '../../blockchain/reviewModel';
import {formatTokenAmount} from '../../blockchain/tokenAmount';
import type {OnchainSnapshot} from '../../blockchain/types';
import {activationOverdue, fundingActionAvailability, milestoneActionAvailability} from '../../blockchain/actionAvailability';
export const amountLabel = (amount: bigint) => `${formatTokenAmount(amount)} mUSDC`;
export type GuidedRole = 'Creator' | 'Reviewer' | 'Contributor' | 'Viewer';
export function projectRole(s: OnchainSnapshot, wallet?: string, review?: ProjectReviewSnapshot): GuidedRole {
  if (!wallet) return 'Viewer';
  if (wallet.toLowerCase() === s.creator.toLowerCase()) return 'Creator';
  if (wallet.toLowerCase() === s.reviewer.toLowerCase() || wallet.toLowerCase() === review?.review.assignedReviewer.toLowerCase() || wallet.toLowerCase() === review?.proposal.proposedReviewer.toLowerCase()) return 'Reviewer';
  return s.account?.toLowerCase() === wallet.toLowerCase() && s.accountContribution > 0n ? 'Contributor' : 'Viewer';
}
export function getProjectNextAction(s: OnchainSnapshot, wallet?: string, correctNetwork = true, review?: ProjectReviewSnapshot) {
  const role = projectRole(s, wallet, review), f = fundingActionAvailability(s), m = milestoneActionAvailability(s, role === 'Creator', role === 'Reviewer');
  const action = (type: string, title: string, description: string) => ({type, title, description, role});
  if (!wallet) return action('connect', 'Kết nối ví', 'Kết nối để xem việc cần làm và khoản tiền thuộc về bạn.');
  if (!correctNetwork) return action('network', 'Chuyển mạng ví', 'Chọn mạng của dự án trước khi tiếp tục.');
  if (review && role === 'Reviewer' && decisionReasons(review, wallet as `0x${string}`).length === 0) return action('assignedReview', 'Đánh giá bằng chứng', 'Đọc tiêu chí, xác nhận đã kiểm tra bằng chứng, nhập lý do và xem lại quyết định trước khi đến ví.');
  if (role === 'Reviewer' && review?.account?.account.toLowerCase() === wallet.toLowerCase() && (review.account.rewardAvailable ?? 0n) > 0n) return action('reward', `Nhận ${amountLabel(review.account.rewardAvailable!)}`, 'Phần thưởng reviewer được ghi nhận riêng. Nhận thưởng tại dashboard reviewer; không rút tài sản bảo đảm ở bước này.');
  if (role === 'Creator' && s.creatorWithdrawable > 0n) return action('withdraw', `Rút ${amountLabel(s.creatorWithdrawable)}`, 'Khoản giải ngân đã được ghi nhận. Rút tiền để chuyển từ escrow về ví Creator. Phần thưởng reviewer là khoản riêng.');
  if (f.canClaimRefund) return action('claimRefund', 'Nhận hoàn tiền', 'Dự án đã mở hoàn tiền. Hợp đồng tính khoản hoàn theo đóng góp và quỹ còn lại.');
  if (m.canFinalize) return action('finalize', 'Hoàn tất milestone', 'Ghi nhận milestone đã duyệt và tạo khoản Creator có thể rút. Tiền chưa chuyển về ví ở bước này.');
  if (m.canSubmitEvidence) return action('evidence', 'Nộp bằng chứng', 'Nạp file gốc và đường dẫn công bố để reviewer kiểm tra theo tiêu chí milestone.');
  if (m.canReview) return action('review', 'Đánh giá bằng chứng', 'Đọc bằng chứng và tiêu chí trước khi chọn duyệt hoặc từ chối.');
  if (m.canProcessTimeout) return action('processTimeout', 'Xử lý quá hạn', 'Áp dụng quy tắc quá hạn hiện có của milestone. Kiểm tra hạn và kết quả trong phần xem trước.');
  if (f.canActivate && role !== 'Creator') return action('wait', 'Chờ Creator bắt đầu dự án', 'Đã đạt mục tiêu huy động. Trang này chỉ cho ví Creator kích hoạt dự án.'); // same rule as guardActivation
  if (f.canActivate) return action('activate', 'Bắt đầu dự án', 'Đã đạt mục tiêu huy động. Cần hoàn tất thiết lập reviewer trước khi kích hoạt nếu hợp đồng yêu cầu.');
  if (f.canTriggerRefund && activationOverdue(s) && s.totalContributed >= s.fundingGoal) return action('triggerFundingRefund', 'Mở hoàn tiền', 'Dự án đã góp đủ vốn nhưng quá hạn kích hoạt nên không thể bắt đầu. Sau khi mở hoàn tiền, mỗi contributor tự nhận lại tiền bằng thao tác riêng.');
  if (f.canTriggerRefund) return action('triggerFundingRefund', 'Mở hoàn tiền', 'Đã hết hạn huy động và chưa đạt mục tiêu. Mỗi contributor nhận hoàn tiền bằng thao tác riêng.');
  if (f.canFund && role !== 'Creator') return action('fund', 'Đóng góp cho dự án', 'Tiền được chuyển vào escrow. Nếu cần, cấp quyền token trước rồi xác nhận đóng góp riêng.');
  return action('wait', s.projectState === 3 ? 'Các milestone đã hoàn tất' : 'Chưa cần thao tác', s.projectState === 0 ? 'Theo dõi tiến độ huy động. Contributor có thể đóng góp khi còn trong hạn.' : 'Theo dõi trạng thái dự án. Không có thao tác milestone cần thực hiện cho ví này.');
}
export function projectJourney(s: OnchainSnapshot) {
  const milestone = s.milestones[Number(s.currentMilestoneId)] ?? s.milestones.at(-1);
  const state = milestone?.state ?? 0;
  const released = state === 5;
  const completed = [s.projectState !== 0, [2,3,4,5].includes(state), [3,5].includes(state), released, released && s.creatorWithdrawable === 0n];
  const labels = ['Huy động', 'Bằng chứng', 'Đánh giá', 'Hoàn tất', 'Rút tiền'];
  const explanations = ['Contributor gửi tiền vào escrow.', 'Creator công bố bằng chứng theo tiêu chí.', 'Reviewer kiểm tra bằng chứng theo tiêu chí; khác địa chỉ không chứng minh độc lập danh tính.', 'Milestone đã duyệt tạo khoản giải ngân.', 'Creator rút khoản đã giải ngân về ví.'];
  const current = completed.findIndex(value => !value);
  return labels.map((label, index) => ({label, explanation: explanations[index], status: s.projectState === 2 || state === 6 || state === 4 && index === 1 ? 'attention' : completed[index] ? 'completed' : index === current ? 'current' : 'upcoming'}));
}
