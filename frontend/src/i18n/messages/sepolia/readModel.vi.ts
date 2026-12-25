import type {Value} from '../../text';

export default {
  snapshotNotice: (throughBlock: Value) => `Bản lưu đến block ${throughBlock}. Chưa đọc trực tiếp được Sepolia; có thể thiếu dự án mới.`,
  live: 'Đọc trực tiếp từ Sepolia',
  badProjectPage: 'Trang dự án không hợp lệ.',
  badHistoryPage: 'Trang lịch sử không hợp lệ.',
};
