import { ProjectActivityEvent } from '../types';

export interface GlobalActivityItem extends ProjectActivityEvent {
  projectId: string;
  projectTitle: string;
}

export const MOCK_GLOBAL_ACTIVITIES: GlobalActivityItem[] = [
  {
    id: 'g-act-1',
    projectId: 'opentrace',
    projectTitle: 'OpenTrace',
    type: 'MILESTONE_SUBMITTED',
    titleVi: 'Nộp bằng chứng Cột mốc 2',
    description: 'Founder đã gửi báo cáo nghiệm thu Web3 Client & SDK để cộng đồng mở cuộc bỏ phiếu thẩm định.',
    timestamp: 'Vừa xong (10 phút trước)',
    txHash: '0x321a48ff980164c398df903728fce1829da49302194bcf93019da8214fa70392',
    actorAddress: '0x3F82CeB4B830aE98bB26CBE95267E16f1F0A87a2',
    status: 'CONFIRMED'
  },
  {
    id: 'g-act-2',
    projectId: 'zk-id-vault',
    projectTitle: 'ZeroKnowledge Identity Vault',
    type: 'CONTRIBUTION_RECEIVED',
    titleVi: 'Đóng góp vốn mới',
    description: 'Người ủng hộ đã khóa 1,200 Mock USDC vào hợp đồng ký quỹ escrow.',
    timestamp: '32 phút trước',
    txHash: '0x4910283019284019284910283019284019284910283019284019284910283019',
    actorAddress: '0x7B14028301928401928401928401928401928401',
    amountUSDC: 1200,
    status: 'CONFIRMED'
  },
  {
    id: 'g-act-3',
    projectId: 'aurora-gas-profiler',
    projectTitle: 'Aurora Layer 2 Gas Profiler',
    type: 'VOTE_CAST',
    titleVi: 'Bỏ phiếu thông qua Cột mốc 2',
    description: 'Ví 0x8a92...31c2 đã bỏ phiếu ĐỒNG Ý với tỷ trọng 800 Mock USDC.',
    timestamp: '2 giờ trước',
    txHash: '0x6618293019284019284019284019284019284019284019284019284019284019',
    actorAddress: '0x8a923849102830192840192840192840192831c2',
    amountUSDC: 800,
    status: 'CONFIRMED'
  },
  {
    id: 'g-act-4',
    projectId: 'peer-tutor-guild',
    projectTitle: 'Decentralized Peer Tutor Guild',
    type: 'REFUND_CLAIMED',
    titleVi: 'Nhận hoàn tiền Escrow',
    description: 'Người tham gia đã rút 240 Mock USDC hoàn trả do dự án kết thúc sớm.',
    timestamp: '5 giờ trước',
    txHash: '0x8818293019284019284019284019284019284019284019284019284019284019',
    actorAddress: '0x19D4e2b82C317187c3e5C0b784E07b87e24820A7',
    amountUSDC: 240,
    status: 'CONFIRMED'
  },
  {
    id: 'g-act-5',
    projectId: 'desci-water-grid',
    projectTitle: 'DeSci Water Sensor Network',
    type: 'FUNDS_RELEASED',
    titleVi: 'Giải ngân cột mốc thành công',
    description: 'Smart contract đã tự động giải ngân 7,500 Mock USDC cho đội ngũ sau khi hoàn tất cột mốc 1.',
    timestamp: '1 ngày trước',
    txHash: '0x4918230918230918230918230918230918230918230918230918230918230918',
    actorAddress: '0x7129038291029384019284019284019284019284',
    amountUSDC: 7500,
    status: 'CONFIRMED'
  },
  {
    id: 'g-act-6',
    projectId: 'opentrace',
    projectTitle: 'OpenTrace',
    type: 'PROJECT_CREATED',
    titleVi: 'Khởi tạo chiến dịch mới',
    description: 'Hợp đồng thông minh Escrow của OpenTrace đã được triển khai trên Sepolia Testnet.',
    timestamp: '3 ngày trước',
    txHash: '0x1840294719284019284910283019284019284910283019284019284910283019',
    actorAddress: '0x3F82CeB4B830aE98bB26CBE95267E16f1F0A87a2',
    status: 'CONFIRMED'
  }
];
