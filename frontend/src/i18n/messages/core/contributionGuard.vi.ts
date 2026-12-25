import type {Value} from '../../text';

export default {
  hours: (seconds: Value) => `${seconds} giờ`,
  checking: 'Đang kiểm tra dự án đã đăng ký với Coordinator chưa. Chưa thể góp vốn.',
  superseded: (supersededContributeText: Value) => `Chưa thể góp vốn: ${supersededContributeText}`,
  untrusted: (untrustedReviewerText: Value) => `Chưa thể góp vốn: ${untrustedReviewerText} TrustLaunch chỉ mở góp vốn cho dự án dùng Coordinator của mình.`,
  notEnrolled: 'Chưa thể góp vốn: dự án chưa đăng ký với Coordinator. Nếu góp đủ vốn trước khi đăng ký, tiền sẽ bị giữ trong escrow và không hoàn lại được cho tới khi Creator đăng ký.',
  termsMismatch: (hours: Value, hours2: Value, hours3: Value, hours4: Value) => `Chưa thể góp vốn: thời hạn review / retry của dự án (${hours} / ${hours2}) khác quy định của Coordinator (${hours3} / ${hours4}). Dự án này không đăng ký được, nên tiền góp đủ sẽ bị khóa.`,
  unread: 'Chưa thể góp vốn: chưa đọc được trạng thái đăng ký từ Sepolia. Hãy đọc lại từ chain.',
  createUnread: 'Chưa thể tạo dự án: chưa đọc được reviewer từ Sepolia nên không xác nhận được điều khoản đăng ký với Coordinator. Hãy thử lại.',
  createTerms: (hours: Value, hours2: Value, hours3: Value, hours4: Value) => `Chưa thể tạo dự án: reviewer là Coordinator, nên thời gian đánh giá / nộp lại phải đúng quy định (${hours} / ${hours2}); bạn đang nhập ${hours3} / ${hours4}. Dự án như vậy không đăng ký được và tiền góp đủ sẽ bị khóa. Hãy dùng reviewer mặc định hoặc sửa thời hạn.`,
};
