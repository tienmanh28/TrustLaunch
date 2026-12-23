import {useGuidedMode} from '../../features/guided/GuidedMode';
import {Coins, FileCheck2, ShieldCheck, ArrowUpRight} from 'lucide-react';
export function ProtocolFlow() {
  const {advanced} = useGuidedMode();
  const steps = [
    {icon: Coins, title: 'Gọi vốn', body: 'Đóng góp được giữ trong escrow theo điều khoản dự án.', state: 'Đang gọi vốn → Đang thực hiện'},
    {icon: FileCheck2, title: 'Thực hiện cột mốc', body: 'Creator nộp bằng chứng hoàn thành milestone; dấu vân tay được ghi on-chain.', state: 'Đã nộp bằng chứng'},
    {icon: ShieldCheck, title: 'Xác minh', body: 'Reviewer đánh giá theo tiêu chí. Reviewer đặt khoản bảo đảm để giữ đúng hạn; điều đó không bảo đảm chất lượng hoặc độc lập danh tính.', state: 'Đánh giá → Quyết định'},
    {icon: ArrowUpRight, title: 'Giải ngân hoặc hoàn vốn', body: 'Cột mốc được duyệt và hoàn tất tạo khoản giải ngân; Creator rút bằng giao dịch riêng. Hoàn vốn chỉ mở theo điều kiện dự án và quỹ còn lại.', state: 'Đã duyệt → Đã giải ngân → Rút hoặc hoàn tiền'},
  ];
  return <div className="protocol-flow" aria-label="Quy trình protocol minh họa, không phải trạng thái một dự án">{steps.map(({icon: Icon,title,body,state},i) => <div className="flow-stage" key={title}><div className="flow-node"><Icon size={24} aria-hidden="true"/><span>0{i+1}</span></div><h3>{title}</h3><p>{body}</p>{advanced && <small>{state}</small>}</div>)}</div>;
}
