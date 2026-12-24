import {decodeErrorResult, type Hex} from 'viem';
import {milestoneEscrowAbi} from './abi';
import {projectRegistryAbi} from './registry';
import {scheduleIssueMessage, type ScheduleIssue} from './v2Rules';

// Vietnamese messages for custom errors of MilestoneEscrow and ProjectRegistry. An error that is not
// listed keeps the library's own text, so nothing is hidden behind a guess.

export interface ContractErrorInfo {name: string; args: readonly unknown[]}

const PROJECT_STATES = ['đang góp vốn', 'đang thực hiện', 'cho phép hoàn tiền', 'đã hoàn thành'];
const MILESTONE_STATES = ['chưa bắt đầu', 'đang thực hiện', 'đã nộp bằng chứng', 'đã được duyệt', 'bị từ chối', 'đã giải ngân', 'thất bại'];
const stateName = (names: string[], value: unknown) => names[Number(value)] ?? `trạng thái ${String(value)}`;

const FIXED: Record<string, string> = {
  ZeroAddress: 'Có địa chỉ bị bỏ trống (địa chỉ 0).',
  InvalidRoleConfiguration: 'Creator và reviewer phải là hai địa chỉ khác nhau.',
  InvalidCoordinatorBinding: 'Reviewer là một Coordinator nhưng không gắn đúng với Registry này. Hãy dùng Coordinator của TrustLaunch.',
  EnrollmentRequired: 'Dự án chưa đăng ký với Coordinator nên chưa thể góp vốn hoặc kích hoạt. Creator cần đăng ký trước.',
  UnsupportedCoordinatorTerms: 'Dự án dùng Coordinator phải để thời gian đánh giá và thời gian nộp lại đúng 48 giờ.',
  ActivationWindowClosed: 'Đã quá hạn kích hoạt. Dự án không kích hoạt được nữa; hãy mở hoàn tiền.',
  ActivationWindowOpen: 'Chưa thể mở hoàn tiền: dự án đã góp đủ vốn và vẫn còn trong hạn kích hoạt.',
  InvalidFundingConfiguration: 'Mục tiêu vốn hoặc thời hạn không hợp lệ, hoặc tổng tiền các cột mốc không bằng mục tiêu vốn.',
  FundingClosed: 'Đã hết hạn góp vốn.',
  FundingGoalNotReached: 'Dự án chưa góp đủ vốn.',
  FundingGoalExceeded: 'Số tiền vượt phần vốn còn thiếu. Hãy đọc lại dữ liệu và nhập số nhỏ hơn.',
  ZeroAmountReceived: 'Số tiền phải lớn hơn 0.',
  Unauthorized: 'Ví này không có quyền thực hiện thao tác.',
  DeadlineNotReached: 'Chưa tới hạn nên chưa thể thực hiện thao tác này.',
  DeadlinePassed: 'Đã quá hạn thực hiện thao tác này.',
  InvalidEvidence: 'Bằng chứng không hợp lệ: thiếu mã hash hoặc đường dẫn.',
  RetryUnavailable: 'Cột mốc này không còn lượt nộp lại.',
  NothingToWithdraw: 'Hiện không có tiền để rút.',
  NothingToRefund: 'Ví này không có khoản góp nào để hoàn lại.',
  RefundAlreadyClaimed: 'Ví này đã nhận hoàn tiền rồi.',
  ReentrantCall: 'Hợp đồng đã chặn một lời gọi lặp.',
  TokenCallFailed: 'Không chuyển được mUSDC. Kiểm tra số dư và hạn mức đã cấp.',
  TokenBalanceQueryFailed: 'Không đọc được số dư mUSDC từ token.',
  InvalidSlug: 'Tên định danh của dự án không hợp lệ.',
  InvalidMetadata: 'Thông tin mô tả của dự án không hợp lệ.',
  DuplicateProject: 'Bạn đã tạo một dự án với tên định danh này. Hãy chọn tên khác.',
  InvalidProjectIndex: 'Không có dự án ở vị trí này trong Registry.',
  InvalidFundingToken: 'Token góp vốn không hợp lệ.',
  UnknownProject: 'Không tìm thấy dự án trong Registry.',
};

