import {writeClipboard} from '../../utils/clipboard';
import {ActionIcon} from '../../components/ui/ActionIcon';
import {useState} from 'react';
import type {Hash} from 'viem';
import {financialLabels, isFinancialAction} from '../../blockchain/financialClaims';
import {ACTION_LABELS, musdc} from '../../blockchain/reviewerModel';
import {explorerTransaction} from '../../blockchain/config';
import type {useReviewerAccount} from './useReviewerAccount';
import {messages} from '../../i18n';

const t = () => messages('sepolia').reviewTransaction;
export function TransactionHash({hash}: {hash: Hash}) {
  const [copy, setCopy] = useState('');
  return <div className="min-w-0 space-y-2"><a className="tl-action tl-action--inline tl-link tl-link--inline tl-link--external tl-link--external-mark block break-all" title={hash} aria-label={t().hashLabel(hash)} href={explorerTransaction(hash)} target="_blank" rel="noreferrer">{hash}</a><button className="tl-action tl-action--utility tl-action--copy min-h-11" onClick={() => void writeClipboard(hash).then(() => setCopy(t().hashCopied)).catch(() => setCopy(t().hashCopyFailed))}><ActionIcon kind="copy"/>{t().copyHash}</button><p role="status">{copy}</p></div>;
}
export function ReviewTransaction({state}: {state: ReturnType<typeof useReviewerAccount>}) {
  const {tx} = state;
  const phases: Record<string, string> = {preparing: t().preparing, awaiting_signature: t().awaitingSignature, pending: t().pending, confirmed: t().confirmed, submission_unknown: t().submissionUnknown, simulation_failed: t().simulationFailed, preparation_failed: t().preparationFailed, confirmation_unknown: t().confirmationUnknown, not_executed: t().notExecuted, reverted: t().reverted, user_rejected: t().userRejected, wrong_network: t().wrongNetwork};
  return <>{state.error && <p role="alert">{state.error}</p>}{tx.phase !== 'idle' && <section className="space-y-2 rounded-xl border p-4" aria-live="polite"><p>{phases[tx.phase]}</p>{tx.phase === 'confirmed' && <p role="status">{t().completed}</p>}<p className="break-all">{t().actionSummary(tx.action && isFinancialAction(tx.action) ? financialLabels[tx.action.kind] : tx.action && ACTION_LABELS[tx.action.kind], tx.action && 'amount' in tx.action ? ` · ${musdc(tx.action.amount)}` : '', tx.sender, tx.chainId)}</p>
    {tx.hash && <><TransactionHash hash={tx.hash}/><p>{t().keepHash}</p><button className="tl-action tl-action--utility tl-action--refresh min-h-11" disabled={state.busy} onClick={() => void state.recheck()}><ActionIcon kind="refresh"/>{t().recheck}</button></>}
    {tx.action && 'projectId' in tx.action && <p className="break-all">{t().project(tx.action.projectId, isFinancialAction(tx.action) ? financialLabels[tx.action.kind] : tx.action.kind === 'proposeReview' ? t().proposeDetails(tx.action.milestoneId, tx.action.reviewer) : 'amount' in tx.action ? musdc(tx.action.amount) : 'proposalId' in tx.action ? t().invitation(tx.action.proposalId) : t().decisionDetails(tx.action.snapshot.milestoneId, tx.action.snapshot.attempt, tx.action.kind === 'settleTimeout' ? t().overdue : tx.action.approved ? t().approve : t().reject, tx.action.reviewId, tx.action.kind === 'recordDecision' ? tx.action.rationaleHash : t().notApplicable))}</p>}
    {tx.phase === 'confirmation_unknown' && <p>{t().checkHash}</p>}</section>}{state.history.length > 1 && <details className="space-y-2 rounded-xl border p-4"><summary className="tl-action tl-action--disclosure">{t().earlier}</summary>{state.history.map(item => <div key={item.hash} className="break-all"><p>{t().historyItem(isFinancialAction(item.action) ? financialLabels[item.action.kind] : ACTION_LABELS[item.action.kind], 'amount' in item.action ? ` · ${musdc(item.action.amount)}` : '', item.sender, 'projectId' in item.action ? t().historyProject(item.action.projectId) : '')}</p><TransactionHash hash={item.hash}/></div>)}</details>}{state.diagnostic && <details className="break-all"><summary className="tl-action tl-action--disclosure">{t().technical}</summary>{state.diagnostic}</details>}</>;
}
