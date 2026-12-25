import type {ReactNode} from 'react';

export default {
  label: 'Hướng dẫn dự án',
  role: (part: ReactNode, part2: ReactNode) => <>Vai trò của ví: <strong>{part}</strong> · {part2}</>,
  viewer: 'Khách xem',
  notConnected: 'Chưa kết nối ví',
  refundsOpen: 'Dự án đã mở hoàn tiền cho contributor.',
  fundingDeadline: 'Hạn huy động: ',
  activationDeadline: 'Hạn kích hoạt: ',
  milestoneDeadline: (currentMilestoneId: ReactNode, count: ReactNode) => <>Milestone {currentMilestoneId} / {count} · Hạn: </>,
  nextStep: 'BƯỚC TIẾP THEO',
  follow: 'Theo dõi trạng thái dự án',
  verifying: 'Đang xác minh trạng thái và ví. Thao tác tài chính tạm khóa.',
  stateCode: (projectState: ReactNode, currentMilestoneId: ReactNode) => <>Mã trạng thái dự án: {projectState} · Milestone ID: {currentMilestoneId}</>,
  protectionQuestion: 'Điều gì bảo vệ khoản đóng góp?',
  protection: 'Tiền được giữ trong escrow và giải ngân theo milestone. Dấu vân tay bằng chứng và quyết định được ghi trên chain để đối chiếu. Hoàn tiền chỉ khả dụng khi hợp đồng chuyển dự án sang trạng thái hoàn tiền; dự án vẫn có rủi ro thực hiện.',
};
