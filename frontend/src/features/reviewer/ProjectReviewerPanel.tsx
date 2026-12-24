import {useRelease, useReleasePath} from '../release/ReleaseContext';
import {ActionIcon} from '../../components/ui/ActionIcon';
import {useGuidedMode} from '../guided/GuidedMode';
import {ShieldCheck, Clock3, LockKeyhole} from 'lucide-react';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import type {Address, Hash} from 'viem';
import {musdc} from '../../blockchain/reviewerModel';
import {readReviewerConfig} from '../../blockchain/config';
import {ReviewerGateway} from '../../blockchain/reviewerGateway';
import {readProposalCloseHistory, readProjectReviewForPreflight, readProjectReviewForDisplay} from '../../blockchain/reviewGateway';
import {invitationLabels, invitationStatus, reviewStatus, type ProjectReviewSnapshot} from '../../blockchain/reviewModel';
import {useReviewerAccount} from './useReviewerAccount';
import {ReviewInvitationCard, ReviewerProposalForm} from './ReviewCards';
import {ReviewDecisionCard} from './ReviewDecisionCard';
import {ReviewTimeoutCard} from './ReviewTimeoutCard';
import {ProjectBudgetCard} from './FinancialClaimCards';
import {ReviewEnrollmentCard} from './ReviewEnrollmentCard';
import {ReviewTransaction} from './ReviewTransaction';
import type {OnchainSnapshot} from '../../blockchain/types';
export function ProjectReviewerPanel({projectId, registryVerified = true, escrowAddress, currentSnapshot, currentStateVerified = false, currentStateUpdating = false, onRefresh, onReviewSnapshotReady}: {
  projectId: Hash; registryVerified?: boolean; escrowAddress?: Address; currentSnapshot?: OnchainSnapshot;
  currentStateVerified?: boolean; currentStateUpdating?: boolean; onRefresh?: () => void; onReviewSnapshotReady?: (snapshot: ProjectReviewSnapshot) => void;
}) {
  const {advanced} = useGuidedMode();
  const release = useRelease(), releasePath = useReleasePath();
  const config = useMemo(() => readReviewerConfig(release), [release]), gateway = useMemo(() => config ? new ReviewerGateway(config) : undefined, [config]);
  const state = useReviewerAccount(gateway);
  const [snapshot, setSnapshot] = useState<ProjectReviewSnapshot>(), [error, setError] = useState(''), [loading, setLoading] = useState(false);
  const version = useRef(0), inFlight = useRef<{key: string; promise: Promise<ProjectReviewSnapshot>} | undefined>(undefined);
  const account = state.wallet?.account, accountSnapshot = state.snapshot;
  const sharedState = !!onRefresh;
  const historyRead = useRef<{key: string; promise: ReturnType<typeof readProposalCloseHistory>} | undefined>(undefined);
  const lastBlock = useRef(0n);
  const requestedBaseBlock = useRef(0n);
  // Wallet changes and reviewer transaction readbacks also refresh the escrow.
  // A wallet-account snapshot must never select the current project state block.
  useEffect(() => {
    // Same-B account changes do not restart the complete public project read.
    // A receipt/new head ahead of the project still requests a fresh base.
    if (accountSnapshot && currentSnapshot && accountSnapshot.blockNumber > currentSnapshot.blockNumber
      && accountSnapshot.blockNumber > requestedBaseBlock.current) {
      requestedBaseBlock.current = accountSnapshot.blockNumber;
      onRefresh?.();
    }
  }, [accountSnapshot, currentSnapshot, onRefresh]);
  const refresh = useCallback(async () => {
    if (!gateway) return;
    const generation = ++version.current;
    if (sharedState && (!currentStateVerified || !currentSnapshot)) return;
    setLoading(true); setError('');
    const pinnedBlock = sharedState ? currentSnapshot!.blockNumber : accountSnapshot?.blockNumber;
    const key = `${projectId}:${account}:${pinnedBlock}`;
    if (inFlight.current?.key !== key) inFlight.current = {key, promise: sharedState && escrowAddress && currentSnapshot
      ? readProjectReviewForDisplay(gateway, projectId, account, escrowAddress, currentSnapshot, false)
      : readProjectReviewForPreflight(gateway, projectId, account, pinnedBlock)};
    const promise = inFlight.current.promise;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const data = await Promise.race([promise, new Promise<never>((_, reject) => {timer = setTimeout(() => reject(new Error('Read watchdog')), 30000);})]);
      if (generation === version.current) {
        if (data.blockNumber < lastBlock.current) throw new Error('RPC trả block cũ hơn lần đọc trước; hãy đọc lại.');
        if (sharedState && (data.blockNumber !== currentSnapshot!.blockNumber
          || data.projectState !== currentSnapshot!.projectState
          || data.currentMilestone !== currentSnapshot!.currentMilestoneId
          || data.milestone.state !== currentSnapshot!.milestones[Number(data.currentMilestone)]?.state))
          throw new Error('Project snapshots disagree');
        lastBlock.current = data.blockNumber;
        setSnapshot(data);
        onReviewSnapshotReady?.(data);
        // Optional close reason paints later. A stale history response cannot
        // replace current authority, restart the base or lock current actions.
        if (data.proposal.exists && !data.proposal.open && data.review.state === 0) {
          const historyKey = `${data.projectId}:${data.proposal.id}:${data.blockNumber}:${data.blockHash}`;
          if (historyRead.current?.key !== historyKey) historyRead.current = {key: historyKey, promise: readProposalCloseHistory(gateway, data)};
          void historyRead.current.promise.then(history => {
            if (generation === version.current) setSnapshot(previous => previous?.blockNumber === data.blockNumber
              && previous.projectId === data.projectId ? {...previous, ...history} : previous);
          }).catch(() => {});
        }
      }
    } catch {if (generation === version.current) setError('Chưa đọc được chain; thử Đọc lại từ chain. Thao tác tạm khóa.');}
    finally {clearTimeout(timer); if (inFlight.current?.promise === promise) inFlight.current = undefined; if (generation === version.current) setLoading(false);}
  }, [gateway, projectId, account, accountSnapshot, sharedState, escrowAddress, currentSnapshot, currentStateVerified, onReviewSnapshotReady]);
  useEffect(() => {void refresh(); return () => {++version.current;};}, [refresh]);
  const agrees = !!currentSnapshot && !!snapshot
    && snapshot.projectState === currentSnapshot.projectState
    && snapshot.currentMilestone === currentSnapshot.currentMilestoneId
    && snapshot.milestone.state === currentSnapshot.milestones[Number(snapshot.currentMilestone)]?.state;
  const synchronized = !sharedState || currentStateVerified && agrees && snapshot.blockNumber === currentSnapshot.blockNumber;
  // The last read stays on screen, blocked, while project and review are read again:
  // unmounting it would drop whatever the visitor is typing.
  const visible = !!snapshot && snapshot.projectId === projectId && (synchronized || agrees || loading || !currentStateVerified);
  const blocked = !registryVerified || !synchronized || state.blocked || loading || !!error || snapshot?.account?.account !== account
    || !sharedState && snapshot?.account?.blockHash !== accountSnapshot?.blockHash;
  const idle = !state.blocked || state.updating;
  const updating = idle && (registryVerified || currentStateUpdating) && !error && !state.error && (state.updating || loading || currentStateUpdating || sharedState && currentStateVerified && agrees && !synchronized);
  return <section id="review" className="project-review-panel space-y-4 rounded-2xl border p-5"><h2 className="text-xl font-semibold">Đánh giá milestone</h2><div className="flex flex-wrap items-center gap-3"><Link className="tl-action tl-action--secondary tl-link" to={releasePath('/sepolia/reviewer')}>Nhiệm vụ Reviewer</Link>
    {config && <><button className="tl-action tl-action--utility tl-action--refresh min-h-11 rounded-lg border border-slate-200 px-3 text-teal-700" disabled={loading || state.busy} onClick={() => {if (onRefresh) {if (account) void state.refresh(); onRefresh();} else if (account) void state.refresh(); else void refresh();}}><ActionIcon kind="refresh"/>Đọc lại từ chain</button>
      {!account && advanced && <button className="tl-action tl-action--wallet min-h-11 rounded-lg bg-teal-700 px-4 text-white" disabled={state.busy} onClick={() => void state.connect()}>Kết nối ví</button>}</>}</div>
    {!config && <p>Hệ thống reviewer chưa được cấu hình trên Sepolia.</p>}
    {config && <>
      {advanced && state.wallet && <p>Mạng của ví: {state.wallet.detectedChainId}{state.wallet.detectedChainId !== config.chainId && ' · Ví đang ở mạng khác; chuyển sang Sepolia'}</p>}
      {loading && !snapshot && <p role="status">Đang đọc trạng thái đánh giá…</p>}{error && <p role="alert">{error}</p>}
      {state.notice && <p role="status">{state.notice}</p>}
      {sharedState && !synchronized && !(updating && visible) && <p role="status">{currentStateVerified || currentStateUpdating ? 'Đang đồng bộ đánh giá với trạng thái escrow; nút gửi sang ví chờ vài giây.' : 'Chưa đọc được trạng thái escrow mới nên chưa thể ký. Nội dung bạn đã nhập vẫn còn. Bấm "Đọc lại từ chain".'}</p>}
      {snapshot && visible && <><div className="review-overview-strip"><div><ShieldCheck size={18}/><small>Trạng thái đánh giá</small><strong>{stageLabel(snapshot, advanced)}</strong></div><div><Clock3 size={18}/><small>Lần đánh giá</small><strong>{Math.min(2, snapshot.milestone.rejectionCount + 1)} / 2</strong></div><div><LockKeyhole size={18}/><small>Ngân sách reviewer đã cấp</small><strong>{snapshot.reviewerBudgetFunded === undefined ? '—' : musdc(snapshot.reviewerBudgetFunded)}</strong></div></div><p hidden={!advanced}>Đọc tại block {snapshot.blockNumber.toString()} · Milestone {(snapshot.currentMilestone + 1n).toString()} (ID {snapshot.currentMilestone.toString()}) · Lần hiện tại {Math.min(2, snapshot.milestone.rejectionCount + 1)} / 2</p>
        {(advanced || account?.toLowerCase() === snapshot.creator.toLowerCase()) && <ReviewEnrollmentCard key={`enrollment:${account}:${state.wallet?.detectedChainId}`} snapshot={snapshot} account={account} blocked={blocked} updating={updating} execute={state.execute}/>}
        {!snapshot.supported ? <p>Dự án này không dùng hệ thống reviewer có tài sản bảo đảm.</p> : !snapshot.project.exists ? <p>Chưa hoàn tất thiết lập hệ thống đánh giá.</p> : <>
          <p hidden={!advanced} role="status">{stageLabel(snapshot, advanced)}</p><p>{snapshot.project.openReview === `0x${'0'.repeat(64)}` ? 'Chưa có reviewer đang hoạt động.' : 'Đã có reviewer đang hoạt động; không thể mời ví khác.'}</p>
          {snapshot.review.state !== 0 && (advanced || snapshot.review.state === 1 && account?.toLowerCase() === snapshot.review.assignedReviewer.toLowerCase()) && <ReviewDecisionCard chain={config?.chainId} key={`${account}:${state.wallet?.detectedChainId}`} snapshot={snapshot} account={account} blocked={blocked} updating={updating} execute={state.execute}/>}
          {snapshot.review.state === 0 && snapshot.proposal.exists && (advanced || account?.toLowerCase() === snapshot.proposal.proposedReviewer.toLowerCase() || account?.toLowerCase() === snapshot.creator.toLowerCase()) && <ReviewInvitationCard chain={config?.chainId} key={`${account}:${state.wallet?.detectedChainId}:${snapshot.proposal.id}`} snapshot={snapshot} account={account} blocked={blocked} updating={updating} execute={state.execute}/>}
          <details><summary className="tl-action tl-action--disclosure">Ngân sách reviewer · tách biệt với giải ngân Creator</summary><ProjectBudgetCard key={`${account}:${state.wallet?.detectedChainId}`} snapshot={snapshot} account={account} blocked={blocked} updating={updating} execute={state.execute}/></details>
          <details><summary className="tl-action tl-action--disclosure">Thao tác quá hạn</summary><ReviewTimeoutCard key={`${account}:${state.wallet?.detectedChainId}`} snapshot={snapshot} account={account} blocked={blocked} updating={updating} execute={state.execute}/></details>
          {(advanced || account?.toLowerCase() === snapshot.creator.toLowerCase() && snapshot.projectState === 1 && snapshot.milestone.state === 2 && snapshot.review.state === 0 && !snapshot.proposal.open) && <ReviewerProposalForm key={`proposal:${account}:${state.wallet?.detectedChainId}`} snapshot={snapshot} account={account} config={config} blocked={blocked} updating={updating} execute={state.execute}/>}
        </>}
      </>}
      <ReviewTransaction state={state}/>
    </>}
  </section>;
}

/** A decided review closes its invitation; say what was decided, not that the invitation is stale. */
function stageLabel(s: ProjectReviewSnapshot, advanced: boolean) {
  const invitation = invitationStatus(s);
  const decided = invitation === 'stale' && s.review.state > 1;
  return decided || !advanced && s.review.state !== 0 ? reviewStatus(s) : invitationLabels[invitation];
}
