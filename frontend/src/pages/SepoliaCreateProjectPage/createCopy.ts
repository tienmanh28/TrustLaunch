import type {TransactionPhase} from '../../blockchain/types';
import {messages} from '../../i18n';
import {createReason, type CreateReason} from './createErrors';

const t = () => messages('full').createCopy;
/** Copy only; all validation and transaction gates remain with the existing flow. */
export function humanCreateError(raw: string, cause?: unknown, fallback?: CreateReason): string {
  const reason = createReason(cause) ?? fallback;
  if (reason) return reason === 'raw' ? raw : t()[reason];
  // Plain text without a code, from here on.
  // Already plain Vietnamese with the accepted limits (v2 schedule rules, Coordinator binding, superseded release).
  if (/hạn nộp quá s(át|ớm)|Hạn góp vốn (quá xa|đã qua)|Thời gian (đánh giá|nộp lại) quá dài|Dự án kéo dài quá lâu|đã được thay thế|gắn đúng với Registry|đúng 48 giờ|Hạn huy động quá sát/.test(raw)) return raw;
  if (/^(Không đọc được dữ liệu từ máy chủ RPC|Máy chủ RPC )/.test(raw)) return raw;
  if (/6 chữ số/.test(raw)) return t().precision;
  if (/Tổng allocation/.test(raw)) return t().allocationTotal;
  if (/Milestone \d+ có allocation hoặc deadline/.test(raw)) return t().milestone;
  if (/Metadata thiếu/.test(raw)) return t().metadataMissing;
  if (/Slug phải/.test(raw)) return t().slug;
  if (/DuplicateProject|đã tồn tại|trùng/.test(raw)) return t().duplicate;
  if (/mUSDC/.test(raw) && /số|phạm vi/i.test(raw)) return raw; // Existing precise, human-readable amount guidance.
  if (/Mục tiêu funding/.test(raw)) return t().funding;
  if (/Reviewer phải khác/.test(raw)) return t().reviewerSame;
  if (/reviewer không hợp lệ/i.test(raw)) return t().reviewerInvalid;
  if (/Bản nháp thuộc ví khác/.test(raw)) return t().otherWalletDraft;
  if (/Ví đã đổi phiên|bản nháp đã thay đổi|Số tiền đã thay đổi/i.test(raw)) return t().changed;
  if (/hash|không khớp metadata|metadata.*không khớp|readback size/i.test(raw)) return t().storedMismatch;
  if (/Form đã đổi/.test(raw)) return t().formChanged;
  if (/chưa đọc lại|không tải được metadata/i.test(raw)) return t().storedUnread;
  if (/Metadata URI|IPFS URI/.test(raw)) return t().metadataLink;
  if (/reject|denied|từ chối|hủy yêu cầu/i.test(raw)) return t().rejected;
  if (/chain|mạng khác|network|Provider.*yêu cầu/i.test(raw)) return t().wrongNetwork;
  if (/không đủ|insufficient/i.test(raw)) return t().insufficient;
  if (/upload|pinning|Pinata|gateway/i.test(raw)) return t().storage;
  return t().unknown;
}
export function createTransactionMessage(phase: TransactionPhase, busy = false): string {
  const labels: Record<TransactionPhase, string> = {
    idle: busy ? t().checking : '',
    wallet_unavailable: t().walletUnavailable,
    wrong_network: t().switchNetwork,
    awaiting_signature: t().awaitingSignature,
    pending: t().pending,
    submission_unknown: t().submissionUnknown, simulation_failed: t().simulationFailed, preparation_failed: t().preparationFailed, confirmation_unknown: t().confirmationUnknown,
    confirmed: t().confirmed,
    not_executed: t().notExecuted,
    user_rejected: t().userRejected,
    reverted: t().reverted,
  };
  return labels[phase];
}
