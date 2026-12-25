import type {ReactNode} from 'react';

export default {
  label: 'Tổng quan vốn và milestone',
  heading: 'ĐÃ GÓP / MỤC TIÊU',
  state: (state: ReactNode) => <>Trạng thái: <strong>{state}</strong></>,
  percent: (toLocaleString: ReactNode) => <>{toLocaleString}% mục tiêu</>,
  milestone: 'Milestone hiện tại',
  evidence: 'Bằng chứng',
  recorded: 'Đã ghi nhận on-chain',
  notSubmitted: 'Chưa nộp bằng chứng',
  credit: 'Khoản giải ngân đã ghi nhận',
  refundPool: (refund: ReactNode) => <>{refund} mUSDC quỹ hoàn tiền còn lại</>,
};
