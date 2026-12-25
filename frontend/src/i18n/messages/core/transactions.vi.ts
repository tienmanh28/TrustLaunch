import type {Value} from '../../text';

export default {
  rejected: 'Bạn đã từ chối yêu cầu trong ví.',
  notExecuted: 'Giao dịch của ví đã vào block nhưng thao tác chưa được thực hiện: hợp đồng TrustLaunch không ghi nhận gì. Ví có thể đã gói thao tác trong “Redeem Delegations” và phần bên trong thất bại. Đọc lại trạng thái trước khi thử lại.',
  receiptReverted: 'Giao dịch đã được ghi vào block nhưng thực thi thất bại (revert).',
  submissionUnknown: 'Chưa rõ ví đã gửi giao dịch hay chưa. Kiểm tra hoạt động trong ví; không gửi lại hoặc tải lại trang khi chưa đối chiếu.',
  simulationFailed: (reason: Value) => `Chạy thử giao dịch thất bại; chưa yêu cầu ví gửi giao dịch. ${reason}`,
  preparationFailed: (reason: Value) => `Kiểm tra trước khi gửi thất bại; chưa yêu cầu ví gửi giao dịch. ${reason}`,
  confirmationUnknown: 'Chưa xác nhận được giao dịch này. Mở liên kết explorer để kiểm tra trước khi thử lại.',
  wrongNetwork: (actual: Value, expected: Value) => `Ví đang ở mạng khác (chain ID ${actual}). Hãy chuyển sang chain ID ${expected}.`,
  insufficientEth: 'Ví không đủ ETH để trả phí mạng cho giao dịch này.',
  rpcBusy: 'Máy chủ RPC đang quá tải (429). Hãy chờ một chút rồi đọc lại.',
  rpcUnreadable: 'Không đọc được dữ liệu từ máy chủ RPC. Hãy đọc lại sau ít phút.',
  rpcUnexplained: 'Máy chủ RPC hoặc ví báo lỗi nhưng không nêu rõ nguyên nhân. Hãy đọc lại trạng thái trước khi thao tác tiếp.',
  unfinished: 'Chưa hoàn tất thao tác; chưa xác định kết quả giao dịch.',
  chainRequired: (expectedChainId: Value) => `Cần mạng có Chain ID ${expectedChainId}`,
};
