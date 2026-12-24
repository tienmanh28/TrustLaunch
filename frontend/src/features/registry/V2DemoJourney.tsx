import {CircleCheck, ExternalLink} from 'lucide-react';
import {explorerTransaction} from '../../blockchain/config';
import journey from './v2DemoJourney.json';
import './v2DemoJourney.css';

const WHO: Record<string, string> = {creator: 'Chủ dự án', reviewer: 'Người thẩm định', helper: 'Ví thứ ba'};
export const V2_DEMO_PROJECT = journey.projectId;
export const isV2Demo = (projectId?: string) => projectId?.toLowerCase() === V2_DEMO_PROJECT;

/**
 * The real transactions of the v2 demo project, in the order they happened. Saved data: every row was read back from
 * finalized blocks through two RPC providers (docs/evidence/v2-deploy-20261223), so it stays readable when Sepolia is not.
 */
export function V2DemoJourney() {
  return <section id="hanh-trinh" className="v2-journey" aria-labelledby="v2-journey-title">
    <h2 id="v2-journey-title"><CircleCheck size={22} aria-hidden="true"/>Đã hoàn thành: {journey.steps.length} giao dịch thật</h2>
    <p>Đây là dữ liệu lưu, đã đối chiếu với Sepolia tới block {journey.checkedAtBlock}. Bấm từng dòng để tự kiểm tra trên Etherscan.</p>
    <ol>{journey.steps.map(({who, title, change, tx, block}, index) => <li key={tx} data-who={who}>
      <span className="v2-journey-number" aria-hidden="true">{index + 1}</span>
      <div><strong>{title}</strong><span className="v2-journey-who">{WHO[who]}</span><p>{change}</p>
        <a className="tl-link tl-link--inline" href={explorerTransaction(tx as `0x${string}`)} target="_blank" rel="noreferrer" aria-label={`Xem giao dịch ${index + 1}, ${title}, trên Etherscan (mở tab mới)`}>{tx.slice(0, 10)}…{tx.slice(-6)} · block {block} <ExternalLink size={14} aria-hidden="true"/></a></div>
    </li>)}</ol>
    <p>Trung thực: đây là mạng thử với token thử, hợp đồng chưa được audit độc lập, và cả ba ví đều do cùng một người giữ. Dự án này cho thấy quy tắc chạy đúng, không cho thấy có ba bên độc lập.</p>
  </section>;
}
