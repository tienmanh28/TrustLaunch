import type {Value} from '../../text';

export default {
  projectTitle: (slice: Value) => `Dự án ${slice}…`,
  connectFailed: 'Chưa kết nối được ví',
  connectFailedText: (walletConnectionMessage: Value) => `${walletConnectionMessage} Chưa có gì được gửi đi.`,
  switchFailed: 'Chưa chuyển được mạng',
  switchFailedText: (walletConnectionMessage: Value) => `${walletConnectionMessage} Bạn có thể tự chuyển mạng trong ví.`,
  walletChanged: 'Ví đã đổi tài khoản hoặc mạng. Kiểm tra rồi bấm lại.',
  deadlineTooClose: 'Hạn góp vốn quá gần.',
  milestoneCount: 'File thông tin dự án không khớp số cột mốc.',
  sessionChanged: 'Ví đã đổi phiên. Kiểm tra rồi bấm lại.',
  noProjectYet: 'Mạng này chưa có dự án nào, nên trang chưa kiểm tra được token thử. Khi có dự án đầu tiên, bạn quay lại nhé.',
  noBadgeConfig: 'Chưa có cấu hình huy hiệu cho mạng này.',
  fileMismatch: 'File ở đường dẫn không còn khớp với file của bạn. Bấm Kiểm tra file lại.',
  walletSent: 'Ví vừa gửi một giao dịch',
  walletSentText: 'Blockchain thấy ví này có một giao dịch đang chờ xác nhận. Đừng gửi lại. Đợi một chút rồi bấm nút bên dưới.',
  cannotCheck: 'Chưa kiểm tra được',
  cannotCheckText: 'Trang chưa hỏi được blockchain xem ví đã gửi gì chưa. Để không gửi hai lần, bạn đợi một chút rồi bấm nút bên dưới.',
  noContractConfig: 'Chưa có cấu hình hợp đồng cho mạng này.',
};
