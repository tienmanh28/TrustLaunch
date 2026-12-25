import type {Value} from '../../text';

export default {
  overCallLimit: 'Lịch sử vượt giới hạn đọc; chưa thể xác minh toàn bộ phạm vi.',
  outOfRange: 'Sự kiện không thuộc phạm vi canonical.',
  blockUnverified: 'Không xác minh được block lịch sử.',
  otherFork: 'Sự kiện lịch sử thuộc fork khác.',
  tooManyEvents: 'Lịch sử vượt giới hạn sự kiện.',
  chainMismatch: 'Lịch sử không khớp chain canonical.',
  badFinalized: 'Mốc finalized không hợp lệ.',
  cutoffChanged: 'Mốc lịch sử đã thay đổi; đọc lại.',
  notEnrolledYet: (throughBlock: Value) => `Lịch sử mới đọc tới block ${throughBlock}. Lúc đó dự án chưa đăng ký hệ thống reviewer, nên chưa có gì để hiển thị ở đây. Trạng thái hiện tại xem ở phần trên.`,
  noLink: 'Không có liên kết escrow/dự án đã xác minh.',
};
