import type {ReactNode} from 'react';

export default {
  simulation: 'Bản mô phỏng',
  noWallet: <><strong>MÔ PHỎNG</strong> Không cần ví, không có tiền thật.</>,
  simulatedTime: (time: ReactNode) => <>Giờ mô phỏng: {time}</>,
  startOver: 'Làm lại từ đầu',
  switchRole: 'Đổi vai trong cùng dự án',
};
