import {BeginnerTooltip} from '../guided/Guidance';
import {ReviewConfirmation} from './ReviewConfirmation';
import {useGuidedMode} from '../guided/GuidedMode';
import {useState} from 'react';
import {SendStatus} from '../../components/ui/SendStatus';
import {TERMS_CHANGED, usePrepared} from './usePrepared';
import {capacityReasons, musdc, parseStakeAmount, reviewerTime, type ReviewerAction, type ReviewerSnapshot} from '../../blockchain/reviewerModel';
import {formatWait} from '../../utils/duration';
import {messages} from '../../i18n';

const t = () => messages('sepolia').reviewerStakingCards;

const card = 'rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900';
const button = 'min-h-11 rounded-lg bg-teal-700 px-4 py-2 text-white disabled:opacity-50';
type Controls = {blocked: boolean; updating?: boolean; execute: (action: ReviewerAction) => Promise<void>};
function useStakingPreview(s: ReviewerSnapshot, terms: string, {blocked, updating, execute}: Controls) {
  const {prepared, prepare, close, changed} = usePrepared<ReviewerAction>(`${s.account}:${terms}`);
  const dialog = <>{changed && <p role="alert">{TERMS_CHANGED}</p>}<SendStatus blocked={blocked} updating={updating}/><ReviewConfirmation intent={prepared} wallet={s.account} blocked={blocked} updating={updating} isOpen={!!prepared} onClose={close} title={t().previewTitle} footer={<button className={`tl-action tl-action--primary ${button}`} disabled={blocked} onClick={()=>{const action=prepared;close();if(action && !blocked)void execute(action);}}>{t().continueToWallet}</button>}><p>{t().currentBalances(musdc(s.available), musdc(s.locked), musdc(s.balance))}</p></ReviewConfirmation></>;
  return {prepare, dialog};
}
export function ReviewerStakingSummary({snapshot: s}: {snapshot: ReviewerSnapshot}) {
  const {advanced} = useGuidedMode();
  return <section className={card + ' staking-summary product-card'} aria-labelledby="staking-summary"><h2 id="staking-summary" className="text-lg font-semibold">{advanced ? t().summaryTitle : t().collateralTitle}</h2>
    <dl className="mt-4 grid gap-4 sm:grid-cols-2">
      {[[t().totalStaked, musdc(s.principal)], [t().available, musdc(s.available)],
        [t().lockedForReviews, musdc(s.locked)], [t().pendingWithdrawal, musdc(s.pending)]].map(([label, value]) =>
        <div key={label}><dt className="text-slate-500">{label}</dt><dd className="break-words text-xl font-semibold">{value}</dd></div>)}
    </dl><BeginnerTooltip term="Stake"/><BeginnerTooltip term="Collateral"/><p>{t().pendingNote}</p></section>;
}
export function ReviewerCapacityCard({snapshot: s}: {snapshot: ReviewerSnapshot}) {
  const {advanced} = useGuidedMode();
  return <section className={card + ' capacity-card'}><h2 className="text-lg font-semibold">{advanced ? t().capacityTitle : t().capacityTitle}</h2><div className="capacity-meter"><progress value={Number(s.active)} max={Math.max(1, Number(s.max))} aria-label={t().capacityMeter}/><span>{s.active.toString()} / {s.max.toString()}</span></div>
    <p>{t().activeReviews(s.active.toString(), s.max.toString())}</p>
    <p className="text-xl font-semibold">{t().capacity(s.capacity.toString())}</p>
    <p>{s.eligible ? t().eligible : t().notEligible}</p>
    {capacityReasons(s).map(reason => <p key={reason}>{reason}</p>)}
    <p className="mt-3 text-sm text-slate-500">{t().bondNote(musdc(s.bond))}</p>
  </section>;
}
function amountOrZero(input: string) {try {return parseStakeAmount(input);} catch {return 0n;}}
export function ReviewerStakeForm({snapshot: s, blocked, updating = false, execute}: Controls & {snapshot: ReviewerSnapshot}) {
  const [input, setInput] = useState('');
  const amount = amountOrZero(input);
  const approve = s.allowance < amount;
  const valid = amount > 0n && amount <= s.balance, locked = blocked && !updating;
  const preview = useStakingPreview(s, `${valid}:${approve}`, {blocked, updating, execute});
  const reason = !input ? t().enterAmount : !amount ? t().invalidAmount : amount > s.balance ? t().insufficientBalance : '';
  return <section className={card}><h2 className="text-lg font-semibold">Stake mUSDC</h2>
    <p>{t().balanceAllowance(musdc(s.balance), musdc(s.allowance))}</p>
    <label className="mt-3 block" htmlFor="stake-amount">{t().stakeAmount}</label>
    <input id="stake-amount" className="my-2 min-h-11 w-full rounded-lg border p-3" inputMode="decimal" value={input} onChange={e => setInput(e.target.value)} aria-invalid={!valid} aria-describedby="stake-reason"/>
    <p id="stake-reason">{reason || (approve ? t().approveStep(musdc(amount)) : t().stakeStep)}</p>
    <button aria-describedby="stake-reason" className={`tl-action tl-action--primary ${button + ' mt-3'}`} disabled={locked || !valid} onClick={() => {try {const exact = parseStakeAmount(input); if (!locked && exact <= s.balance) preview.prepare({kind: s.allowance < exact ? 'approve' : 'stake', amount: exact});} catch {}}}>{approve ? t().approveButton : '2. Stake mUSDC'}</button>
    <p className="mt-2 text-sm">{t().minimumNote(musdc(s.minimum))}</p>{preview.dialog}
  </section>;
}
export function ReviewerWithdrawalCard({snapshot: s, blocked, updating = false, execute}: Controls & {snapshot: ReviewerSnapshot}) {
  const [input, setInput] = useState('');
  const amount = amountOrZero(input);
  const mature = s.pending > 0n && s.timestamp >= s.readyAt, locked = blocked && !updating;
  const preview = useStakingPreview(s, `${s.pending}:${mature}:${amount <= s.available}`, {blocked, updating, execute});
  return <section className={card}><h2 className="text-lg font-semibold">{t().withdrawTitle}</h2>
    <p>{t().withdrawable(musdc(s.available))}</p>
    <p>{t().delayNote(Number(s.delay / 3600n))}</p>
    {s.pending > 0n ? <div className="mt-3 space-y-3">
      <p>{t().pendingAmount(musdc(s.pending))}</p>
      <p>{t().requestedAt(reviewerTime(s.readyAt - s.delay))}</p>
      <p>{t().dueAt(reviewerTime(s.readyAt, 'up'))}</p>
      <p id="withdraw-reason">{mature ? t().matured : t().timeLeft(formatWait(s.readyAt - s.timestamp))}</p>
      <button className={`tl-action tl-action--primary ${button}`} disabled={locked} onClick={() => preview.prepare({kind: 'cancelWithdraw'})}>{t().cancelRequest}</button>
      <p>{t().cancelNote}</p>
      <button className={`tl-action tl-action--primary ${button}`} aria-describedby="withdraw-reason" disabled={locked || !mature} onClick={() => preview.prepare({kind: 'withdraw'})}>{t().withdrawToWallet}</button>
    </div> : <div className="mt-3">
      <label htmlFor="withdraw-amount">{t().requestAmount}</label>
      <input id="withdraw-amount" className="my-2 min-h-11 w-full rounded-lg border p-3" inputMode="decimal" value={input} onChange={e => setInput(e.target.value)} aria-invalid={amount <= 0n || amount > s.available} aria-describedby="request-reason"/>
      <p id="request-reason">{amount > s.available ? t().insufficientStake(musdc(amount), musdc(s.available)) : !amount ? t().enterWithdrawAmount : t().afterRequest(musdc(s.available - amount))}</p>
      <button className={`tl-action tl-action--primary ${button + ' mt-3'}`} disabled={locked || amount <= 0n || amount > s.available} onClick={() => {try {const exact = parseStakeAmount(input); if (!locked && exact <= s.available) preview.prepare({kind: 'requestWithdraw', amount: exact});} catch {}}}>{t().requestWithdrawal}</button>
    </div>}{preview.dialog}
  </section>;
}
