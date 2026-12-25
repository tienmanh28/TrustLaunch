import type {ReactNode} from 'react';
import type {Wrap} from '../../text';

export default {
  sectionLabel: 'Quá hạn và gửi lại',
  title: 'Quá hạn và cơ hội gửi lại bằng chứng',
  overdue: 'Quá hạn, chưa xử lý',
  milestoneMoved: 'Milestone đã chuyển trạng thái; tài sản bảo đảm lần cũ chờ đối soát. Không áp dụng quá hạn cho bằng chứng mới.',
  attemptDetails: 'Mã đánh giá · Thông tin lần đánh giá',
  reviewId: (id: ReactNode) => <>Mã đánh giá: {id}</>,
  reviewerDeadline: (span: Wrap, slice: ReactNode, slice2: ReactNode, reviewerTime: ReactNode) => <>Reviewer: {span(<>{slice}…{slice2}</>)} · Hạn: {reviewerTime}</>,
  slashed: (musdc: ReactNode) => <>Bảo đảm bị phạt vì không phản hồi: {musdc} · Tài sản bảo đảm đã được xử lý.</>,
  missedDeadline: 'Reviewer đã nhận nhiệm vụ nhưng không đưa ra quyết định trước hạn.',
  attempt: (i: ReactNode, part: ReactNode) => <>Lần {i} · {part}</>,
  notStarted: 'Chưa bắt đầu',
  creatorCredit: (musdc: ReactNode) => <>Bồi hoàn do đánh giá quá hạn (tổng khoản ghi có của Creator): {musdc} · Chỉ đọc; chưa nhận token.</>,
  resubmitDeadline: (reviewerTime: ReactNode) => <>Hạn gửi lại bằng chứng: {reviewerTime}. Gửi bằng chứng mới ở phần milestone trước khi mời reviewer lần 2.</>,
  anyWallet: 'Bất kỳ ví nào cũng có thể xử lý đánh giá quá hạn. Đây là bước xử lý khách quan theo thời hạn của hệ thống.',
  connectToProcess: 'Kết nối ví để xử lý.',
  process: 'Xử lý đánh giá quá hạn',
  confirmTitle: 'Xác nhận xử lý đánh giá quá hạn',
  confirm: 'Xác nhận xử lý quá hạn',
  confirmDetails: (projectId: ReactNode, milestoneId: ReactNode, attempt: ReactNode, reviewId: ReactNode) => <>Dự án {projectId} · Milestone ID {milestoneId} · Lần {attempt} · Đánh giá {reviewId}</>,
  deadline: (reviewerTime: ReactNode) => <>Hạn: {reviewerTime}</>,
  consequences: (part: ReactNode) => <>Hợp đồng sẽ kiểm tra lại thời hạn và trạng thái. Khoản phạt vì không phản hồi: {part}. Phần bảo đảm còn lại được giải phóng; Creator được ghi có khoản bồi hoàn. Tiền chưa tự chuyển về ví.</>,
  unread: 'Chưa đọc được',
};
