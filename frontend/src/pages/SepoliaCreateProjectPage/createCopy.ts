import type {TransactionPhase} from '../../blockchain/types';
/** Copy only; all validation and transaction gates remain with the existing flow. */
export function humanCreateError(raw: string): string {
  // Already plain Vietnamese with the accepted limits (v2 schedule rules, Coordinator binding, superseded release).
  if (/hạn nộp quá s(át|ớm)|Hạn góp vốn (quá xa|đã qua)|Thời gian (đánh giá|nộp lại) quá dài|Dự án kéo dài quá lâu|đã được thay thế|gắn đúng với Registry|đúng 48 giờ|Hạn huy động quá sát/.test(raw)) return raw;
  if (/^(Không đọc được dữ liệu từ máy chủ RPC|Máy chủ RPC )/.test(raw)) return raw;
  if (/6 chữ số/.test(raw)) return 'Số tiền chỉ hỗ trợ tối đa 6 chữ số sau dấu thập phân. Hãy sửa số đã nhập.';
  if (/Tổng allocation/.test(raw)) return 'Tổng tiền của các cột mốc cần bằng mục tiêu huy động. Hãy kiểm tra lại số tiền.';
  if (/Milestone \d+ có allocation hoặc deadline/.test(raw)) return 'Hãy kiểm tra số tiền và hạn nộp bằng chứng của từng cột mốc. Các hạn cần theo thứ tự sau hạn gọi vốn.';
  if (/Metadata thiếu/.test(raw)) return 'Hãy điền tên, mô tả dự án và tiêu chí hoàn thành cho tất cả cột mốc.';
  if (/Slug phải/.test(raw)) return 'Hãy chọn định danh dài 3–64 ký tự, gồm chữ thường, số và dấu gạch nối giữa các từ. Bạn có thể sửa trong tùy chọn nâng cao.';
  if (/DuplicateProject|đã tồn tại|trùng/.test(raw)) return 'Định danh dự án đã được dùng. Hãy đổi định danh trong tùy chọn nâng cao.';
  if (/mUSDC/.test(raw) && /số|phạm vi/i.test(raw)) return raw; // Existing precise, human-readable amount guidance.
  if (/Mục tiêu funding/.test(raw)) return 'Hãy kiểm tra mục tiêu huy động và các thời hạn. Ngày kết thúc cần còn hiệu lực.';
  if (/Reviewer phải khác/.test(raw)) return 'Người đánh giá cần dùng ví khác ví của bạn. Hãy kiểm tra lại địa chỉ.';
  if (/reviewer không hợp lệ/i.test(raw)) return 'Địa chỉ ví người đánh giá chưa đúng. Hãy kiểm tra và nhập lại.';
  if (/Bản nháp thuộc ví khác/.test(raw)) return 'Bản nháp thuộc ví khác. Chuyển về đúng ví hoặc xóa bản nháp trước khi tạo.';
  if (/Ví đã đổi phiên|bản nháp đã thay đổi|Số tiền đã thay đổi/i.test(raw)) return 'Ví hoặc thông tin dự án đã thay đổi. Hãy kiểm tra và xác nhận lại trước khi tạo.';
  if (/hash|không khớp metadata|metadata.*không khớp|readback size/i.test(raw)) return 'Thông tin đã lưu chưa khớp bản nháp. Hãy kiểm tra trong tùy chọn nâng cao trước khi tạo.';
  if (/Form đã đổi/.test(raw)) return 'Thông tin dự án đã thay đổi. Hãy lưu lại bản mới trước khi tạo.';
  if (/chưa đọc lại|không tải được metadata/i.test(raw)) return 'Chưa kiểm tra được thông tin đã lưu. Hãy thử kiểm tra lại; đừng lưu thêm một bản khi chưa rõ kết quả.';
  if (/Metadata URI|IPFS URI/.test(raw)) return 'Hãy kiểm tra đường dẫn thông tin dự án trong tùy chọn nâng cao.';
  if (/reject|denied|từ chối|hủy yêu cầu/i.test(raw)) return 'Bạn đã hủy yêu cầu trong ví. Kiểm tra trạng thái giao dịch trước khi thử lại.';
  if (/chain|mạng khác|network|Provider.*yêu cầu/i.test(raw)) return 'Ví chưa ở đúng mạng. Hãy chuyển sang mạng được hiển thị rồi kiểm tra lại.';
  if (/không đủ|insufficient/i.test(raw)) return 'Ví chưa đủ số dư để trả phí mạng. Hãy kiểm tra số dư trước khi thử lại.';
  if (/upload|pinning|Pinata|gateway/i.test(raw)) return 'Chưa lưu hoặc kiểm tra được thông tin dự án. Hãy dùng tùy chọn nâng cao để kiểm tra trước khi thử lại.';
  return 'Chưa hoàn tất thao tác. Hãy kiểm tra lại thông tin; nếu giao dịch đã được gửi, kiểm tra trạng thái trước khi thử lại.';
}
export function createTransactionMessage(phase: TransactionPhase, busy = false): string {
  const labels: Record<TransactionPhase, string> = {
    idle: busy ? 'TrustLaunch đang kiểm tra thông tin…' : '',
    wallet_unavailable: 'Chưa đọc được ví. Hãy kiểm tra kết nối ví.',
    wrong_network: 'Hãy chuyển ví sang đúng mạng rồi kiểm tra lại.',
    awaiting_signature: 'Hãy xác nhận trong ví',
    pending: 'Giao dịch đã được gửi. Đang chờ mạng xác nhận.',
    submission_unknown: 'Chưa rõ giao dịch đã được gửi; kiểm tra hoạt động trong ví, không gửi lại.', simulation_failed: 'Chạy thử giao dịch thất bại; chưa gửi giao dịch.', preparation_failed: 'Kiểm tra trước khi gửi thất bại; chưa gửi giao dịch.', confirmation_unknown: 'Chưa xác định được kết quả. Kiểm tra giao dịch trước khi thử lại.',
    confirmed: 'Giao dịch đã được mạng xác nhận.',
    not_executed: 'Giao dịch của ví thành công nhưng thao tác chưa được thực hiện; đọc lại trạng thái trước khi thử lại.',
    user_rejected: 'Bạn đã hủy yêu cầu trong ví.',
    reverted: 'Giao dịch chưa thành công. Hãy kiểm tra thông tin trước khi thử lại.',
  };
  return labels[phase];
}
