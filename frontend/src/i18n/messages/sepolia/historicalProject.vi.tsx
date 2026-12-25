import type {ReactNode} from 'react';

export default {
  createdLater: 'Dự án được tạo sau bản lưu lịch sử · sự kiện gần đây có thể thiếu',
  snapshotTo: (throughBlock: ReactNode) => <>Bản lưu lịch sử đến block {throughBlock}</>,
  intro: (generatedAt: ReactNode) => <>Đọc lại từ Sepolia tới một block đã chốt · tạo lúc {generatedAt}. Số liệu lịch sử chỉ để xem; mọi thao tác đều đọc lại Sepolia.</>,
  stateSummary: 'Trạng thái dự án và milestone trong bản lưu · không phải trạng thái hiện tại',
  state: (PROJECT_LABELS: ReactNode) => <>Trạng thái: {PROJECT_LABELS}</>,
  unknown: 'Chưa xác định',
  contributed: (totalContributed: ReactNode) => <>Đã góp: {totalContributed} mUSDC</>,
  withdrawable: (creatorWithdrawable: ReactNode) => <>Creator có thể rút: {creatorWithdrawable} mUSDC</>,
  withdrawn: (totalCreatorWithdrawn: ReactNode) => <>Creator đã rút: {totalCreatorWithdrawn} mUSDC</>,
  refundPool: (remainingRefundPool: ReactNode) => <>Quỹ hoàn tiền còn lại: {remainingRefundPool} mUSDC</>,
  milestone: (i: ReactNode, MILESTONE_LABELS: ReactNode, allocation: ReactNode, evidenceURI: ReactNode) => <>Milestone {i}: {MILESTONE_LABELS} · phân bổ {allocation} mUSDC · bằng chứng {evidenceURI}</>,
  blockHash: (throughBlockHash: ReactNode) => <>Hash của block: {throughBlockHash}</>,
};
