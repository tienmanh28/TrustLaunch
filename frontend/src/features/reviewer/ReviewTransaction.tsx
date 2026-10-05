import {useState} from 'react';
import type {Hash} from 'viem';
import {financialLabels, isFinancialAction} from '../../blockchain/financialClaims';
import {musdc} from '../../blockchain/reviewerModel';
import {explorerTransaction} from '../../blockchain/config';
import type {useReviewerAccount} from './useReviewerAccount';
export function TransactionHash({hash}: {hash: Hash}) {
  const [copy, setCopy] = useState('');
  return <div className="min-w-0"><a className="block truncate underline" title={hash} aria-label={`Transaction hash ${hash}`} href={explorerTransaction(hash)} target="_blank" rel="noreferrer">{hash}</a><button className="min-h-11 underline" onClick={() => void navigator.clipboard.writeText(hash).then(() => setCopy('Đã sao chép hash')).catch(() => setCopy('Chưa sao chép được hash.'))}>Sao chép hash giao dịch</button><p role="status">{copy}</p></div>;
}
export function ReviewTransaction({state}: {state: ReturnType<typeof useReviewerAccount>}) {
  const {tx} = state;
  const phases: Record<string, string> = {preparing: 'Preparing — Đang kiểm tra chain', awaiting_signature: 'Wallet confirmation — Xác nhận trong ví', pending: 'Submitted → Confirming — Đã gửi, đang xác nhận', confirmed: 'Confirmed — Đã xác nhận', confirmation_unknown: 'Chưa xác định được trạng thái xác nhận', reverted: 'Không hoàn tất / giao dịch đã hoàn tác', user_rejected: 'Bạn đã từ chối yêu cầu trong ví', wrong_network: 'Ví đang ở mạng khác; chuyển sang Sepolia'};
  return <>{state.error && <p role="alert">{state.error}</p>}{tx.phase !== 'idle' && <section className="space-y-2 rounded-xl border p-4" aria-live="polite"><p>{phases[tx.phase]}</p><p className="break-all">{tx.action && isFinancialAction(tx.action) ? financialLabels[tx.action.kind] : tx.action?.kind}{tx.action && 'amount' in tx.action ? ` · ${musdc(tx.action.amount)}` : ''} · Ví gửi: {tx.sender} · Chain {tx.chainId}</p>
    {tx.hash && <><TransactionHash hash={tx.hash}/><button className="min-h-11 underline" disabled={state.busy} onClick={() => void state.recheck()}>Kiểm tra lại giao dịch</button></>}
    {tx.action && 'projectId' in tx.action && <p className="break-all">Dự án: {tx.action.projectId} · {isFinancialAction(tx.action) ? financialLabels[tx.action.kind] : tx.action.kind === 'proposeReview' ? `Milestone ID ${tx.action.milestoneId} · Ví reviewer ${tx.action.reviewer}` : tx.action.kind === 'acceptReview' ? `Lời mời ${tx.action.proposalId}` : `Milestone ID ${tx.action.snapshot.milestoneId} · Lần ${tx.action.snapshot.attempt} · ${tx.action.kind === 'settleTimeout' ? 'Timeout' : tx.action.approved ? 'Approve' : 'Reject'} · Review ${tx.action.reviewId} · Rationale ${tx.action.kind === 'recordDecision' ? tx.action.rationaleHash : 'Không áp dụng'}`}</p>}
    {tx.phase === 'confirmation_unknown' && <p>Kiểm tra hash trước khi gửi lại.</p>}</section>}{state.history.length > 1 && <details className="space-y-2 rounded-xl border p-4"><summary>Giao dịch trước đó trong phiên</summary>{state.history.map(item => <div key={item.hash} className="break-all"><p>{isFinancialAction(item.action) ? financialLabels[item.action.kind] : item.action.kind}{'amount' in item.action ? ` · ${musdc(item.action.amount)}` : ''} · Ví gửi: {item.sender}{'projectId' in item.action ? ` · Dự án ${item.action.projectId}` : ''}</p><TransactionHash hash={item.hash}/></div>)}</details>}{state.diagnostic && <details className="break-all"><summary>Thông tin kỹ thuật giao dịch</summary>{state.diagnostic}</details>}</>;
}
