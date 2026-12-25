import {useId} from 'react';
import {TERMS_CHANGED, usePrepared} from './usePrepared';
import type {Address} from 'viem';
import {budgetCloseReasons, budgetRefundReasons, financialLabels, type FinancialAction} from '../../blockchain/financialClaims';
import {sameAddress, type ProjectReviewSnapshot} from '../../blockchain/reviewModel';
import {musdc, type ReviewerAction, type ReviewerSnapshot} from '../../blockchain/reviewerModel';
import {ReviewConfirmation} from './ReviewConfirmation';
import {Term} from '../../components/ui/Term';
import {messages} from '../../i18n';

const t = () => messages('sepolia').financialClaimCards;
const card = 'space-y-3 rounded-2xl border p-5 min-w-0';
const button = 'min-h-11 w-full rounded-lg bg-teal-700 px-4 py-2 text-white disabled:opacity-50';
type Controls = {blocked: boolean; updating?: boolean; execute: (action: ReviewerAction) => Promise<void>};
function ClaimControl({action, account, blocked, updating = false, execute, reason = ''}: Controls & {action: FinancialAction; account: Address; reason?: string}) {
  const reasonId = useId();
  const projectId = 'projectId' in action ? action.projectId : undefined;
  const {prepared, prepare, close, changed} = usePrepared<FinancialAction>(`${account}:${action.amount}:${action.kind}:${projectId}:${reason}`);
  const label = financialLabels[action.kind];
  const description = action.kind === 'claimRewards' ? t().rewardsSource : action.kind === 'claimSlashCredit' ? t().compensationSource : t().unusedBudgetSource;
  return <><button className={`tl-action tl-action--primary ${button}`} aria-describedby={reason ? reasonId : undefined} disabled={blocked && !updating || !!reason} onClick={() => prepare(action)}>{label}</button>
    {reason && <p id={reasonId}>{reason}</p>}{changed && <p role="alert">{TERMS_CHANGED}</p>}
    <ReviewConfirmation intent={prepared} wallet={account} blocked={blocked} updating={updating} isOpen={!!prepared} onClose={close} title={label}>
      <div className="space-y-3 break-words">
        <p>{action.kind === 'closeProjectBudget' ? t().closeBudgetSummary(musdc(action.amount)) : t().claimSummary(musdc(action.amount), description)}</p>
        <p className="break-all">{t().receivingWallet(account)}</p>
        {projectId ? <p className="break-all">{t().project(projectId)}</p> : <p>{t().allProjectsCredit}</p>}
        <p>{t().noApprovalNeeded}</p>
        <button className={`tl-action tl-action--primary ${button}`} disabled={blocked || !!reason} onClick={() => {const value = prepared; close(); if (value) void execute(value);}}>{t().confirm(label)}</button>
      </div>
    </ReviewConfirmation></>;
}
export function ReviewerRewardCard({snapshot: s, ...controls}: Controls & {snapshot?: ReviewerSnapshot}) {
  return <section className={card} aria-label={t().rewardsLabel}><h2 className="text-lg font-semibold">{t().rewardsTitle}</h2>
    <p>{t().rewardsScope}</p>
    <p className="break-words text-2xl font-semibold">{s?.rewardAvailable === undefined ? t().unread : musdc(s.rewardAvailable)}</p>
    {s && <p>{t().walletBalance(musdc(s.balance))}</p>}
    <p>{t().rewardRule(x => <Term termKey="reward">{x}</Term>, x => <Term termKey="timeout">{x}</Term>)}</p>
    {s && <ClaimControl {...controls} account={s.account} action={{kind:'claimRewards', amount:s.rewardAvailable ?? 0n}} reason={s.rewardAvailable === undefined ? t().rewardsUnread : s.rewardAvailable === 0n ? t().noRewards : ''}/>}
    <p className="text-sm">{t().rewardsPastNote}</p>
  </section>;
}
export function CompensationCard({snapshot: s, ...controls}: Controls & {snapshot: ReviewerSnapshot}) {
  return <section className={card} aria-label={t().compensationTitle}><h2 className="text-lg font-semibold">{t().compensationTitle}</h2>
    <p>{t().compensationScope}</p>
    <p className="break-words text-2xl font-semibold">{s.compensationAvailable === undefined ? t().unread : musdc(s.compensationAvailable)}</p>
    <p>{t().creatorWalletBalance(musdc(s.balance))}</p>
    <p>{t().compensationWhy}</p>
    <ClaimControl {...controls} account={s.account} action={{kind:'claimSlashCredit', amount:s.compensationAvailable ?? 0n}} reason={s.compensationAvailable === undefined ? t().compensationUnread : s.compensationAvailable === 0n ? t().noCompensation : ''}/>
  </section>;
}
export function ProjectBudgetCard({snapshot: s, account, ...controls}: Controls & {snapshot: ProjectReviewSnapshot; account?: Address}) {
  const closeReasons = budgetCloseReasons(s), refundReasons = budgetRefundReasons(s, account);
  return <section className={card} aria-label={t().budgetTitle}><h2 className="text-lg font-semibold">{t().budgetTitle}</h2>
    <dl className="space-y-2"><div><dt>{t().budgetFunded}</dt><dd className="text-xl font-semibold">{s.reviewerBudgetFunded === undefined ? t().unread : musdc(s.reviewerBudgetFunded)}</dd></div>
      <div><dt>{t().budgetAvailable}</dt><dd>{musdc(s.project.available)}</dd></div>
      <div><dt>{t().budgetReserved}</dt><dd>{musdc(s.project.reserved)}</dd></div>
      <div><dt>{t().budgetRefundable}</dt><dd className="text-2xl font-semibold">{musdc(s.project.refundable)}</dd></div></dl>
    {s.account && sameAddress(account, s.creator) && sameAddress(account, s.account.account) && <p>{t().creatorBalance(musdc(s.account.balance))}</p>}
    <details className="break-all"><summary className="tl-action tl-action--disclosure">{t().budgetTechnical}</summary><p>Block {s.blockNumber.toString()} · {s.blockHash}</p><p>{t().budgetRaw(s.project.available.toString(), s.project.reserved.toString(), s.project.refundable.toString())}</p></details>
    <p>{t().budgetSeparate}</p>
    <p>{s.project.closed ? t().budgetClosed : closeReasons.join(' ') || t().budgetNeedsClose}</p>
    {account && sameAddress(account, s.creator) && (s.project.closed ? <ClaimControl {...controls} account={account} action={{kind:'claimProjectRefund', projectId:s.projectId, amount:s.project.refundable}} reason={refundReasons.join(' ')}/> : <ClaimControl {...controls} account={account} action={{kind:'closeProjectBudget', projectId:s.projectId, amount:s.project.available}} reason={closeReasons.join(' ')}/>)}
    {account && sameAddress(account, s.creator) && s.account && sameAddress(account, s.account.account) && <CompensationCard {...controls} snapshot={s.account}/>}
  </section>;
}
