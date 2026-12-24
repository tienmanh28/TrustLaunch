import {ActionIcon} from '../../components/ui/ActionIcon';
import {useId, type ReactNode} from 'react';
import {useGuidedMode} from './GuidedMode';
import {glossary, glossaryEntry, type GlossaryKey} from '../../components/ui/glossary';
// Beginner panels show the original 19 terms in their original order; text comes from the shared glossary.
const BEGINNER_KEYS = ['approve', 'escrow', 'stake', 'collateral', 'reviewer', 'evidence', 'evidence-hash', 'cid', 'ipfs', 'slash',
  'timeout', 'refundable', 'milestone', 'reward', 'wallet', 'network', 'gas', 'transaction-hash', 'smart-contract'] as const satisfies readonly GlossaryKey[];
type BeginnerTerm = Extract<(typeof glossary)[number], {key: (typeof BEGINNER_KEYS)[number]}>['term'];
export const beginnerGlossary = Object.fromEntries(BEGINNER_KEYS.map(key => {
  const entry = glossaryEntry(key);
  return [entry.term, entry.explain];
})) as Record<BeginnerTerm, string>;
export function BeginnerTooltip({term}: {term: keyof typeof beginnerGlossary}) {
  const id = useId();
  return <details className="beginner-tooltip"><summary aria-controls={id} className="tl-action tl-action--disclosure">{term} · Giải thích</summary><p id={id}>{beginnerGlossary[term]}</p></details>;
}
export function StepProgress({current, total, label}: {current: number; total: number; label: string}) {
  return <section className="step-progress" aria-label="Tiến độ"><p>Bước {current} / {total}</p><progress value={current} max={total} aria-label={label}/><p>{label}</p></section>;
}
export type ActionGuide = {task: string; money: string; next: string; risk?: string};
export function ActionExplanation({task, money, next, risk}: ActionGuide) {
  return <section className="action-explanation" aria-label="Giải thích thao tác"><dl>
    <div><dt>Bạn sắp làm gì?</dt><dd>{task}</dd></div>
    <div><dt>Tiền có di chuyển không?</dt><dd>{money}</dd></div>
    <div><dt>Bạn có phải ký giao dịch không?</dt><dd>Có. Ví sẽ yêu cầu xác nhận một giao dịch; phí gas tính riêng.</dd></div>
    <div><dt>Sau bước này điều gì xảy ra?</dt><dd>{next}</dd></div>
  </dl>{risk && <p className="risk-notice">{risk}</p>}<p>Chỉ tiếp tục khi đúng ví và mạng. Giao dịch đã xác nhận không có nút hoàn tác.</p></section>;
}
export function AdvancedDetails({children}: {children: ReactNode}) {
  const {advanced} = useGuidedMode();
  return <details className="advanced-details" open={advanced}><summary className="tl-action tl-action--disclosure">Chi tiết Web3</summary>{children}</details>;
}
export function NextStepCard({title, children}: {title: string; children: ReactNode}) {
  return <aside className="guided-card next-step-card"><p className="section-eyebrow">BƯỚC TIẾP THEO</p><h2>{title}</h2>{children}</aside>;
}
export function DataStateGuide({state, detail, onRetry}: {state: 'loading' | 'empty' | 'error' | 'stale'; detail?: string; onRetry?: () => void}) {
  const copy = {loading:'Đang đọc và kiểm tra dữ liệu. Chưa thể kết luận danh sách trống.',empty:'Hiện chưa có dữ liệu phù hợp cho ví này.',error:'Chưa đọc được dữ liệu. Đây không phải là kết quả danh sách trống.',stale:'Dữ liệu trước đó đang được kiểm tra lại. Thao tác tài chính tạm khóa.'};
  return <section className="guided-card" role={state === 'error' ? 'alert' : 'status'} aria-label="Trạng thái dữ liệu"><p>{copy[state]}</p>{detail && <p>{detail}</p>}{onRetry && <button type="button" onClick={onRetry} className="tl-action tl-action--utility tl-action--refresh"><ActionIcon kind="refresh"/>Đọc lại dữ liệu</button>}</section>;
}
export function recoveryMessage(error: string) {
  if (/^Không đọc được dữ liệu từ máy chủ RPC/.test(error)) return error;
  if (/429|rate limit|too many/i.test(error)) return 'Dịch vụ đọc dữ liệu đang quá tải. Chờ một chút rồi đọc lại; không gửi lại giao dịch để thử khắc phục.';
  if (/wrong.*network|chain|mạng khác/i.test(error)) return 'Bạn đang ở mạng khác hoặc chưa xác minh được mạng. Hãy chuyển sang mạng của dự án rồi đọc lại.';
  if (/reject|denied|hủy|từ chối yêu cầu/i.test(error)) return 'Bạn đã hủy yêu cầu trong ví. Nếu đã có mã giao dịch, kiểm tra receipt trước khi gửi lại.';
  if (/insufficient|không đủ/i.test(error)) return 'Kiểm tra số dư mUSDC, khoản bảo đảm khả dụng và phí gas của ví trước khi thử lại.';
  return 'Chưa hoàn tất thao tác. Đọc lại trạng thái; nếu có mã giao dịch, kiểm tra receipt trước khi gửi lại.';
}

export function BeginnerGlossary() {
  return <details className="beginner-glossary"><summary className="tl-action tl-action--disclosure">Giải thích thuật ngữ Web3</summary>{(Object.keys(beginnerGlossary) as (keyof typeof beginnerGlossary)[]).map(term=><BeginnerTooltip key={term} term={term}/>)}</details>;
}
