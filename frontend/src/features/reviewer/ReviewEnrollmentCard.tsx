import {TERMS_CHANGED, usePrepared} from './usePrepared';
import type {Address} from 'viem';
import {enrollmentReasons, sameAddress, type ProjectReviewSnapshot, type ReviewAction} from '../../blockchain/reviewModel';
import {formatPeriod} from '../../utils/duration';
import {musdc} from '../../blockchain/reviewerModel';
import {ReviewConfirmation} from './ReviewConfirmation';
import {Term} from '../../components/ui/Term';
import {messages} from '../../i18n';

const t = () => messages('sepolia').reviewEnrollmentCard;
export function ReviewEnrollmentCard({snapshot: s, account, blocked, updating = false, execute}: {snapshot: ProjectReviewSnapshot; account?: Address; blocked: boolean; updating?: boolean; execute: (a: ReviewAction) => Promise<void>}) {
  const budget = s.reviewerBudgetFunded ?? 0n, approve = (s.coordinatorAllowance ?? 0n) < budget;
  const reasons = enrollmentReasons(s, account, approve);
  const {prepared: confirm, prepare, close, changed} = usePrepared<true>(`${account}:${approve}:${budget}:${reasons.length > 0}`);
  if (!s.supported) return null;
  const label = approve ? t().approveBudget : t().register;
  return <section className="space-y-3 rounded-xl border p-4" aria-label={t().sectionLabel}>
    <h3 className="font-semibold">{t().title}</h3>
    <p role="status">{s.project.exists ? t().registered : t().notRegistered}</p>
    <p>{t().periods(formatPeriod(s.reviewPeriod ?? 0n), formatPeriod(s.retryPeriod ?? 0n))}</p>
    <p>{t().requiredBudget(musdc(budget), String(budget / 20_000_000n))}</p>
    {!s.project.exists && <><p>{t().transferAmount(musdc(budget), account ? musdc(s.coordinatorAllowance ?? 0n) : t().connectToRead)}</p>
      <p>{t().fourTransactions(x => <Term termKey="approve">{x}</Term>, <Term termKey="coordinator"/>)}</p>
      {sameAddress(account, s.creator) && <><div id="enrollment-reasons">{reasons.map(r => <p key={r}>{r}</p>)}</div><button className="tl-action tl-action--primary min-h-11 rounded-lg bg-teal-700 px-4 text-white disabled:opacity-50" disabled={blocked && !updating || !!reasons.length} aria-describedby="enrollment-reasons" onClick={() => prepare(true)}>{label}</button>{changed && <p role="alert">{TERMS_CHANGED}</p>}</>}
    </>}
    <ReviewConfirmation wallet={account} blocked={blocked} updating={updating} intent={{kind: approve ? 'approveReviewBudget' : 'registerProject', projectId:s.projectId, amount:budget}} isOpen={!!confirm} title={label} onClose={close} footer={<button className="tl-action tl-action--primary min-h-11 rounded-lg bg-teal-700 px-4 text-white" disabled={blocked || !!reasons.length} onClick={() => {close(); void execute({kind: approve ? 'approveReviewBudget' : 'registerProject', projectId: s.projectId, amount: budget});}}>{label}</button>}>
      <p className="break-all">{t().projectCreator(s.projectId, s.creator)}</p><p>{approve ? t().approveSummary : t().registerSummary} {musdc(budget)}</p><p>{t().windowsReread(formatPeriod(s.reviewPeriod ?? 0n), formatPeriod(s.retryPeriod ?? 0n))}</p>
    </ReviewConfirmation>
  </section>;
}
