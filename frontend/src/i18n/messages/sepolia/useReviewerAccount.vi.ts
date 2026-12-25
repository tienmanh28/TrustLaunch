import type {Value} from '../../text';

export default {
  chainUnread: 'Chưa đọc được chain; thử Đọc lại từ chain.',
  walletDisconnected: 'Ví đã ngắt kết nối, nên phần đang nhập của ví đó đã được xoá. Kết nối lại để tiếp tục.',
  wrongNetwork: 'Ví đang ở mạng khác, nên phần đang nhập đã được xoá. Chuyển ví về đúng mạng để tiếp tục.',
  userRejected: 'Bạn đã từ chối yêu cầu trong ví',
  receiptReverted: 'Receipt xác nhận giao dịch đã bị hoàn tác.',
  reverted: 'Giao dịch đã bị hoàn tác.',
  walletSwitched: (slice: Value, slice2: Value) => `Ví đã đổi sang ${slice}…${slice2}, nên phần đang nhập của ví trước đã được xoá.`,
};
