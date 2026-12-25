import {useId} from 'react';
import {SendStatus} from '../../components/ui/SendStatus';
import {TERMS_CHANGED, usePrepared} from './usePrepared';
import type {Address} from 'viem';
import {timeoutReasons, retryStatus, reviewStatus, type ProjectReviewSnapshot, type ReviewAction} from '../../blockchain/reviewModel';
import {musdc, reviewerTime} from '../../blockchain/reviewerModel';
import {ReviewConfirmation} from './ReviewConfirmation';
import {messages} from '../../i18n';

const t = () => messages('sepolia').reviewTimeoutCard;
export function ReviewTimeoutCard({snapshot: s, account, blocked, updating = false, execute}: {snapshot: ProjectReviewSnapshot; account?: Address; blocked: boolean; updating?: boolean; execute: (action: ReviewAction) => Promise<void>}) {
  const reasonId = useId();
  const reasons = timeoutReasons(s), identity = `${s.reviewId}:${s.review.state}:${s.review.snapshot.deadline}`;
  const {prepared, prepare, close, changed} = usePrepared<Extract<ReviewAction, {kind: 'settleTimeout'}>>(`${identity}:${account}:${reasons.length > 0}`);
  const overdue = s.review.state === 1 && s.timestamp > s.review.snapshot.deadline;
  return <section className="min-w-0 space-y-3 rounded-xl border p-4" aria-label={t().sectionLabel}>
    <h3 className="font-semibold">{t().title}</h3>
    {overdue && <p>{t().overdue}</p>}
    {overdue && s.milestone.rejectionCount >= s.review.snapshot.attempt && <p>{t().milestoneMoved}</p>}
    <ol className="space-y-3">{(s.attempts ?? []).map((a, i) => <li key={`${i}:${a.id}`} className="break-all">
      {t().attempt(i + 1, a.review.state === 0 ? t().notStarted : reviewStatus({...s, review: a.review}))}
      <details className="timeout-technical"><summary className="tl-action tl-action--disclosure">{t().attemptDetails}</summary><p className="font-mono" title={a.id}>{t().reviewId(a.id)}</p></details>{a.review.state !== 0 && <p>{t().reviewerDeadline(x => <span title={a.review.assignedReviewer}>{x}</span>, a.review.assignedReviewer.slice(0, 6), a.review.assignedReviewer.slice(-4), reviewerTime(a.review.snapshot.deadline))}</p>}
      {a.review.state === 4 && a.lock[2] === 2 && a.lock[3] && s.inactivitySlash !== undefined && <><p>{t().slashed(musdc(s.inactivitySlash))}</p><p>{t().missedDeadline}</p></>}
    </li>)}</ol>
    {s.creatorSlashCredit !== undefined && <p>{t().creatorCredit(musdc(s.creatorSlashCredit))}</p>}
    {retryStatus(s) && <p role="status">{retryStatus(s)}</p>}
    {s.milestone.state === 4 && s.milestone.retryDeadline !== undefined && <p>{t().resubmitDeadline(reviewerTime(s.milestone.retryDeadline))}</p>}
    {overdue && <><p>{t().anyWallet}</p><div id={reasonId}>{reasons.map(reason => <p key={reason}>{reason}</p>)}{!account && <p>{t().connectToProcess}</p>}<SendStatus blocked={blocked} updating={updating}/>{changed && <p role="alert">{TERMS_CHANGED}</p>}</div>
      <button className="tl-action tl-action--primary min-h-11 rounded-lg bg-teal-700 px-4 text-white disabled:opacity-50" aria-describedby={reasonId} disabled={!account || blocked && !updating || reasons.length > 0} onClick={() => prepare({kind: 'settleTimeout', projectId: s.projectId, reviewId: s.reviewId, snapshot: {...s.review.snapshot}})}>{t().process}</button></>}
    <ReviewConfirmation intent={prepared} wallet={account} blocked={blocked} updating={updating} isOpen={!!prepared} onClose={close} title={t().confirmTitle} footer={<button className="tl-action tl-action--primary min-h-11 rounded-lg bg-teal-700 px-4 text-white" disabled={blocked || reasons.length > 0} onClick={() => {const action = prepared; close(); if (action) void execute(action);}}>{t().confirm}</button>}>
      {prepared && <div className="space-y-3 break-all"><p>{t().confirmDetails(s.projectId, prepared.snapshot.milestoneId.toString(), prepared.snapshot.attempt, prepared.reviewId)}</p><p>Reviewer: {s.review.assignedReviewer}</p><p>{t().deadline(reviewerTime(prepared.snapshot.deadline))}</p><p>{t().consequences(s.inactivitySlash === undefined ? t().unread : musdc(s.inactivitySlash))}</p></div>}
    </ReviewConfirmation>
  </section>;
}
