import {ReleaseScope, useRelease, useReleasePath} from '../../features/release/ReleaseContext';
import {ReleaseNotice, ReleaseSwitch} from '../../features/release/ReleaseNotice';
import {releaseInfo} from '../../blockchain/releases';
import {ReviewerTrustNotice} from '../../features/guided/ReviewerTrustNotice';
import {ActionIcon} from '../../components/ui/ActionIcon';
import {BeginnerGlossary,BeginnerTooltip, DataStateGuide, recoveryMessage} from '../../features/guided/Guidance';
import {ReviewerHistoryPanel} from '../../features/reviewer/ReviewerHistoryPanel';
import {useGuidedMode} from '../../features/guided/GuidedMode';
import {writeClipboard} from '../../utils/clipboard';
import {WalletAvatar} from '../../components/ui/WalletAvatar';
import {ReviewerRewardCard, CompensationCard} from '../../features/reviewer/FinancialClaimCards';
import {TransactionHash} from '../../features/reviewer/ReviewTransaction';
import {financialLabels, isFinancialAction} from '../../blockchain/financialClaims';
import {ReviewerInvitations} from '../../features/reviewer/ReviewerInvitations';
import {useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {explorerTransaction, readReviewerConfig} from '../../blockchain/config';
import {ACTION_LABELS, musdc} from '../../blockchain/reviewerModel';
import {ReviewerGateway} from '../../blockchain/reviewerGateway';
import {useReviewerAccount} from '../../features/reviewer/useReviewerAccount';
import {ReviewerCapacityCard, ReviewerStakeForm, ReviewerStakingSummary, ReviewerWithdrawalCard} from '../../features/reviewer/ReviewerStakingCards';

const phases: Record<string, string> = {idle: '', preparing: 'Đang kiểm tra trạng thái trên blockchain', awaiting_signature: 'Xác nhận trong ví',
  pending: 'Đã gửi, đang chờ xác nhận', confirmed: 'Đã xác nhận',
  not_executed: 'Giao dịch của ví thành công nhưng thao tác chưa được thực hiện; đọc lại trạng thái trước khi thử lại.', reverted: 'Giao dịch bị hoàn tác, không có hiệu lực', user_rejected: 'Bạn đã từ chối yêu cầu trong ví',
  wrong_network: 'Ví đang ở mạng khác; chuyển sang Sepolia', submission_unknown: 'Chưa rõ giao dịch đã được gửi; kiểm tra hoạt động trong ví, không gửi lại.', simulation_failed: 'Chạy thử giao dịch thất bại; chưa gửi giao dịch.', preparation_failed: 'Kiểm tra trước khi gửi thất bại; chưa gửi giao dịch.', confirmation_unknown: 'Chưa xác định được trạng thái xác nhận'};
export function SepoliaReviewerPage() {return <ReleaseScope><ReviewerWorkspace/></ReleaseScope>;}

function ReviewerWorkspace() {
  const release = useRelease(), releasePath = useReleasePath();
  const {advanced} = useGuidedMode();
  const config = useMemo(() => readReviewerConfig(release), [release]);
  const gateway = useMemo(() => config ? new ReviewerGateway(config) : undefined, [config]);
  const state = useReviewerAccount(gateway);
  const [copy, setCopy] = useState('');
  const {wallet, snapshot, tx} = state;
  const account = wallet?.account;
  return <div className="tl-page-surface reviewer-workspace mx-auto max-w-6xl space-y-5 px-4 py-8 text-slate-800 dark:text-slate-100">
    <h1 className="text-2xl font-bold">Nhiệm vụ Reviewer</h1><BeginnerGlossary/>
    <ReleaseSwitch path="/sepolia/reviewer" release={release}/>
    {config && releaseInfo(config).superseded && <ReleaseNotice info={releaseInfo(config)}/>}
    <details><summary className="tl-action tl-action--disclosure">Hiểu nhiệm vụ, bảo đảm và rủi ro quá hạn</summary><section className="guided-card" aria-label="Hướng dẫn reviewer"><h2>Nhận nhiệm vụ → kiểm tra bằng chứng → quyết định đúng hạn</h2><p>Creator chọn và mời ví reviewer; hệ thống không chứng minh vì sao ví được chọn hoặc chất lượng của reviewer. Lời mời chưa khóa bảo đảm. Khi nhận, 100 mUSDC bị khóa; không phản hồi đúng hạn có thể bị phạt 10 mUSDC.</p><p>Quyết định hợp lệ ghi có thưởng; nhận thưởng về ví cần giao dịch riêng. Đọc tiêu chí, bằng chứng và hạn trước khi nhận.</p><BeginnerTooltip term="Reviewer"/><BeginnerTooltip term="Collateral"/><BeginnerTooltip term="Slash"/><BeginnerTooltip term="Reward"/></section></details>
    {!advanced && state.loading && !snapshot && <DataStateGuide state="loading"/>}{!advanced && state.stale && !state.loading && !state.updating && snapshot && <DataStateGuide state="stale"/>}{!advanced && state.error && <DataStateGuide state="error" detail={recoveryMessage(state.error)} onRetry={() => void state.refresh()}/>}
    <div className="task-account-context" role="group" aria-label="Ngữ cảnh Reviewer"><span>Không gian: <strong>Reviewer</strong></span><span>Mạng ví: {wallet?.detectedChainId === config?.chainId ? config?.chainId === 11155111 ? 'Sepolia' : String(config?.chainId) : wallet?.detectedChainId ? `Mạng ${wallet.detectedChainId} · cần kiểm tra mạng` : 'Chưa xác minh'}</span><span title={account}>{account ? `Ví ${account.slice(0,6)}…${account.slice(-4)}` : 'Chưa kết nối ví'}</span><span>{state.stale ? 'Đang cập nhật, chờ vài giây' : snapshot ? 'Đã đọc trạng thái tài khoản' : 'Đang chờ dữ liệu tài khoản'}</span>{snapshot && <span>Bảo đảm đang khóa: {musdc(snapshot.locked)} · Khả dụng: {musdc(snapshot.available)}</span>}</div>
    <ReviewerTrustNotice/>
    {state.notice && <p role="status" className="guided-card">{state.notice}</p>}
    <ReviewerInvitations gateway={gateway} state={state}/>
    <Link className="tl-action tl-action--secondary tl-link tl-link--action self-start" to={releasePath('/sepolia/dashboard')}>Dự án của tôi</Link>
    <section className="reviewer-profile product-card rounded-2xl border p-5"><div className="reviewer-profile-heading"><WalletAvatar address={account}/><div><div className="section-eyebrow">ĐÁNH GIÁ BỞI REVIEWER</div><h2 className="text-lg font-semibold">Tài khoản Reviewer</h2></div><span className="profile-connection">{account ? 'Ví đã kết nối' : 'Chế độ công khai'}</span></div>
      <p>MockUSDC là token thử nghiệm, không phải USDC thật. Mỗi đánh giá cần 100 mUSDC bảo đảm; tối đa 4 đánh giá đồng thời.</p>
      {!config && <p role="status">Hệ thống reviewer chưa được cấu hình trên Sepolia, nên chưa đọc được stake và chưa gửi được giao dịch.</p>}
      {!account && <p>Kết nối ví để xem nhiệm vụ, tài sản reviewer và phần thưởng của bạn.</p>}
      {account && <div className="reviewer-wallet-context"><p>Ví: <span title={account}>{account.slice(0, 6)}…{account.slice(-4)}</span> · {wallet?.providerLabel}</p>
        <button className="tl-action tl-action--utility tl-action--copy min-h-11 text-teal-700" onClick={() => void writeClipboard(account).then(() => setCopy('Đã sao chép địa chỉ')).catch(() => setCopy('Chưa sao chép được địa chỉ; xem thông tin kỹ thuật.'))}><ActionIcon kind="copy"/>Sao chép địa chỉ ví</button><p role="status">{copy}</p>
        <p>Mạng: {wallet?.detectedChainId === config?.chainId ? config?.chainId === 31337 ? 'Anvil local (dev)' : 'Sepolia' : `${wallet?.detectedChainId} · Ví đang ở mạng khác; chuyển sang Sepolia`}</p></div>}
      {!account && <button className="tl-action tl-action--wallet mt-3 min-h-11 rounded-lg bg-teal-700 px-4 text-white disabled:opacity-50" disabled={!gateway || state.busy} onClick={() => void state.connect()}>Kết nối ví Reviewer</button>}
      {account && <button className="tl-action tl-action--utility tl-action--refresh my-3 min-h-11 text-teal-700 disabled:opacity-50" disabled={!gateway || state.loading || state.busy} onClick={() => void state.refresh()}><ActionIcon kind="refresh"/>Cập nhật dữ liệu</button>}
      {state.loading && !snapshot && <p role="status">Đang đọc stake…</p>}
      {snapshot && advanced && <p>{`Đọc tại block ${snapshot.blockNumber.toString()}`}{state.stale && ' · Dữ liệu trước đó; nút gửi sang ví chờ đọc xong.'}</p>}
    </section>
    {state.error && <p role="alert" className="rounded-lg bg-rose-50 p-4 text-rose-800">{state.error}</p>}
    {tx.phase !== 'idle' && <section className="chain-card space-y-3 rounded-2xl border p-5" aria-live="polite"><p>{phases[tx.phase]}</p>
      <p className="break-all">Thao tác: {tx.action && isFinancialAction(tx.action) ? financialLabels[tx.action.kind] : tx.action && ACTION_LABELS[tx.action.kind]}{tx.action && 'amount' in tx.action ? ` ${musdc(tx.action.amount)}` : ''} · Ví gửi: {tx.sender} · Chain {tx.chainId}</p>
      {tx.action?.kind === 'recordDecision' && <p className="break-all">{tx.action.approved ? 'Duyệt milestone' : 'Từ chối milestone'} · Dự án {tx.action.projectId} · Milestone ID {tx.action.snapshot.milestoneId.toString()} · Lần {tx.action.snapshot.attempt} · Hash lý do {tx.action.rationaleHash}</p>}
      {tx.hash && <><TransactionHash hash={tx.hash}/>
        <button className="tl-action tl-action--utility tl-action--refresh min-h-11 text-teal-700" disabled={state.busy} onClick={() => void state.recheck()}><ActionIcon kind="refresh"/>Kiểm tra lại giao dịch</button></>}
      {tx.phase === 'confirmation_unknown' && <p>Kiểm tra hash trước khi gửi lại. Không tự gửi lại giao dịch.</p>}
    </section>}
    {state.history.length > 1 && <details className="rounded-2xl border p-5"><summary className="tl-action tl-action--disclosure">Giao dịch trước đó</summary>{state.history.map(item => <p key={item.hash} className="break-all">{isFinancialAction(item.action) ? financialLabels[item.action.kind] : ACTION_LABELS[item.action.kind]}{'amount' in item.action ? ` ${musdc(item.action.amount)}` : ''}{'projectId' in item.action ? ` · Dự án ${item.action.projectId}` : ''} · {item.sender} · <a className="tl-action tl-action--inline tl-link tl-link--inline tl-link--external tl-link--external-mark" href={explorerTransaction(item.hash)}>{item.hash}</a></p>)}</details>}
    {snapshot && <section className="guided-card" role="status"><h2>{snapshot.active > 0n ? `${snapshot.active} đánh giá đang hoạt động` : 'Chưa có đánh giá đã nhận'}</h2><p>Tài sản bảo đảm khả dụng: {musdc(snapshot.available)} · Phần thưởng có thể nhận: {musdc(snapshot.rewardAvailable ?? 0n)}</p><p>{snapshot.active > 0n ? 'Xem nhiệm vụ bên dưới và kiểm tra bằng chứng trước khi quyết định.' : 'Kiểm tra lời mời đang mở bên dưới. Chưa nhận nhiệm vụ không có nghĩa là không có lời mời. Phần thưởng và tài sản bảo đảm là hai khoản riêng.'}</p></section>}

    {snapshot && <div id="reviewer-assets" key={snapshot.account} className="reviewer-overview-grid grid gap-5 md:grid-cols-2">
      <ReviewerStakingSummary snapshot={snapshot}/><ReviewerCapacityCard snapshot={snapshot}/>
    </div>}
    {snapshot && <details open={advanced}><summary className="tl-action tl-action--disclosure">Quản lý tài sản bảo đảm · thao tác phụ</summary><section className="reviewer-funding-actions"><div className="section-eyebrow">QUẢN LÝ BẢO ĐẢM</div><h2>Nạp và rút bảo đảm</h2><p>Cấp quyền, stake và rút tiền là các thao tác riêng. Kiểm tra thông tin trước khi ký.</p><div key={snapshot.account} className="grid gap-5 md:grid-cols-2">
      <ReviewerStakeForm snapshot={snapshot} blocked={state.blocked} updating={state.updating} execute={state.execute}/>
      <ReviewerWithdrawalCard snapshot={snapshot} blocked={state.blocked} updating={state.updating} execute={state.execute}/>
    </div></section></details>}
    <div id="reviewer-rewards">{snapshot && (!advanced && snapshot.active > 0n ? <details><summary className="tl-action tl-action--disclosure">Phần thưởng reviewer · nhận sau khi xử lý nhiệm vụ</summary><ReviewerRewardCard snapshot={snapshot} blocked={state.blocked} updating={state.updating} execute={state.execute}/></details> : <ReviewerRewardCard snapshot={snapshot} blocked={state.blocked} updating={state.updating} execute={state.execute}/>)}</div>
    {snapshot && <details open={advanced}><summary className="tl-action tl-action--disclosure">Khoản bù quá hạn · khoản riêng của Creator</summary><CompensationCard snapshot={snapshot} blocked={state.blocked} updating={state.updating} execute={state.execute}/></details>}
    <section className="task-history-section" aria-label="Lịch sử reviewer"><ReviewerHistoryPanel account={account} gateway={gateway}/></section>
    <details className="rounded-2xl open:border open:p-5"><summary className="tl-action tl-action--disclosure cursor-pointer">Thông tin kỹ thuật</summary><dl className="mt-3 space-y-2 break-all">
      {Object.entries({'ReviewerStaking': config?.stakingAddress, 'ReviewCoordinator': config?.coordinatorAddress,
        'Token / hợp đồng được cấp quyền': config ? `${config.mockUSDCAddress} / ${config.stakingAddress}` : undefined,
        'Ví kết nối': account, 'Chain ID': wallet?.detectedChainId, 'Block đã đọc': snapshot?.blockNumber,
        'Hash block đã đọc': snapshot?.blockHash, 'Tổng stake (số gốc)': snapshot?.principal, 'Đang khóa (số gốc)': snapshot?.locked,
        'Đang chờ rút (số gốc)': snapshot?.pending, 'Phần thưởng ghi có (số gốc)': snapshot?.rewardAvailable, 'Bồi thường ghi có (số gốc)': snapshot?.compensationAvailable, 'Hash giao dịch': tx.hash, 'Lỗi': state.diagnostic}).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value?.toString() || 'Chưa có'}</dd></div>)}
    </dl></details>
  </div>;
}
