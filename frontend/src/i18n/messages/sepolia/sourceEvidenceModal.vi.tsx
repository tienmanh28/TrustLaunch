import type {ReactNode} from 'react';
import type {Value} from '../../text';

export default {
  readWhenChecked: 'Đã đọc khi kiểm tra',
  restricted: 'Truy cập bị giới hạn',
  notVerified: 'Khả năng truy cập chưa xác minh',
  noMethod: 'Chưa có thông tin về phương pháp kiểm tra nguồn.',
  titleFor: (name: Value) => `Dẫn chứng: ${name}`,
  title: 'Dẫn chứng',
  description: 'Evidence Hub · Câu chuyện, bài đọc và tài liệu đối chiếu',
  newTab: (publisher: ReactNode) => <>{publisher} · Mở trong tab mới</>,
  noArticle: 'Chưa có bài đọc phù hợp được xác minh.',
  readOriginal: 'Đọc bài viết gốc',
  fromPromise: 'Từ lời hứa đến bằng chứng',
  whatPromised: 'Đã hứa điều gì?',
  whatRecorded: 'Nguồn ghi nhận điều gì?',
  whyVerify: 'Vì sao cần kiểm chứng tiến độ?',
  lesson: (lesson: ReactNode) => <>{lesson} Đây là nhu cầu TrustLaunch hướng tới; cơ chế giải ngân theo cột mốc không bảo đảm dự án thành công.</>,
  legalScope: 'Phạm vi pháp lý',
  mainReading: 'Bài đọc chính',
  noArticleHint: 'Chưa có bài đọc phù hợp được xác minh. Bạn vẫn có thể đọc tóm tắt có dẫn nguồn và đối chiếu tài liệu bên dưới.',
  supporting: 'Nguồn đối chiếu',
  externalNote: 'Nguồn bên ngoài có thể thay đổi, yêu cầu đăng nhập hoặc giới hạn truy cập theo khu vực và trình duyệt. TrustLaunch không bảo đảm mọi URL luôn mở được. Nếu bài đọc bị chặn, thử nguồn đối chiếu hoặc tiếp tục với tóm tắt có dẫn nguồn ở đây.',
};
