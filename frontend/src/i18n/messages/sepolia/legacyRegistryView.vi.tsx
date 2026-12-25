import type {ReactNode} from 'react';
import type {Value} from '../../text';

export default {
  reading: 'Đang đọc Registry cũ…',
  sepoliaOnly: 'Registry cũ chỉ có trên Sepolia.',
  snapshotNotice: (throughBlock: Value) => `Bản lưu tại block ${throughBlock} · đang kiểm tra dữ liệu mới`,
  liveNotice: (snapshotBlock: Value) => `Registry cũ · đọc trực tiếp tại block ${snapshotBlock} · chỉ đọc`,
  liveFailed: (readableError: Value) => `Chưa đọc trực tiếp được: ${readableError}. Đang hiển thị bản lưu cũ.`,
  backToJourney: 'Hành trình Project B',
  backToList: 'Danh sách dự án',
  projectTitle: 'Dự án lịch sử · chỉ đọc',
  listTitle: 'Danh sách dự án lịch sử · chỉ đọc',
  eyebrow: 'Registry cũ · bản đời đầu',
  intro: (term: ReactNode) => <>A/B/C là các dự án đời đầu. D cũ là dự án thử nghiệm đã được thay thế. Các dự án hiện tại nằm ở một {term} khác.</>,
  openCurrent: 'Mở Registry hiện tại →',
  loading: 'Đang đọc các dự án cũ…',
  notFound: 'Không tìm thấy dự án trong Registry cũ. Nếu đang không đọc trực tiếp được, hãy thử lại sau.',
  reportLabel: 'Báo cáo Project B đã lưu',
  reportHeading: 'Báo cáo nghiệm thu cột mốc 1',
  reportNote: 'Bằng chứng từ giao dịch đã kiểm chứng của bản đời đầu; đây là tài liệu lịch sử, không phải đánh giá mới.',
  reportTitle: 'Báo cáo Project B · cột mốc 1',
  reportProject: 'Project B · bản đời đầu',
  state: (PROJECT_LABELS: ReactNode, count: ReactNode, totalContributed: ReactNode) => <>Trạng thái dự án: {PROJECT_LABELS} · Số milestone: {count} · Đã góp: {totalContributed} mUSDC</>,
};
