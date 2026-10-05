import {explorerTransaction} from '../../blockchain/config';
import type {useReviewerAccount} from './useReviewerAccount';
export function ReviewTransaction({state}: {state: ReturnType<typeof useReviewerAccount>}) {
  const {tx} = state;
  const phases: Record<string, string> = {preparing: 'Preparing — Đang kiểm tra chain', awaiting_signature: 'Wallet confirmation — Xác nhận trong ví', pending: 'Submitted → Confirming — Đã gửi, đang xác nhận', confirmed: 'Confirmed — Đã xác nhận', confirmation_unknown: 'Chưa xác định được trạng thái xác nhận', reverted: 'Không hoàn tất / giao dịch đã hoàn tác', user_rejected: 'Bạn đã từ chối yêu cầu trong ví', wrong_network: 'Ví đang ở mạng khác; chuyển sang Sepolia'};
  return <>{state.error && <p role="alert">{state.error}</p>}{tx.phase !== 'idle' && <section className="space-y-2 rounded-xl border p-4" aria-live="polite"><p>{phases[tx.phase]}</p><p className="break-all">{tx.action?.kind} · Ví gửi: {tx.sender} · Chain {tx.chainId}</p>
    {tx.hash && <><a className="block break-all underline" href={explorerTransaction(tx.hash)}>{tx.hash}</a><button className="min-h-11 underline" disabled={state.busy} onClick={() => void state.recheck()}>Kiểm tra lại giao dịch</button></>}
    {tx.action && 'projectId' in tx.action && <p className="break-all">Dự án: {tx.action.projectId} · {tx.action.kind === 'proposeReview' ? `Milestone ID ${tx.action.milestoneId} · Ví reviewer ${tx.action.reviewer}` : tx.action.kind === 'acceptReview' ? `Lời mời ${tx.action.proposalId}` : `Milestone ID ${tx.action.snapshot.milestoneId} · Lần ${tx.action.snapshot.attempt} · ${tx.action.approved ? 'Approve' : 'Reject'} · Review ${tx.action.reviewId} · Rationale ${tx.action.rationaleHash}`}</p>}
    {tx.phase === 'confirmation_unknown' && <p>Kiểm tra hash trước khi gửi lại.</p>}</section>}{state.diagnostic && <details className="break-all"><summary>Thông tin kỹ thuật giao dịch</summary>{state.diagnostic}</details>}</>;
}
