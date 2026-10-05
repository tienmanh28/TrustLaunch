import {useState} from 'react';
import {capacityReasons, musdc, parseStakeAmount, reviewerTime, type ReviewerAction, type ReviewerSnapshot} from '../../blockchain/reviewerModel';

const card = 'rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900';
const button = 'min-h-11 rounded-lg bg-teal-700 px-4 py-2 text-white disabled:opacity-50';
export function ReviewerStakingSummary({snapshot: s}: {snapshot: ReviewerSnapshot}) {
  return <section className={card} aria-labelledby="staking-summary"><h2 id="staking-summary" className="text-lg font-semibold">Staking summary</h2>
    <dl className="mt-4 grid gap-4 sm:grid-cols-2">
      {Object.entries({'Tổng đang stake': musdc(s.principal), 'Có thể dùng': musdc(s.available),
        'Đang bảo đảm đánh giá': musdc(s.locked), 'Đang chờ rút': musdc(s.pending)}).map(([label, value]) =>
        <div key={label}><dt className="text-slate-500">{label}</dt><dd className="break-words text-xl font-semibold">{value}</dd></div>)}
    </dl></section>;
}
export function ReviewerCapacityCard({snapshot: s}: {snapshot: ReviewerSnapshot}) {
  return <section className={card}><h2 className="text-lg font-semibold">Capacity</h2>
    <p>Đánh giá đang hoạt động: {s.active.toString()} / {s.max.toString()}</p>
    <p className="text-xl font-semibold">Có thể nhận thêm {s.capacity.toString()} đánh giá</p>
    <p>{s.eligible ? 'Đủ điều kiện kinh tế để nhận đánh giá mới' : 'Chưa đủ điều kiện kinh tế để nhận đánh giá mới'}</p>
    {capacityReasons(s).map(reason => <p key={reason}>{reason}</p>)}
    <p className="mt-3 text-sm text-slate-500">Mỗi đánh giá cần {musdc(s.bond)} bảo đảm. Stake không chứng minh chất lượng hoặc tính độc lập của reviewer.</p>
  </section>;
}
function amountOrZero(input: string) {try {return parseStakeAmount(input);} catch {return 0n;}}
export function ReviewerStakeForm({snapshot: s, blocked, execute}: {snapshot: ReviewerSnapshot; blocked: boolean; execute: (action: ReviewerAction) => Promise<void>}) {
  const [input, setInput] = useState('');
  const amount = amountOrZero(input);
  const approve = s.allowance < amount;
  const valid = amount > 0n && amount <= s.balance;
  const reason = !input ? 'Nhập số mUSDC lớn hơn 0.' : !amount ? 'Nhập số hợp lệ, tối đa 6 chữ số thập phân.' : amount > s.balance ? 'Số dư mUSDC không đủ' : '';
  return <section className={card}><h2 className="text-lg font-semibold">Stake mUSDC</h2>
    <p>Số dư: {musdc(s.balance)} · Quyền dùng: {musdc(s.allowance)}</p>
    <label className="mt-3 block" htmlFor="stake-amount">Số mUSDC muốn stake</label>
    <input id="stake-amount" className="my-2 min-h-11 w-full rounded-lg border p-3" inputMode="decimal" value={input} onChange={e => setInput(e.target.value)} aria-describedby="stake-reason" disabled={blocked}/>
    <p id="stake-reason">{reason || (approve ? `Bước 1: cho phép dùng đúng ${musdc(amount)}. Approval chưa stake tiền; sau xác nhận, thực hiện bước 2.` : 'Bước 2: Stake mUSDC. Không cần approval thêm.')}</p>
    <button className={button + ' mt-3'} disabled={blocked || !valid} onClick={() => void execute({kind: approve ? 'approve' : 'stake', amount})}>{approve ? '1. Approve mUSDC' : '2. Stake mUSDC'}</button>
    <p className="mt-2 text-sm">Có thể stake dưới {musdc(s.minimum)}; đây là ngưỡng nhận đánh giá, không phải mức nạp tối thiểu.</p>
  </section>;
}
export function ReviewerWithdrawalCard({snapshot: s, blocked, execute}: {snapshot: ReviewerSnapshot; blocked: boolean; execute: (action: ReviewerAction) => Promise<void>}) {
  const [input, setInput] = useState('');
  const amount = amountOrZero(input);
  const mature = s.pending > 0n && s.timestamp >= s.readyAt;
  return <section className={card}><h2 className="text-lg font-semibold">Withdrawal</h2>
    <p>Có thể yêu cầu rút: {musdc(s.available)}</p>
    <p>Thời gian chờ: {Number(s.delay / 3600n)} giờ (48h). Khoản yêu cầu không thể dùng làm bảo đảm mới ngay lập tức; tiền chỉ ra khỏi hợp đồng khi rút đến hạn.</p>
    {s.pending > 0n ? <div className="mt-3 space-y-3">
      <p>Đang chờ rút: {musdc(s.pending)}</p>
      <p>Thời điểm yêu cầu: {reviewerTime(s.readyAt - s.delay)}</p>
      <p>Đến hạn: {reviewerTime(s.readyAt)}</p>
      <p id="withdraw-reason">{mature ? 'Withdrawal ready — Đã đến hạn theo snapshot chain.' : `Available in ${((s.readyAt - s.timestamp + 59n) / 60n).toString()} phút theo snapshot chain. Đọc lại từ chain khi đến hạn.`}</p>
      <button className={button} disabled={blocked} onClick={() => void execute({kind: 'cancelWithdraw'})}>Cancel withdrawal</button>
      <p>Hủy yêu cầu không chuyển token; yêu cầu mới sẽ chờ 48 giờ lại.</p>
      <button className={button} aria-describedby="withdraw-reason" disabled={blocked || !mature} onClick={() => void execute({kind: 'withdraw'})}>Execute withdrawal</button>
    </div> : <div className="mt-3">
      <label htmlFor="withdraw-amount">Số mUSDC yêu cầu rút</label>
      <input id="withdraw-amount" className="my-2 min-h-11 w-full rounded-lg border p-3" inputMode="decimal" value={input} onChange={e => setInput(e.target.value)} disabled={blocked} aria-describedby="request-reason"/>
      <p id="request-reason">{amount > s.available ? `Stake khả dụng không đủ: cần ${musdc(amount)}, hiện có ${musdc(s.available)}.` : !amount ? 'Nhập số mUSDC lớn hơn 0, tối đa 6 chữ số thập phân.' : `Sau yêu cầu còn ${musdc(s.available - amount)} khả dụng. Delay bắt đầu từ block xác nhận.`}</p>
      <button className={button + ' mt-3'} disabled={blocked || amount <= 0n || amount > s.available} onClick={() => void execute({kind: 'requestWithdraw', amount})}>Request withdrawal</button>
    </div>}
  </section>;
}
