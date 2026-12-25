import type {Value} from '../../text';

export default {
  faucetOnce: 'Mỗi ví chỉ nhận token thử được một lần trong 24 giờ, tổng cộng tối đa 10.000. Bạn quay lại sau nhé.',
  rejectedTitle: 'Bạn đã từ chối',
  rejected: 'Bạn đã từ chối. Chưa có gì được gửi đi, tiền vẫn nguyên trong ví. Bấm lại khi bạn sẵn sàng.',
  revertedTitle: 'Giao dịch không thành công',
  reverted: (part: Value) => `Blockchain đã từ chối thao tác này. mUSDC của bạn không bị chuyển, chỉ mất một ít phí mạng. ${part} Trang đã đọc lại số liệu, bạn xem rồi thử lại.`,
  notExecutedTitle: 'Ví đã gửi nhưng thao tác chưa được làm',
  notExecuted: 'Hợp đồng không ghi nhận gì, mUSDC của bạn không bị chuyển, chỉ mất một ít phí mạng. Bạn xem lại số liệu rồi thử lại.',
  unknownTitle: 'Chưa đọc được kết quả',
  unknown: 'Giao dịch đã được gửi nhưng trang chưa đọc được kết quả. Đừng gửi lại. Đợi một chút rồi bấm Kiểm tra lại.',
  submissionTitle: 'Chưa rõ ví đã gửi hay chưa',
  submission: 'Đừng gửi lại vội. Bạn mở ví, xem mục Hoạt động và đóng cửa sổ ký còn mở. Sau đó bấm nút bên dưới, trang kiểm tra trên blockchain rồi mới cho thử lại.',
  networkTitle: 'Ví đang ở mạng khác',
  network: 'Chưa có gì được gửi đi. Bạn chuyển ví về đúng mạng rồi bấm lại.',
  notSentTitle: 'Chưa gửi được',
  notSent: (reason: Value) => `Chưa có gì được gửi đi, tiền vẫn nguyên trong ví. Lý do: ${reason}`,
};
