import type {ReactNode} from 'react';
import type {Wrap} from '../../text';

export default {
  approveBudget: '1. Cấp quyền ngân sách reviewer',
  register: '2. Đăng ký hệ thống reviewer',
  sectionLabel: 'Đăng ký hệ thống reviewer',
  title: 'Thiết lập reviewer',
  registered: 'Đã đăng ký hệ thống reviewer',
  notRegistered: 'Chưa đăng ký hệ thống reviewer',
  periods: (reviewPeriod: ReactNode, retryPeriod: ReactNode) => <>Thời gian đánh giá: {reviewPeriod} · Thời gian nộp lại: {retryPeriod}</>,
  requiredBudget: (musdc: ReactNode, budget: ReactNode) => <>Ngân sách bắt buộc: {musdc} · 20 mUSDC / milestone · {budget} milestone</>,
  transferAmount: (musdc: ReactNode, part: ReactNode) => <>Số tiền chuyển khi đăng ký: {musdc} · Hạn mức đã cấp cho Coordinator: {part}</>,
  connectToRead: 'kết nối ví Creator để đọc',
  fourTransactions: (term: Wrap, term2: ReactNode) => <>Bạn sẽ ký 4 giao dịch riêng: (1) tạo dự án, (2) {term('approve')} mUSDC, (3) đăng ký vào hệ thống reviewer <span className="whitespace-nowrap">({term2})</span>, (4) kích hoạt. Chỉ kích hoạt sau khi blockchain xác nhận bước đăng ký.</>,
  projectCreator: (projectId: ReactNode, creator: ReactNode) => <>Dự án {projectId} · Creator {creator}</>,
  approveSummary: 'Cấp quyền đúng bằng ngân sách; chưa chuyển token và chưa đăng ký.',
  registerSummary: 'Đăng ký một lần cho toàn dự án và chuyển ngân sách đến Coordinator.',
  windowsReread: (reviewPeriod: ReactNode, retryPeriod: ReactNode) => <>Đánh giá {reviewPeriod}, nộp lại {retryPeriod}. Dữ liệu được đọc lại từ blockchain ngay trước khi ký.</>,
};
