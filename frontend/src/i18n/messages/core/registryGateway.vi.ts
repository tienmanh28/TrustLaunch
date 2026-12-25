import type {Value} from '../../text';

export default {
  noRegistry: 'Không tìm thấy Registry trên mạng đã chọn.',
  tokenMismatch: 'Funding token của Registry không khớp cấu hình.',
  wrongRpcChain: (actual: Value, chainId: Value) => `RPC trả chain ${actual}, cấu hình yêu cầu ${chainId}.`,
  noWallet: 'Không tìm thấy ví EIP-1193.',
  sessionChanged: 'Ví đã đổi phiên; kiểm tra và xác nhận lại dự án trước khi ký.',
  accountChanged: 'Ví đã đổi account; hãy kiểm tra và xác nhận lại điều khoản.',
  bindingMismatch: 'Registry hoặc funding token không khớp cấu hình.',
  accountChangedBeforeSend: 'Ví đã đổi account trước khi gửi giao dịch.',
  chainChangedBeforeSend: (chainBeforeWrite: Value, chainId: Value) => `Provider đã đổi sang chain ${chainBeforeWrite} trước khi gửi giao dịch; yêu cầu ${chainId}. Chưa gửi giao dịch.`,
  receiptNoBlock: 'Receipt chưa có block xác minh được.',
  receiptNotCanonical: 'Receipt chưa nằm trên chain canonical.',
  noCreatedEvent: 'Receipt không có ProjectCreated khớp creator và project ID.',
  registryDataMismatch: 'Dữ liệu Registry sau giao dịch không khớp receipt hoặc metadata.',
  escrowTermsMismatch: 'Điều khoản escrow sau giao dịch không khớp dữ liệu đã ký.',
  milestoneMismatch: 'Milestone escrow sau giao dịch không khớp dữ liệu đã ký.',
  createdButUnread: (readableError: Value) => `Giao dịch đã thành công nhưng chưa đọc lại được dự án: ${readableError} Không gửi lại; mở explorer để kiểm tra rồi đọc lại trang.`,
  invalidPage: 'Trang dự án không hợp lệ.',
  projectMismatch: 'Dữ liệu dự án không khớp giữa Registry và escrow.',
  metadataCountMismatch: 'Số milestone trong metadata không khớp escrow.',
  metadataCriteriaMismatch: 'Tiêu chí milestone trong metadata không khớp escrow.',
};
