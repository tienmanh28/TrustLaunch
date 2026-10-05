import {ReviewerRewardCard, CompensationCard} from '../../features/reviewer/FinancialClaimCards';
import {TransactionHash} from '../../features/reviewer/ReviewTransaction';
import {financialLabels, isFinancialAction} from '../../blockchain/financialClaims';
import {ReviewerInvitations} from '../../features/reviewer/ReviewerInvitations';
import {useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {explorerTransaction, readReviewerConfig} from '../../blockchain/config';
import {musdc} from '../../blockchain/reviewerModel';
import {ReviewerGateway} from '../../blockchain/reviewerGateway';
import {useReviewerAccount} from '../../features/reviewer/useReviewerAccount';
import {ReviewerCapacityCard, ReviewerStakeForm, ReviewerStakingSummary, ReviewerWithdrawalCard} from '../../features/reviewer/ReviewerStakingCards';

const phases: Record<string, string> = {idle: 'Idle', preparing: 'Preparing — Đang kiểm tra chain', awaiting_signature: 'Wallet confirmation — Xác nhận trong ví',
  pending: 'Submitted → Confirming — Đã gửi, đang xác nhận', confirmed: 'Confirmed — Đã xác nhận',
  reverted: 'Failed — Không hoàn tất / đã hoàn tác', user_rejected: 'Bạn đã từ chối yêu cầu trong ví',
  wrong_network: 'Ví đang ở mạng khác; chuyển sang Sepolia', confirmation_unknown: 'Confirmation status unknown — Chưa xác định được trạng thái xác nhận'};
export function SepoliaReviewerPage() {
  const config = useMemo(() => readReviewerConfig(), []);
  const gateway = useMemo(() => config ? new ReviewerGateway(config) : undefined, [config]);
  const state = useReviewerAccount(gateway);
  const [copy, setCopy] = useState('');
  const {wallet, snapshot, tx} = state;
  const account = wallet?.account;
  return <main className="mx-auto max-w-5xl space-y-5 px-4 py-8 text-slate-800 dark:text-slate-100">
    <h1 className="text-2xl font-bold">Reviewer dashboard · Sepolia testnet</h1>
    <Link className="text-teal-700 underline" to="/sepolia/dashboard">Portfolio</Link>
    <section className="rounded-2xl border p-5"><h2 className="text-lg font-semibold">Reviewer status</h2>
      <p>MockUSDC là token thử nghiệm, không phải USDC thật. Mỗi đánh giá cần 100 mUSDC bảo đảm; tối đa 4 đánh giá đồng thời.</p>
      {!config && <p role="status">Phase 3 chưa được cấu hình trên Sepolia. Chưa có deployment được chấp nhận; không thể đọc stake hoặc giao dịch.</p>}
      {!account && <p>Chế độ công khai, chỉ đọc. Kết nối ví để xem stake của bạn.</p>}
      {account && <><p>Ví: <span title={account}>{account.slice(0, 6)}…{account.slice(-4)}</span> · {wallet?.providerLabel}</p>
        <button className="min-h-11 text-teal-700" onClick={() => void navigator.clipboard.writeText(account).then(() => setCopy('Đã sao chép địa chỉ')).catch(() => setCopy('Chưa sao chép được địa chỉ; xem thông tin kỹ thuật.'))}>Sao chép địa chỉ ví</button><p role="status">{copy}</p>
        <p>Mạng: {wallet?.detectedChainId === config?.chainId ? config?.chainId === 31337 ? 'Anvil local (dev)' : 'Sepolia' : `Chain ${wallet?.detectedChainId} — Ví đang ở mạng khác; chuyển sang Sepolia`}</p></>}
      {!account && <button className="mt-3 min-h-11 rounded-lg bg-teal-700 px-4 text-white disabled:opacity-50" disabled={!gateway || state.busy} onClick={() => void state.connect()}>Kết nối ví / Connect wallet</button>}
      <button className="ml-3 min-h-11 text-teal-700 disabled:opacity-50" disabled={!gateway || state.loading || state.busy} onClick={() => void state.refresh()}>Đọc lại từ chain</button>
      {state.loading && <p role="status">Đang đọc lại stake…</p>}
      {snapshot && <p>Snapshot block {snapshot.blockNumber.toString()}{state.stale && ' · Dữ liệu trước đó, chưa xác minh mới; thao tác tạm khóa.'}</p>}
    </section>
    {state.error && <p role="alert" className="rounded-lg bg-rose-50 p-4 text-rose-800">{state.error}</p>}
    {tx.phase !== 'idle' && <section className="rounded-2xl border p-5" aria-live="polite"><p>{phases[tx.phase]}</p>
      <p className="break-all">Thao tác: {tx.action && isFinancialAction(tx.action) ? financialLabels[tx.action.kind] : tx.action?.kind}{tx.action && 'amount' in tx.action ? ` ${musdc(tx.action.amount)}` : ''} · Ví gửi: {tx.sender} · Chain {tx.chainId}</p>
      {tx.action?.kind === 'recordDecision' && <p className="break-all">{tx.action.approved ? 'Approve milestone' : 'Reject milestone'} · Dự án {tx.action.projectId} · Milestone ID {tx.action.snapshot.milestoneId.toString()} · Lần {tx.action.snapshot.attempt} · Rationale hash {tx.action.rationaleHash}</p>}
      {tx.hash && <><TransactionHash hash={tx.hash}/>
        <button className="min-h-11 text-teal-700" disabled={state.busy} onClick={() => void state.recheck()}>Kiểm tra lại giao dịch</button></>}
      {tx.phase === 'confirmation_unknown' && <p>Kiểm tra hash trước khi gửi lại. Không tự gửi lại giao dịch.</p>}
    </section>}
    {state.history.length > 1 && <details className="rounded-2xl border p-5"><summary>Giao dịch trước đó</summary>{state.history.map(item => <p key={item.hash} className="break-all">{isFinancialAction(item.action) ? financialLabels[item.action.kind] : item.action.kind}{'amount' in item.action ? ` ${musdc(item.action.amount)}` : ''}{'projectId' in item.action ? ` · Dự án ${item.action.projectId}` : ''} · {item.sender} · <a className="underline" href={explorerTransaction(item.hash)}>{item.hash}</a></p>)}</details>}
    {snapshot && <div key={snapshot.account} className="grid gap-5 md:grid-cols-2">
      <ReviewerStakingSummary snapshot={snapshot}/><ReviewerCapacityCard snapshot={snapshot}/>
      <ReviewerStakeForm snapshot={snapshot} blocked={state.blocked} execute={state.execute}/>
      <ReviewerWithdrawalCard snapshot={snapshot} blocked={state.blocked} execute={state.execute}/>
    </div>}
    <ReviewerInvitations gateway={gateway} state={state}/>
    <ReviewerRewardCard snapshot={snapshot} blocked={state.blocked} execute={state.execute}/>
    {snapshot && <CompensationCard snapshot={snapshot} blocked={state.blocked} execute={state.execute}/>}
    <details className="rounded-2xl border p-5"><summary className="cursor-pointer">Thông tin kỹ thuật</summary><dl className="mt-3 space-y-2 break-all">
      {Object.entries({'ReviewerStaking': config?.stakingAddress, 'ReviewCoordinator': config?.coordinatorAddress,
        'Token / approval spender': config ? `${config.mockUSDCAddress} / ${config.stakingAddress}` : undefined,
        'Ví kết nối': account, 'Chain ID': wallet?.detectedChainId, 'Snapshot block': snapshot?.blockNumber,
        'Snapshot hash': snapshot?.blockHash, 'Principal raw': snapshot?.principal, 'Locked raw': snapshot?.locked,
        'Pending raw': snapshot?.pending, 'Reward credit raw': snapshot?.rewardAvailable, 'Compensation credit raw': snapshot?.compensationAvailable, 'Tx hash': tx.hash, 'Lỗi': state.diagnostic}).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value?.toString() || 'Chưa có'}</dd></div>)}
    </dl></details>
  </main>;
}
