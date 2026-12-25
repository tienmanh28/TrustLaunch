import type {ReactNode} from 'react';
import type {Value} from '../../text';

export default {
  demoWallet: (founderAddress: ReactNode) => <>Ví demo <span className="font-mono">{founderAddress}</span></>,
  raised: 'Đã huy động',
  milestonesPaid: (count: ReactNode, count2: ReactNode) => <>{count} / {count2} cột mốc đã giải ngân</>,
  backers: (contributorsCount: ReactNode) => <>{contributorsCount} người góp</>,
  daysLeft: (daysRemaining: Value) => `Còn ${daysRemaining} ngày`,
  ended: 'Đã kết thúc',
  businessModel: 'Phân tích mô hình kinh doanh →',
  details: 'Xem chi tiết',
};
