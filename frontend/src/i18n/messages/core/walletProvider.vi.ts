import type {Value} from '../../text';

export default {
  timeout: (method: Value, timeoutMs: Value) => `Ví không phản hồi ${method} sau ${timeoutMs} giây. Request có thể vẫn đang chờ trong MetaMask; hãy kiểm tra ví trước khi thử lại.`,
  staleBinding: 'Provider/phiên ví đã thay đổi hoặc không còn hiện diện; chưa xác minh ví. Đọc lại trước khi chuẩn bị thao tác.',
  eip6963Wallet: 'Ví EIP-6963',
  injectedWallet: 'Ví injected',
  unknownWallet: 'window.ethereum (chưa xác định ví)',
  noWallet: 'Tab không có ví EIP-1193. Hãy mở bằng browser có MetaMask.',
  sessionChanged: 'Ví đã đổi phiên; chuẩn bị lại thao tác trước khi ký.',
  neverResend: 'Không gửi lại yêu cầu chưa rõ kết quả. Kiểm tra hoạt động trong ví.',
  stillOtherNetwork: (detectedChainId: Value, expectedChainId: Value) => `MetaMask đã nhận yêu cầu đổi mạng nhưng ví vẫn ở mạng khác (chain ID ${detectedChainId}); cần chain ID ${expectedChainId}. Chưa có giao dịch nào được gửi.`,
  stillNotSepolia: (detectedChainId: Value, SEPOLIA_CHAIN_ID: Value) => `MetaMask đã nhận yêu cầu đổi mạng nhưng ví vẫn ở mạng khác (chain ID ${detectedChainId}); cần Sepolia (chain ID ${SEPOLIA_CHAIN_ID}). Chưa có giao dịch nào được gửi.`,
  accountChanged: (expectedAccount: Value) => `Ví đã đổi sang tài khoản khác sau khi chuyển mạng; cần tài khoản ${expectedAccount}. Chưa có giao dịch nào được gửi.`,
};
