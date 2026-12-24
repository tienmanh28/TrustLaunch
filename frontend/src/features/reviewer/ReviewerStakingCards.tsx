import {BeginnerTooltip} from '../guided/Guidance';
import {ReviewConfirmation} from './ReviewConfirmation';
import {useGuidedMode} from '../guided/GuidedMode';
import {useState} from 'react';
import {SendStatus} from '../../components/ui/SendStatus';
import {TERMS_CHANGED, usePrepared} from './usePrepared';
import {capacityReasons, musdc, parseStakeAmount, reviewerTime, type ReviewerAction, type ReviewerSnapshot} from '../../blockchain/reviewerModel';
import {formatWait} from '../../utils/duration';

const card = 'rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900';
const button = 'min-h-11 rounded-lg bg-teal-700 px-4 py-2 text-white disabled:opacity-50';
type Controls = {blocked: boolean; updating?: boolean; execute: (action: ReviewerAction) => Promise<void>};
function useStakingPreview(s: ReviewerSnapshot, terms: string, {blocked, updating, execute}: Controls) {
  const {prepared, prepare, close, changed} = usePrepared<ReviewerAction>(`${s.account}:${terms}`);
  const dialog = <>{changed && <p role="alert">{TERMS_CHANGED}</p>}<SendStatus blocked={blocked} updating={updating}/><ReviewConfirmation intent={prepared} wallet={s.account} blocked={blocked} updating={updating} isOpen={!!prepared} onClose={close} title="Kiểm tra thao tác bảo đảm" footer={<button className={`tl-action tl-action--primary ${button}`} disabled={blocked} onClick={()=>{const action=prepared;close();if(action && !blocked)void execute(action);}}>Tiếp tục đến ví</button>}><p>Stake khả dụng hiện tại: {musdc(s.available)} · Đang khóa: {musdc(s.locked)} · Số dư ví: {musdc(s.balance)}</p></ReviewConfirmation></>;
  return {prepare, dialog};
}
export function ReviewerStakingSummary({snapshot: s}: {snapshot: ReviewerSnapshot}) {
  const {advanced} = useGuidedMode();
  return <section className={card + ' staking-summary product-card'} aria-labelledby="staking-summary"><h2 id="staking-summary" className="text-lg font-semibold">{advanced ? 'Tổng quan stake' : 'Tài sản bảo đảm'}</h2>
    <dl className="mt-4 grid gap-4 sm:grid-cols-2">
      {Object.entries({'Tổng đang stake': musdc(s.principal), 'Có thể dùng': musdc(s.available),
        'Đang bảo đảm đánh giá': musdc(s.locked), 'Đang chờ rút': musdc(s.pending)}).map(([label, value]) =>
        <div key={label}><dt className="text-slate-500">{label}</dt><dd className="break-words text-xl font-semibold">{value}</dd></div>)}
    </dl><BeginnerTooltip term="Stake"/><BeginnerTooltip term="Collateral"/><p>Phần đang chờ rút không còn khả dụng. Chỉ giao dịch rút đến hạn mới chuyển token về ví.</p></section>;
}
export function ReviewerCapacityCard({snapshot: s}: {snapshot: ReviewerSnapshot}) {
  const {advanced} = useGuidedMode();
  return <section className={card + ' capacity-card'}><h2 className="text-lg font-semibold">{advanced ? 'Khả năng nhận nhiệm vụ' : 'Khả năng nhận nhiệm vụ'}</h2><div className="capacity-meter"><progress value={Number(s.active)} max={Math.max(1, Number(s.max))} aria-label="Đánh giá đang hoạt động trên giới hạn đồng thời"/><span>{s.active.toString()} / {s.max.toString()}</span></div>
    <p>Đánh giá đang hoạt động: {s.active.toString()} / {s.max.toString()}</p>
    <p className="text-xl font-semibold">Có thể nhận thêm {s.capacity.toString()} đánh giá</p>
    <p>{s.eligible ? 'Đủ điều kiện kinh tế để nhận đánh giá mới' : 'Chưa đủ điều kiện kinh tế để nhận đánh giá mới'}</p>
    {capacityReasons(s).map(reason => <p key={reason}>{reason}</p>)}
    <p className="mt-3 text-sm text-slate-500">Mỗi đánh giá cần {musdc(s.bond)} bảo đảm. Stake không chứng minh chất lượng hoặc tính độc lập của reviewer.</p>
  </section>;
}
function amountOrZero(input: string) {try {return parseStakeAmount(input);} catch {return 0n;}}
export function ReviewerStakeForm({snapshot: s, blocked, updating = false, execute}: Controls & {snapshot: ReviewerSnapshot}) {
  const [input, setInput] = useState('');
  const amount = amountOrZero(input);
  const approve = s.allowance < amount;
  const valid = amount > 0n && amount <= s.balance, locked = blocked && !updating;
  const preview = useStakingPreview(s, `${valid}:${approve}`, {blocked, updating, execute});
  const reason = !input ? 'Nhập số mUSDC lớn hơn 0.' : !amount ? 'Nhập số hợp lệ, tối đa 6 chữ số thập phân.' : amount > s.balance ? 'Số dư mUSDC không đủ' : '';
  return <section className={card}><h2 className="text-lg font-semibold">Stake mUSDC</h2>
    <p>Số dư: {musdc(s.balance)} · Quyền dùng: {musdc(s.allowance)}</p>
    <label className="mt-3 block" htmlFor="stake-amount">Số mUSDC muốn stake</label>
    <input id="stake-amount" className="my-2 min-h-11 w-full rounded-lg border p-3" inputMode="decimal" value={input} onChange={e => setInput(e.target.value)} aria-invalid={!valid} aria-describedby="stake-reason"/>
    <p id="stake-reason">{reason || (approve ? `Bước 1: cho phép dùng đúng ${musdc(amount)}. Cấp quyền chưa stake tiền; sau xác nhận, thực hiện bước 2.` : 'Bước 2: Stake mUSDC. Không cần cấp quyền thêm.')}</p>
    <button aria-describedby="stake-reason" className={`tl-action tl-action--primary ${button + ' mt-3'}`} disabled={locked || !valid} onClick={() => {try {const exact = parseStakeAmount(input); if (!locked && exact <= s.balance) preview.prepare({kind: s.allowance < exact ? 'approve' : 'stake', amount: exact});} catch {}}}>{approve ? '1. Cấp quyền mUSDC' : '2. Stake mUSDC'}</button>
    <p className="mt-2 text-sm">Có thể stake dưới {musdc(s.minimum)}; đây là ngưỡng nhận đánh giá, không phải mức nạp tối thiểu.</p>{preview.dialog}
  </section>;
}
export function ReviewerWithdrawalCard({snapshot: s, blocked, updating = false, execute}: Controls & {snapshot: ReviewerSnapshot}) {
  const [input, setInput] = useState('');
  const amount = amountOrZero(input);
  const mature = s.pending > 0n && s.timestamp >= s.readyAt, locked = blocked && !updating;
  const preview = useStakingPreview(s, `${s.pending}:${mature}:${amount <= s.available}`, {blocked, updating, execute});
  return <section className={card}><h2 className="text-lg font-semibold">Rút bảo đảm</h2>
    <p>Có thể yêu cầu rút: {musdc(s.available)}</p>
    <p>Thời gian chờ: {Number(s.delay / 3600n)} giờ. Khoản yêu cầu không thể dùng làm bảo đảm mới ngay lập tức; tiền chỉ ra khỏi hợp đồng khi rút đến hạn.</p>
    {s.pending > 0n ? <div className="mt-3 space-y-3">
      <p>Đang chờ rút: {musdc(s.pending)}</p>
      <p>Thời điểm yêu cầu: {reviewerTime(s.readyAt - s.delay)}</p>
      <p>Đến hạn: {reviewerTime(s.readyAt, 'up')}</p>
      <p id="withdraw-reason">{mature ? 'Đã đến hạn, có thể rút về ví.' : `Còn ${formatWait(s.readyAt - s.timestamp)} nữa. Đọc lại dữ liệu khi đến hạn.`}</p>
      <button className={`tl-action tl-action--primary ${button}`} disabled={locked} onClick={() => preview.prepare({kind: 'cancelWithdraw'})}>Hủy yêu cầu rút</button>
      <p>Hủy yêu cầu không chuyển token; yêu cầu mới sẽ chờ 48 giờ lại.</p>
      <button className={`tl-action tl-action--primary ${button}`} aria-describedby="withdraw-reason" disabled={locked || !mature} onClick={() => preview.prepare({kind: 'withdraw'})}>Rút về ví</button>
    </div> : <div className="mt-3">
      <label htmlFor="withdraw-amount">Số mUSDC yêu cầu rút</label>
      <input id="withdraw-amount" className="my-2 min-h-11 w-full rounded-lg border p-3" inputMode="decimal" value={input} onChange={e => setInput(e.target.value)} aria-invalid={amount <= 0n || amount > s.available} aria-describedby="request-reason"/>
      <p id="request-reason">{amount > s.available ? `Stake khả dụng không đủ: cần ${musdc(amount)}, hiện có ${musdc(s.available)}.` : !amount ? 'Nhập số mUSDC lớn hơn 0, tối đa 6 chữ số thập phân.' : `Sau yêu cầu còn ${musdc(s.available - amount)} khả dụng. Thời gian chờ tính từ block xác nhận.`}</p>
      <button className={`tl-action tl-action--primary ${button + ' mt-3'}`} disabled={locked || amount <= 0n || amount > s.available} onClick={() => {try {const exact = parseStakeAmount(input); if (!locked && exact <= s.available) preview.prepare({kind: 'requestWithdraw', amount: exact});} catch {}}}>Yêu cầu rút</button>
    </div>}{preview.dialog}
  </section>;
}
