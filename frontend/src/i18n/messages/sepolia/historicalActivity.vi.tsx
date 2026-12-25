import type {ReactNode} from 'react';
import type {Value} from '../../text';

export default {
  snapshotUnusable: 'Cảnh báo: bản lịch sử tĩnh không dùng được (không tải được, sai mã băm hoặc dữ liệu hỏng) · Sự kiện gần đây có thể thiếu.',
  title: 'Hoạt động trong bản lưu lịch sử',
  intro: 'Danh sách này lấy từ bản lưu đã kiểm chứng, không cập nhật trực tiếp. Trạng thái hiện tại và quyền thao tác luôn đọc từ Sepolia.',
  loading: 'Đang tải trang lịch sử…',
  otherRegistry: (otherRegistry: ReactNode) => <>Không áp dụng: bản lịch sử tĩnh đã kiểm chứng thuộc registry khác ({otherRegistry}), không phải registry của dự án này. Trạng thái hiện tại vẫn đọc trực tiếp từ Sepolia.</>,
  retry: 'Thử lại lịch sử',
  coverage: (part: ReactNode) => <>{part} · sự kiện gần đây có thể thiếu.</>,
  createdLater: 'Dự án được tạo sau bản lưu lịch sử',
  snapshotTo: (indexedBlock: Value) => `Bản lưu lịch sử đến block ${indexedBlock}`,
  openTransaction: (eventName: Value) => `Xem giao dịch ${eventName} trên Etherscan (mở tab mới)`,
  noEvents: 'Chưa có sự kiện trong bản lưu.',
  previousPage: 'Lịch sử: trang trước',
  zeroEvents: '0 sự kiện',
  nextPage: 'Lịch sử: trang sau',
};
