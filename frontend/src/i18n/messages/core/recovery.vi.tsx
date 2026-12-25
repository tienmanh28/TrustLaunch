import type {Wrap} from '../../text';

export default {
  home: 'Trang chủ',
  research: 'Nghiên cứu',
  sepoliaProjects: 'Dự án Sepolia',
  title: 'Không thể mở nội dung này',
  text: 'Kết nối có thể đang gián đoạn hoặc trang gặp lỗi. Bạn có thể chuyển sang trang khác hoặc tải lại khi sẵn sàng.',
  navLabel: 'Đường phục hồi',
  sepoliaReadOnly: 'Sepolia chỉ đọc',
  unsavedNote: 'Thay đổi chưa lưu trong bộ nhớ có thể mất khi tải lại hoặc mở tab mới. Thao tác này không xóa dữ liệu đã lưu.',
  reload: 'Tải lại trang',
  stillFailing: (a: Wrap) => <>Nếu tải lại vẫn gặp lỗi, bạn có thể {a('Mở trang này trong tab mới')}.</>,
  sectionLabel: 'Phục hồi nội dung',
};
