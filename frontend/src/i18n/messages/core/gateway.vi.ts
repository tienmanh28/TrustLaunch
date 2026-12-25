import type {Value} from '../../text';

export default {
  noWallet: 'Tab này không có ví trình duyệt. Hãy mở trang trong Chrome/Edge/Firefox có MetaMask hoặc ví tương thích được bật, rồi thử lại.',
  wrongRpcChain: (actual: Value, chainId: Value) => `RPC trả chain ${actual}, cấu hình yêu cầu ${chainId}.`,
  noBytecode: 'Không tìm thấy bytecode tại địa chỉ cấu hình trên mạng đã chọn.',
  tokenMismatch: 'Escrow fundingToken không khớp với MockUSDC trong cấu hình.',
  noActivationDeadline: 'Escrow v2 không trả về hạn kích hoạt; chưa thể tin dữ liệu này.',
  walletUnverified: 'Chưa xác minh provider. Hãy Đọc lại từ chain trước khi ký.',
  sessionChanged: 'Ví đã đổi phiên; chuẩn bị lại thao tác.',
  walletMismatch: (account: Value, chainId: Value, account2: Value, detectedChainId: Value) => `Provider/account không khớp: cần ${account} trên chain ${chainId}, nhận ${account2} trên ${detectedChainId}. Không gửi transaction.`,
  noAccount: 'không có account',
  providerChanged: 'Provider đã thay đổi; Đọc lại từ chain trước khi ký.',
  activationChanged: 'Snapshot kích hoạt thay đổi; đọc lại chain.',
  receiptNoBlock: 'Receipt chưa có block xác minh được.',
  receiptNotCanonical: 'Receipt chưa nằm trên chain canonical.',
};
