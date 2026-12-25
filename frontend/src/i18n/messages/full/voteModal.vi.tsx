import type {ReactNode} from 'react';
import type {Value} from '../../text';

export default {
  noWalletTitle: 'Chưa kết nối ví mô phỏng',
  noWalletText: 'Vui lòng kết nối ví mô phỏng để thử biểu quyết; không cần chữ ký ví thật.',
  noRightTitle: 'Không có quyền biểu quyết',
  noRightText: 'Bạn cần góp Mock USDC vào dự án này trước khi tham gia thẩm định cột mốc.',
  votedTitle: (part: Value) => `Đã mô phỏng phiếu ${part}`,
  approveCaps: 'ĐỒNG Ý',
  rejectCaps: 'TỪ CHỐI',
  votedText: (userVotingPower: Value) => `Đã ghi trọng số ${userVotingPower} Mock USDC trong dữ liệu demo; không gửi giao dịch blockchain.`,
  title: 'Biểu quyết cột mốc mô phỏng',
  description: (title: Value) => `Dự án demo: ${title}. Phiếu chỉ cập nhật trong trình duyệt, không thay quyết định Reviewer trên Sepolia.`,
  cancel: 'Hủy',
  submit: 'Ghi phiếu mô phỏng',
  milestone: 'Cột mốc đang thẩm định:',
  payout: (amountUSDC: ReactNode, releasePercentage: ReactNode) => <>Khoản giải ngân minh họa: <strong className="text-teal-600 dark:text-teal-400 font-sans tabular-nums">{amountUSDC} Mock USDC</strong> ({releasePercentage}%)</>,
  votingPower: 'Quyền trọng biểu quyết của bạn:',
  basedOn: (userVotingPower: ReactNode) => <>(Dựa trên {userVotingPower} Mock USDC đã góp)</>,
  backersOnly: 'Chỉ những người đã góp vốn vào dự án này mới có quyền biểu quyết giải ngân.',
  choice: 'Lựa chọn của bạn:',
  approve: 'ĐỒNG Ý (Approve)',
  approveHint: 'Chấp thuận trong demo',
  reject: 'TỪ CHỐI (Reject)',
  rejectHint: 'Yêu cầu hoàn thiện lại',
};
