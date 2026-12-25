import type {ReactNode} from 'react';

export default {
  projects: 'Dự án',
  votes: 'Biểu quyết',
  refunds: 'Hoàn tiền',
  activities: 'Hoạt động',
  wallet: 'Ví mô phỏng',
  readFailed: 'Không thể đọc dữ liệu mô phỏng đã lưu; phần bị ảnh hưởng đang dùng dữ liệu mẫu trong bộ nhớ.',
  invalidData: 'Một phần dữ liệu mô phỏng chưa thể đọc an toàn; dữ liệu gốc được giữ nguyên và phần này dùng dữ liệu mẫu tạm.',
  writeFailed: 'Không thể lưu một phần thay đổi mô phỏng; thay đổi ở phần này chỉ còn trong bộ nhớ.',
  externalChange: 'Dữ liệu mô phỏng đã thay đổi ở một tab khác; trang này tạm ngừng lưu phần bị ảnh hưởng để giữ dữ liệu mới.',
  label: 'Lưu dữ liệu mô phỏng',
  unsaved: (join: ReactNode) => <>{join} Thay đổi chưa lưu có thể mất khi tải lại trang.</>,
  affected: (join: ReactNode) => <>Phần bị ảnh hưởng: {join}.</>,
  walletUnaffected: 'Giới hạn lưu dữ liệu mô phỏng không thay đổi kết nối ví hoặc thao tác Sepolia.',
};
