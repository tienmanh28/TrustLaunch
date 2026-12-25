import type {Value} from '../../text';

export default {
  contributed: (amount: Value) => `Đóng góp mới: ${amount} Mock USDC`,
  contributedDescription: (slice: Value, slice2: Value, amount: Value) => `Ví demo ${slice}...${slice2} đã góp ${amount} Mock USDC vào escrow.`,
  justNow: 'Vừa xong',
  project: 'Dự án',
  contributedGlobal: 'Đóng góp vốn mới',
  contributedGlobalDescription: (amount: Value) => `Góp ${amount} Mock USDC vào hợp đồng Escrow.`,
  milestone: 'Cột mốc',
  votedApprove: 'Bỏ phiếu ĐỒNG Ý',
  votedReject: 'Bỏ phiếu TỪ CHỐI',
  votedDescription: (weightUSDC: Value, slice: Value) => `Bỏ phiếu với quyền trọng ${weightUSDC} Mock USDC cho ${slice}...`,
  paidOut: 'Giải ngân cột mốc',
  paidOutDescription: 'Smart contract giải ngân thành công cho cột mốc.',
  terminated: (reason: Value) => `Dự án chấm dứt: ${reason}`,
  refunded: 'Rút hoàn tiền Escrow',
  refundedDescription: (refundedAmount: Value) => `Rút ${refundedAmount} Mock USDC hoàn trả về ví.`,
  created: 'Chiến dịch được khởi tạo trên Sepolia',
  createdDescription: (fundingGoalUSDC: Value) => `Triển khai hợp đồng ký quỹ Escrow cho mục tiêu ${fundingGoalUSDC} Mock USDC.`,
  createdGlobal: 'Khởi tạo chiến dịch mới',
  createdGlobalDescription: (title: Value) => `Chiến dịch ${title} được triển khai trên Sepolia Testnet.`,
};
