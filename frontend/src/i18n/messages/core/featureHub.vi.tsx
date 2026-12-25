import type {ReactNode} from 'react';

export default {
  kindDemo: 'Mô phỏng trong trình duyệt. MockUSDC Demo không phải token thật; số dư Demo không phải số dư on-chain.',
  kindReadOnly: 'Đọc dữ liệu thật từ Sepolia testnet hoặc snapshot lịch sử có ghi rõ block/ngày.',
  kindLive: 'Không có trên website này. Giao dịch thật chỉ chạy trong bản Full DApp local khi Owner tự ký.',
  kindRestricted: 'Có trong hệ thống nhưng bị khóa trên website công khai (xem danh sách bên dưới).',
  learn: 'TÌM HIỂU',
  open: (title: ReactNode) => <>Mở {title}</>,
  tryIt: 'Dùng thử',
  tryItIntro: 'Mọi thứ ở đây chạy mô phỏng trong trình duyệt. Không cần ví, không có giao dịch hay token thật.',
  kindsLabel: 'Phân loại chức năng',
  limitsLabel: 'Giới hạn công bố',
  limitsTitle: 'RESTRICTED: những phần không mở trên website',
  limitsStatus: 'Theo hồ sơ nghiệm thu: Phase 3 phạm vi gốc PARTIAL (G1/G7 BLOCKED), Phase 4 PARTIAL; các LIVE scenario Phase 4 còn deferred không được chuyển thành PASS. Smart contract chưa được audit độc lập. PROD-REPUTATION-001 OPEN: cảnh báo MetaMask cho domain này chưa được xác minh xử lý; kết nối ví luôn là tùy chọn và không cần để xem bất kỳ trang nào.',
  limitsRpc: 'Khi RPC không phản hồi, trang đọc dữ liệu báo lỗi hoặc ghi rõ snapshot lịch sử; không thay số liệu on-chain bằng dữ liệu Demo.',
  readMore: 'Đọc kiến trúc, bảo mật và giới hạn',
  eyebrow: 'TRUSTLAUNCH · GỌI VỐN THEO CỘT MỐC',
  title: 'Khám phá và thử các tính năng',
  intro: 'TrustLaunch giữ vốn trong két (smart contract escrow) và chỉ mở từng phần khi bằng chứng được người thẩm định đồng ý. Nếu dự án thất bại, người góp vốn được nhận lại phần chưa giải ngân.',
  tryRound: 'Đi thử một vòng, không cần ví ',
  about: 'Giới thiệu TrustLaunch',
  viewSepolia: 'Xem dữ liệu Sepolia',
};
