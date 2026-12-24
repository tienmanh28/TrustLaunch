import {formatTokenAmount, parseTokenAmount} from './tokenAmount';
import {formatChainTime} from '../utils/chainTime';
import {type Address, type Hash} from 'viem';
import type {FinancialAction} from './financialClaims';
import type {ReviewAction} from './reviewModel';
import {TransactionFlowError, WrongNetworkError, isUserRejected} from './transactions';

export interface ReviewerSnapshot {
  account: Address; blockNumber: bigint; blockHash: Hash; timestamp: bigint;
  rewardAvailable?: bigint; compensationAvailable?: bigint;
  principal: bigint; locked: bigint; pending: bigint; readyAt: bigint;
  active: bigint; available: bigint; capacity: bigint; eligible: boolean;
  balance: bigint; allowance: bigint; minimum: bigint; bond: bigint; max: bigint; delay: bigint;
}
export type ReviewerAction = {kind: 'approve' | 'stake' | 'requestWithdraw'; amount: bigint}
  | {kind: 'cancelWithdraw' | 'withdraw'} | ReviewAction | FinancialAction;
export const musdc = (amount: bigint) => `${formatTokenAmount(amount)} mUSDC`;
export function parseStakeAmount(input: string): bigint {
  if (!/^\d+(\.\d{1,6})?$/.test(input.trim())) throw new Error('Nhập số mUSDC hợp lệ, tối đa 6 chữ số thập phân.');
  const amount = parseTokenAmount(input);
  if (amount <= 0n) throw new Error('Nhập số mUSDC lớn hơn 0.');
  if (amount > 2n ** 256n - 1n) throw new Error('Số mUSDC vượt phạm vi hệ thống hỗ trợ.');
  return amount;
}
export function checkReviewerSnapshot(s: ReviewerSnapshot) {
  if (s.bond <= 0n || s.active > s.max || s.locked + s.pending > s.principal) throw new Error('Stake snapshot không nhất quán.');
  const slots = s.max - s.active;
  const collateral = s.available / s.bond;
  const capacity = s.principal < s.minimum ? 0n : slots < collateral ? slots : collateral;
  if (s.available !== s.principal - s.locked - s.pending || s.capacity !== capacity || s.eligible !== (capacity > 0n)
    || s.locked !== s.active * s.bond || (s.pending === 0n) !== (s.readyAt === 0n)) throw new Error('Stake snapshot không nhất quán.');
}
export function capacityReasons(s: ReviewerSnapshot): string[] {
  const reasons: string[] = [];
  if (s.active >= s.max) reasons.push(`Đã đạt tối đa ${s.max} đánh giá đang hoạt động.`);
  if (s.principal < s.minimum) reasons.push(`Tổng stake chưa đạt ${musdc(s.minimum)}.`);
  if (s.available < s.bond) reasons.push(`Không đủ stake khả dụng để bảo đảm thêm ${musdc(s.bond)}.`);
  if (s.pending > 0n) reasons.push(`Yêu cầu rút đang giữ ${musdc(s.pending)}, làm giảm stake khả dụng.`);
  return reasons;
}
export function validateReviewerAction(s: ReviewerSnapshot, action: ReviewerAction) {
  if ('amount' in action && action.amount <= 0n) throw new Error('Nhập số mUSDC lớn hơn 0.');
  if ((action.kind === 'approve' || action.kind === 'stake') && action.amount > s.balance) throw new Error('Số dư mUSDC không đủ');
  if (action.kind === 'stake' && action.amount > s.allowance) throw new Error('Quyền dùng mUSDC chưa đủ cho đúng hợp đồng nhận.');
  if (action.kind === 'requestWithdraw') {
    if (s.pending > 0n) throw new Error('Đã có yêu cầu rút. Hủy hoặc hoàn tất yêu cầu đó trước.');
    if (action.amount > s.available) throw new Error(`Stake khả dụng không đủ: cần ${musdc(action.amount)}, hiện có ${musdc(s.available)}.`);
  }
  if (action.kind === 'cancelWithdraw' || action.kind === 'withdraw') {
    if (s.pending === 0n) throw new Error('Không còn yêu cầu rút đang chờ. Đọc lại trạng thái.');
    if (action.kind === 'withdraw' && s.timestamp < s.readyAt) throw new Error(`Chưa đến hạn rút; có thể rút từ ${reviewerTime(s.readyAt, 'up')}.`);
  }
}
export function reviewerTime(timestamp: bigint, round?: 'up') {
  return `${formatChainTime(timestamp, round)} (UTC+07:00)`;
}
const errorCopy: Record<string, string> = {
  AlreadyRegistered: 'Dự án đã đăng ký hệ thống reviewer.',
  EnrollmentTooLate: 'Đã quá thời điểm đăng ký: dự án phải đang gọi vốn và milestone đầu tiên chưa bắt đầu.',
  UnsupportedProjectTerms: 'Thời gian đánh giá và nộp lại phải bằng 48 giờ; cần ít nhất một milestone.',
  DeadlineNotReached: 'Chưa đến thời điểm cho phép xử lý. Đọc lại chain.',
  RetryUnavailable: 'Không còn lượt hoặc đã qua hạn gửi lại bằng chứng.',
  Unauthorized: 'Ví này không có quyền thực hiện thao tác. Kiểm tra ví đang kết nối.',
  NotAssignedReviewer: 'Chỉ reviewer được phân công hiện tại có thể quyết định milestone.',
  ReviewExpired: 'Đã qua hạn đánh giá; quyết định không còn hợp lệ. Chờ xử lý quá hạn.',
  DuplicateDecision: 'Đánh giá đã có quyết định; không thể thực hiện lại.',
  InvalidRationaleHash: 'Hash lý do quyết định phải khác 0.',
  EscrowStateMismatch: 'Không xác minh được kết quả chuyển quyết định sang escrow. Giao dịch hoàn tác; đọc lại chain.',
  DeadlinePassed: 'Đã qua hạn đánh giá; quyết định không còn hợp lệ.',
  NotProposedReviewer: 'Lời mời này dành cho ví reviewer khác.',
  AssignmentExpired: 'Lời mời đã hết hạn.',
  StaleProposal: 'Lời mời đã thay đổi hoặc đã đóng. Mở lời mời hiện tại.',
  StaleSnapshot: 'Milestone hoặc lần đánh giá đã thay đổi. Không thể dùng bản ghi cũ.',
  InsufficientReviewTime: 'Không còn đủ 24 giờ để nhận đánh giá trước hạn. Không thể mời hoặc nhận lời mời này.',
  InsufficientRewardBalance: 'Ngân sách phí reviewer không đủ cho thao tác này. Đọc lại ngân sách dự án.',
  OutstandingReview: 'Còn lời mời hoặc đánh giá chưa xử lý. Hoàn tất bước đó trước.',
  InvalidState: 'Đánh giá không ở trạng thái cho phép thao tác này. Đọc lại chain.',
  ProjectNotTerminal: 'Dự án chưa kết thúc; chưa thể chốt ngân sách reviewer.',
  AlreadyClosed: 'Ngân sách reviewer đã được chốt. Đọc lại khoản hoàn.',
  InvalidProject: 'Không tìm thấy dự án hợp lệ. Kiểm tra mã dự án.',
  UnknownProject: 'Không tìm thấy dự án hợp lệ. Kiểm tra mã dự án.',
  InvalidEscrow: 'Không xác minh được hợp đồng giữ vốn của dự án. Đã khóa thao tác.',
  InvalidProjectState: 'Trạng thái dự án hoặc milestone đã thay đổi.',
  InvalidMilestoneState: 'Trạng thái dự án hoặc milestone đã thay đổi.',
  InvalidMilestoneId: 'Milestone không hợp lệ.',
  InvalidBinding: 'Cấu hình hợp đồng hoặc token không phù hợp. Chưa thể giao dịch.',
  UnsupportedToken: 'Cấu hình hợp đồng hoặc token không phù hợp. Chưa thể giao dịch.',
  UnsupportedTokenBehavior: 'Token không chuyển đúng số lượng yêu cầu; giao dịch đã bị hoàn tác.',
  InvalidReviewer: 'Địa chỉ reviewer không được phép: không dùng ví người tạo hoặc địa chỉ hợp đồng hệ thống.',
  ZeroAmount: 'Nhập số mUSDC lớn hơn 0.',
  WithdrawalPending: 'Đã có yêu cầu rút. Hủy hoặc hoàn tất yêu cầu đó trước.',
  NoWithdrawalRequest: 'Không còn yêu cầu rút đang chờ. Đọc lại trạng thái.',
  IneligibleReviewer: 'Tổng stake chưa đạt mức tối thiểu 100 mUSDC để nhận đánh giá mới.',
  CapacityExceeded: 'Đã đạt tối đa 4 đánh giá đang hoạt động.',
  DuplicateLock: 'Bản ghi bảo đảm không phù hợp với thao tác này. Đọc lại đánh giá; nếu vẫn lỗi, xem thông tin kỹ thuật.',
  InvalidLockState: 'Bản ghi bảo đảm không phù hợp với thao tác này. Đọc lại đánh giá; nếu vẫn lỗi, xem thông tin kỹ thuật.',
  AlreadySettled: 'Đánh giá này đã được xử lý / đã có quyết định; không thể thực hiện lại.',
  NothingToClaim: 'Chưa có khoản nào để nhận. Đọc lại từ chain.',
  TimestampOverflow: 'Thời gian chain không nằm trong phạm vi hệ thống hỗ trợ. Chưa thể thực hiện.',
  ReentrantCall: 'Hợp đồng đã chặn thao tác lồng nhau; giao dịch bị hoàn tác.',
  TokenCallFailed: 'Không thực hiện được chuyển token / đọc số dư token.',
  TokenBalanceQueryFailed: 'Không thực hiện được chuyển token / đọc số dư token.',
  ZeroAddress: 'Địa chỉ nhận không hợp lệ',
  InsufficientBalance: 'Số dư mUSDC không đủ',
  InsufficientAllowance: 'Quyền dùng mUSDC chưa đủ cho đúng hợp đồng nhận.',
};
/** What each transaction is called on screen; the claim actions have their own labels in financialClaims. */
export const ACTION_LABELS: Record<ReviewerAction['kind'], string> = {
  approve: 'Cấp quyền mUSDC', stake: 'Stake mUSDC', requestWithdraw: 'Yêu cầu rút', cancelWithdraw: 'Hủy yêu cầu rút', withdraw: 'Rút về ví',
  approveReviewBudget: 'Cấp quyền ngân sách reviewer', registerProject: 'Đăng ký hệ thống reviewer', proposeReview: 'Mời reviewer',
  acceptReview: 'Nhận đánh giá', cancelProposal: 'Hủy lời mời', expireProposal: 'Dọn lời mời hết hạn', recordDecision: 'Ghi quyết định',
  settleTimeout: 'Xử lý quá hạn', closeProjectBudget: 'Chốt ngân sách reviewer', claimProjectRefund: 'Nhận lại ngân sách reviewer',
  claimRewards: 'Nhận phần thưởng reviewer', claimSlashCredit: 'Nhận bồi thường quá hạn',
};
export class ReviewerPreflightError extends Error {}
export function reviewerError(error: unknown, action?: ReviewerAction): string {
  if (error instanceof ReviewerPreflightError) return error.message;
  if (error instanceof WrongNetworkError) return 'Ví đang ở mạng khác; chuyển sang Sepolia';
  if (isUserRejected(error)) return 'Bạn đã từ chối yêu cầu trong ví';
  if (error instanceof TransactionFlowError && ['submission_unknown', 'simulation_failed', 'preparation_failed', 'not_executed'].includes(error.phase)) return error.message;
  if (error instanceof TransactionFlowError && error.phase === 'confirmation_unknown') return 'Chưa xác định được trạng thái xác nhận; kiểm tra hash trước khi gửi lại';
  const seen = new Set<unknown>();
  let current = error;
  while (current && typeof current === 'object' && !seen.has(current)) {
    seen.add(current);
    const value = current as {data?: {errorName?: string; args?: readonly unknown[]}; cause?: unknown};
    const name = value.data?.errorName;
    const args = value.data?.args;
    if (name === 'InsufficientAvailableStake' && args) return `Stake khả dụng không đủ: cần ${musdc(args[0] as bigint)}, hiện có ${musdc(args[1] as bigint)}.`;
    if (name === 'WithdrawalNotReady' && args) return `Chưa đến hạn rút; có thể rút từ ${reviewerTime(args[0] as bigint, 'up')}.`;
    if (name === 'NothingToClaim' && action) return action.kind === 'claimRewards' ? 'Chưa có reviewer reward để nhận.' : action.kind === 'claimProjectRefund' ? 'Chưa có ngân sách reviewer hoàn lại để nhận.' : action.kind === 'claimSlashCredit' ? 'Chưa có khoản bù inactivity để nhận.' : errorCopy.NothingToClaim;
    if (name && errorCopy[name]) return errorCopy[name];
    current = value.cause;
  }
  // Only our plain client validation errors are suitable as primary copy; viem details remain diagnostic.
  if (error instanceof Error && error.constructor === Error && /^(Nhập|Số |Stake |Đã có|Không còn|Chưa đến|Quyền |Ví |Cấu hình|Lời mời|Địa chỉ|Trạng thái|Còn lời|Không còn đủ|Ngân sách|Chưa đọc|Chưa hoàn|Lần đánh giá|Đánh giá|Milestone)/.test(error.message)) return error.message;
  return 'Chưa thể hoàn tất thao tác. Đọc lại từ chain và xem thông tin kỹ thuật.';
}
