import type {ReactNode} from 'react';
import type {Value, Wrap} from '../../text';

export default {
  hours: (seconds: Value) => `${seconds} giờ`,
  checking: (term: ReactNode) => <>Đang kiểm tra dự án đã đăng ký với {term} chưa. Chưa thể góp vốn.</>,
  superseded: 'Bản v1 đã được thay thế bằng bản v2 nên không nhận thêm tiền góp. Hoàn tiền và rút tiền vẫn theo điều kiện của hợp đồng v1. Riêng dự án đủ vốn mà chưa đăng ký với Coordinator thì tiền bị giữ lại.',
  untrustedReviewer: (term: Wrap, term2: ReactNode, term3: Wrap) => <>{term('Người duyệt')} không phải {term2} của TrustLaunch: không có {term3('stake')}, không có bước đăng ký. TrustLaunch chỉ mở góp vốn cho dự án dùng Coordinator của mình.</>,
  notEnrolled: (term: ReactNode, term2: Wrap, term3: ReactNode) => <>Dự án chưa đăng ký với {term}. {term2('Escrow')} chưa nhận tiền góp. Góp vốn sẽ mở khi {term3} đăng ký xong.</>,
  termsMismatch: (hours: ReactNode, hours2: ReactNode, term: ReactNode, hours3: ReactNode, hours4: ReactNode, term2: Wrap) => <>Thời hạn đánh giá / gửi lại của dự án ({hours} / {hours2}) khác quy định của {term} ({hours3} / {hours4}). Dự án này không đăng ký được, nên tiền góp đủ sẽ bị khóa trong {term2('escrow')}.</>,
  unread: (term: ReactNode) => <>Chưa đọc được trạng thái đăng ký với {term} từ Sepolia. Hãy đọc lại từ chain.</>,
  title: 'Chưa thể góp vốn',
};
