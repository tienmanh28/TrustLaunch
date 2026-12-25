import type {ReactNode} from 'react';

export default {
  badPrincipal: 'Số vốn dùng để tính hoàn tiền không hợp lệ.',
  label: 'Hướng dẫn đóng góp',
  title: 'Khoản đóng góp của bạn',
  totals: (fundingGoal: ReactNode, totalContributed: ReactNode, remaining: ReactNode) => <>Mục tiêu: {fundingGoal} · Đã huy động: {totalContributed} · Còn thiếu: {remaining}</>,
  allowToken: 'Cho phép dùng token',
  confirmContribution: 'Xác nhận đóng góp',
  preparing: (amount: ReactNode) => <>Bạn đang chuẩn bị đóng góp {amount}. Cấp quyền chưa chuyển tiền; giao dịch đóng góp sau đó mới chuyển token từ ví vào hợp đồng giữ vốn.</>,
  afterFunding: 'Khi đủ điều kiện và được kích hoạt, vốn tiếp tục ở hợp đồng và được giải ngân theo cột mốc. Dự án vẫn có rủi ro không hoàn thành.',
  refundsOpen: 'Dự án đã chuyển sang trạng thái hoàn tiền.',
  claimable: (part: ReactNode) => <>Khoản có thể nhận: {part}</>,
  claimed: '0 mUSDC · đã nhận',
  unverified: 'Chưa xác minh được; hãy đọc lại trước khi ký',
  checking: 'Đang kiểm tra quỹ và phần đóng góp',
  recheck: 'Kiểm tra lại khoản hoàn',
  recorded: (accountContribution: ReactNode, remainingRefundPool: ReactNode) => <>Đóng góp đã ghi nhận của ví: {accountContribution}. Quỹ hoàn còn lại: {remainingRefundPool}.</>,
  walletClaimed: 'Ví này đã nhận hoàn tiền.',
  signToClaim: 'Bạn cần ký giao dịch nhận hoàn tiền. Hợp đồng tính khoản thực nhận từ đóng góp và quỹ còn lại; đối chiếu số tiền trước khi ký.',
  noContribution: 'Chưa có đóng góp đủ điều kiện của ví này.',
  refundsLater: 'Hoàn tiền chỉ khả dụng khi dự án chuyển sang trạng thái hoàn tiền; khoản thực nhận phụ thuộc đóng góp và quỹ còn lại, không bảo đảm hoàn toàn bộ.',
};