/** Finds a decoded or raw custom error anywhere in a (viem) error cause chain. */
export function findContractError(error: unknown): ContractErrorInfo | undefined {
  let current: unknown = error;
  for (let depth = 0; depth < 12 && current && typeof current === 'object'; depth++) {
    const item = current as {data?: unknown; raw?: unknown; cause?: unknown};
    const decoded = item.data && typeof item.data === 'object' ? item.data as {errorName?: unknown; args?: unknown} : undefined;
    if (typeof decoded?.errorName === 'string') return {name: decoded.errorName, args: Array.isArray(decoded.args) ? decoded.args : []};
    for (const hex of [item.raw, item.data]) {
      if (typeof hex !== 'string' || !/^0x[0-9a-fA-F]{8}/.test(hex)) continue;
      for (const abi of [milestoneEscrowAbi, projectRegistryAbi]) {
        try {
          const result = decodeErrorResult({abi, data: hex as Hex});
          return {name: result.errorName, args: (result.args ?? []) as readonly unknown[]};
        } catch { /* Not an error of this contract. */ }
      }
    }
    current = item.cause;
  }
  return undefined;
}

/** The constructor's schedule errors carry the same values the form computes, so both share one message. */
export function scheduleIssueFromError(error: unknown): ScheduleIssue | undefined {
  const found = findContractError(error);
  if (!found || !found.args.every(value => typeof value === 'bigint')) return undefined;
  const [a, b, c] = found.args as bigint[];
  switch (found.name) {
    case 'DeadlineSpacingTooShort': return c === undefined ? undefined : {kind: 'deadline-spacing', index: Number(a), required: b, actual: c};
    case 'FundingDurationTooLong': return b === undefined ? undefined : {kind: 'funding-too-long', latest: a, actual: b};
    case 'ProjectDurationTooLong': return b === undefined ? undefined : {kind: 'project-too-long', latest: a, actual: b};
    case 'ReviewPeriodTooLong': return b === undefined ? undefined : {kind: 'review-period-too-long', maximum: a, actual: b};
    case 'RetryPeriodTooLong': return b === undefined ? undefined : {kind: 'retry-period-too-long', maximum: a, actual: b};
    default: return undefined;
  }
}

/** `contribute` and `activateProject` ask the reviewer contract about enrollment; a contract that cannot answer reverts without data. */
function isEmptyEnrollmentRevert(error: unknown): boolean {
  let current: unknown = error, guarded = false, empty = false;
  for (let depth = 0; depth < 12 && current && typeof current === 'object'; depth++) {
    const item = current as {name?: unknown; functionName?: unknown; data?: unknown; raw?: unknown; signature?: unknown; reason?: unknown; cause?: unknown};
    if (item.functionName === 'contribute' || item.functionName === 'activateProject') guarded = true;
    if (item.name === 'ContractFunctionRevertedError')
      empty = !item.data && !item.signature && (!item.raw || item.raw === '0x') && (!item.reason || item.reason === 'execution reverted');
    current = item.cause;
  }
  return guarded && empty;
}

/** Plain Vietnamese reason, or undefined when the error is not one of ours. */
export function contractErrorMessage(error: unknown): string | undefined {
  const schedule = scheduleIssueFromError(error);
  if (schedule) return scheduleIssueMessage(schedule);
  const found = findContractError(error);
  if (!found) return isEmptyEnrollmentRevert(error)
    ? 'Giao dịch bị từ chối mà không có lý do: dự án chưa đăng ký hoặc reviewer là một Coordinator lạ. Đừng góp vốn vào dự án này.'
    : undefined;
  const [first, second] = found.args;
  switch (found.name) {
    case 'InvalidMilestoneConfiguration': return `Cột mốc ${Number(first) + 1} chưa hợp lệ: kiểm tra số tiền, tiêu chí và hạn nộp.`;
    case 'InvalidMilestoneId': return `Không có cột mốc ${Number(first) + 1} hoặc đây chưa phải cột mốc hiện tại.`;
    case 'InvalidProjectState': return `Dự án ${stateName(PROJECT_STATES, second)}, trong khi thao tác này cần dự án ${stateName(PROJECT_STATES, first)}. Hãy đọc lại dữ liệu.`;
    case 'InvalidMilestoneState': return `Cột mốc ${Number(first) + 1} ${stateName(MILESTONE_STATES, second)} nên không thực hiện được thao tác này. Hãy đọc lại dữ liệu.`;
    default: return Object.hasOwn(FIXED, found.name) ? FIXED[found.name] : undefined;
  }
}
