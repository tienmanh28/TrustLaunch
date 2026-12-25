import type {ReactNode} from 'react';
import type {Wrap} from '../../text';

export default {
  testnetNotice: (part: ReactNode) => <><strong>Môi trường thử nghiệm <span className="footer-network-name">{part}</span>:</strong> Token và giao dịch trên trang này chỉ dùng cho thử nghiệm.</>,
  description: (part: ReactNode) => <>Nền tảng gọi vốn theo từng cột mốc minh bạch bằng smart contract escrow trên {part}. Tiền chỉ được trả khi công việc đã được kiểm tra và duyệt.</>,
  milestoneEscrow: 'Escrow theo milestone',
  openSource: 'Mã nguồn mở',
  explore: 'Khám phá',
  tryRound: 'Đi thử một vòng',
  tryBacking: 'Thử góp vốn',
  tryReviewing: 'Thử thẩm định dự án',
  realProjects: 'Dự án thật trên Sepolia',
  demoCampaigns: 'Chiến dịch demo',
  voting: 'Đang biểu quyết',
  funding: 'Đang gọi vốn',
  demoActivity: 'Hoạt động demo',
  forCreators: 'Dành cho chủ dự án',
  forFounders: 'Dành cho Founder',
  tryCreating: 'Thử tạo dự án',
  myProjects: 'Dự án của tôi trên Sepolia',
  newCampaign: 'Tạo chiến dịch mới',
  founderPortal: 'Founder Portal mẫu',
  dashboard: 'Bảng điều khiển cá nhân',
  siteStatus: (link: Wrap, link2: Wrap) => <>Trang này chỉ mô phỏng và xem dữ liệu Sepolia, không gửi giao dịch · Token thử không có giá trị thật · Hợp đồng chưa được audit độc lập · MetaMask từng cảnh báo tên miền này, chưa rõ nguyên nhân (PROD-REPUTATION-001 OPEN); xem trang không cần ví. {link('Giới thiệu')} · {link2('Tài liệu kỹ thuật')}</>,
  copyright: '© 2026 TrustLaunch Protocol. Mẫu thử nghiệm kiến trúc Web3 Portfolio.',
};
