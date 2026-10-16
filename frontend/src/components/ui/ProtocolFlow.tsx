import {useGuidedMode} from '../../features/guided/GuidedMode';
import {Coins, FileCheck2, ShieldCheck, ArrowUpRight} from 'lucide-react';
export function ProtocolFlow() {
  const {advanced} = useGuidedMode();
  const steps = [
    {icon: Coins, title: 'Gọi vốn', body: 'Đóng góp được giữ trong escrow theo điều khoản dự án.', state: 'Funding → Active'},
    {icon: FileCheck2, title: 'Thực hiện cột mốc', body: 'Creator nộp bằng chứng hoàn thành milestone; dấu vân tay được ghi on-chain.', state: 'Submitted'},
    {icon: ShieldCheck, title: 'Xác minh', body: 'Reviewer đánh giá theo tiêu chí. Phase 3 có khoản bảo đảm cho hạn quyết định; không bảo đảm chất lượng hoặc độc lập danh tính.', state: 'Review → Decision'},
    {icon: ArrowUpRight, title: 'Giải ngân hoặc hoàn vốn', body: 'Cột mốc được duyệt và hoàn tất tạo khoản giải ngân; Creator rút bằng giao dịch riêng. Hoàn vốn chỉ mở theo điều kiện dự án và quỹ còn lại.', state: 'Approved → Released → Withdrawal / Refund'},
  ];
  return <div className="protocol-flow" aria-label="Quy trình protocol minh họa, không phải trạng thái một dự án">{steps.map(({icon: Icon,title,body,state},i) => <div className="flow-stage" key={title}><div className="flow-node"><Icon size={24} aria-hidden="true"/><span>0{i+1}</span></div><h3>{title}</h3><p>{body}</p>{advanced && <small>{state}</small>}</div>)}</div>;
}
