import type {ReactNode} from 'react';
import type {Value} from '../../text';

export default {
  registryMissing: 'Registry chưa được cấu hình.',
  snapshotNotice: (throughBlock: Value) => `Bản lưu đến block ${throughBlock} · đang đọc dữ liệu mới từ Sepolia…`,
  partialNotice: (notice: Value) => `${notice} · Một số thông tin Registry chưa đọc được. Mở dự án hoặc bấm Cập nhật danh sách.`,
  title: 'Khám phá dự án',
  createProject: (chainLabel: ReactNode) => <>Tạo dự án {chainLabel} →</>,
  myProjects: 'Dự án của tôi →',
  intro: 'Khám phá dự án được ghi nhận on-chain. Xem mục tiêu, tiến độ và bằng chứng trước khi đóng góp. ',
  refresh: 'Cập nhật danh sách',
  loading: 'Đang tải danh sách dự án…',
  savedLoading: 'Đây là dữ liệu đã lưu; đang đọc bản mới nhất từ Sepolia…',
  savedOffline: (snapshotBlock: Value) => `Đây là dữ liệu đã lưu đến block ${snapshotBlock}, vì lúc này chưa đọc được Sepolia. Bấm Cập nhật danh sách để thử lại.`,
  summary: (total: ReactNode, part: ReactNode, snapshotBlock: ReactNode) => <>{total} dự án · {part} · block {snapshotBlock}</>,
  liveSource: 'Đọc trực tiếp từ Sepolia',
  savedSource: 'Bản lưu trước đó',
  pagination: 'Phân trang dự án',
  previousPage: 'Trang trước',
  nextPage: 'Trang sau',
  pageOf: (start: ReactNode, total: ReactNode) => <>Trang {start} / {total}</>,
  sourceDetails: 'Thông tin nguồn on-chain',
  oldRegistry: 'Registry lịch sử · chỉ đọc',
};
