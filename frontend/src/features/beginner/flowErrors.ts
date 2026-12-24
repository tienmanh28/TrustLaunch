import {reviewerError, type ReviewerAction} from '../../blockchain/reviewerModel';
import {isUserRejected, readableError, TransactionFlowError, WrongNetworkError} from '../../blockchain/transactions';
import type {FlowError, FlowTx} from './types';

const GENERIC = /^Chưa thể hoàn tất thao tác/;
/** Contract reasons that a newcomer meets often, in everyday words. Everything else keeps the site's own text. */
const EVERYDAY: [RegExp, string][] = [
  [/FaucetCooldown|faucet/i, 'Mỗi ví chỉ nhận token thử được một lần trong 24 giờ. Bạn quay lại sau nhé.'],
];
export function phaseOf(cause: unknown): FlowTx['phase'] {
  return cause instanceof TransactionFlowError ? cause.phase : cause instanceof WrongNetworkError ? 'wrong_network' : isUserRejected(cause) ? 'user_rejected' : 'preparation_failed';
}
/** Says what happened, whether the money moved, and what to press next. */
export function explain(cause: unknown, action?: ReviewerAction): FlowError {
  const phase = phaseOf(cause), specific = action && reviewerError(cause, action);
  const raw = specific && !GENERIC.test(specific) ? specific : readableError(cause);
  const reason = EVERYDAY.find(([pattern]) => pattern.test(raw))?.[1] ?? raw.replace(/^.*chưa yêu cầu ví gửi giao dịch\.\s*/, '');
  if (phase === 'user_rejected') return {phase, title: 'Bạn đã từ chối', text: 'Bạn đã từ chối. Chưa có gì được gửi đi, tiền vẫn nguyên trong ví. Bấm lại khi bạn sẵn sàng.'};
  if (phase === 'reverted') return {phase, title: 'Giao dịch không thành công', text: `Blockchain đã từ chối thao tác này. mUSDC của bạn không bị chuyển, chỉ mất một ít phí mạng. ${/revert/.test(reason) ? '' : reason} Trang đã đọc lại số liệu, bạn xem rồi thử lại.`};
  if (phase === 'not_executed') return {phase, title: 'Ví đã gửi nhưng thao tác chưa được làm', text: 'Hợp đồng không ghi nhận gì, mUSDC của bạn không bị chuyển, chỉ mất một ít phí mạng. Bạn xem lại số liệu rồi thử lại.'};
  if (phase === 'confirmation_unknown') return {phase, title: 'Chưa đọc được kết quả', text: 'Giao dịch đã được gửi nhưng trang chưa đọc được kết quả. Đừng gửi lại. Đợi một chút rồi bấm Kiểm tra lại.'};
  if (phase === 'submission_unknown') return {phase, title: 'Chưa rõ ví đã gửi hay chưa', text: 'Đừng gửi lại vội. Bạn mở ví, xem mục Hoạt động và đóng cửa sổ ký còn mở. Sau đó bấm nút bên dưới, trang kiểm tra trên blockchain rồi mới cho thử lại.'};
  if (phase === 'wrong_network') return {phase, title: 'Ví đang ở mạng khác', text: 'Chưa có gì được gửi đi. Bạn chuyển ví về đúng mạng rồi bấm lại.'};
  return {phase, title: 'Chưa gửi được', text: `Chưa có gì được gửi đi, tiền vẫn nguyên trong ví. Lý do: ${reason}`};
}
