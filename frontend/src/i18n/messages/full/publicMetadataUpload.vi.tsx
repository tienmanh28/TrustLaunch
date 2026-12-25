import type {ReactNode} from 'react';

export default {
  unavailable: 'TrustLaunch chưa thể lưu thông tin dự án. Hãy dùng cách thủ công trong tùy chọn nâng cao.',
  openAdvanced: 'Mở tùy chọn nâng cao',
  notAutomatic: 'TrustLaunch chưa thể tự động lưu thông tin dự án.',
  manual: 'Bạn có thể dùng cách thủ công trong phần Tùy chọn nâng cao.',
  saved: 'Đã lưu và kiểm tra thông tin dự án. Bạn có thể tiếp tục tạo.',
  formChanged: 'Form đã đổi so với metadata đã pin. Khôi phục nội dung hoặc upload bản mới.',
  rechecked: 'Đã kiểm tra lại thông tin đã lưu. Nội dung khớp bản nháp.',
  heading: 'Lưu thông tin dự án',
  intro: 'Dùng mã lưu thông tin do TrustLaunch cấp. Thông tin dự án sẽ được công khai; không nhập khóa bí mật của ví.',
  code: 'Mã lưu thông tin',
  processing: 'Đang xử lý…',
  save: 'Lưu và kiểm tra thông tin',
  technicalInfo: 'Thông tin kỹ thuật',
  uploaded: (uri: ReactNode, hash: ReactNode) => <>CID đã upload: {uri} · hash {hash}</>,
  recheck: 'Kiểm tra lại thông tin đã lưu',
  technicalDetails: 'Chi tiết kỹ thuật',
};
