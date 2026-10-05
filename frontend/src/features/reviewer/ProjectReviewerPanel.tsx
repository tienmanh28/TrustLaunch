import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import type {Hash} from 'viem';
import {readReviewerConfig} from '../../blockchain/config';
import {ReviewerGateway} from '../../blockchain/reviewerGateway';
import {readProjectReview} from '../../blockchain/reviewGateway';
import {invitationLabels, invitationStatus, type ProjectReviewSnapshot} from '../../blockchain/reviewModel';
import {useReviewerAccount} from './useReviewerAccount';
import {ReviewInvitationCard, ReviewerProposalForm} from './ReviewCards';
import {ReviewDecisionCard} from './ReviewDecisionCard';
import {ReviewTimeoutCard} from './ReviewTimeoutCard';
import {ProjectBudgetCard} from './FinancialClaimCards';
import {ReviewEnrollmentCard} from './ReviewEnrollmentCard';
import {ReviewTransaction} from './ReviewTransaction';
export function ProjectReviewerPanel({projectId, registryVerified = true}: {projectId: Hash; registryVerified?: boolean}) {
  const config = useMemo(() => readReviewerConfig(), []), gateway = useMemo(() => config ? new ReviewerGateway(config) : undefined, [config]);
  const state = useReviewerAccount(gateway);
  const [snapshot, setSnapshot] = useState<ProjectReviewSnapshot>(), [error, setError] = useState(''), [loading, setLoading] = useState(false);
  const version = useRef(0), inFlight = useRef<{key: string; promise: Promise<ProjectReviewSnapshot>} | undefined>(undefined);
  const account = state.wallet?.account, accountSnapshot = state.snapshot;
  const refresh = useCallback(async () => {
    if (!gateway) return;
    const generation = ++version.current;
    setLoading(true); setError('');
    const key = `${projectId}:${account}:${accountSnapshot?.blockNumber}:${accountSnapshot?.blockHash}`;
    if (inFlight.current?.key !== key) inFlight.current = {key, promise: readProjectReview(gateway, projectId, account, accountSnapshot?.blockNumber)};
    const promise = inFlight.current.promise;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const data = await Promise.race([promise, new Promise<never>((_, reject) => {timer = setTimeout(() => reject(new Error('Read watchdog')), 30000);})]);
      if (generation === version.current) setSnapshot(data);
    } catch {if (generation === version.current) setError('Chưa đọc được chain; thử Đọc lại từ chain. Thao tác tạm khóa.');}
    finally {clearTimeout(timer); if (inFlight.current?.promise === promise) inFlight.current = undefined; if (generation === version.current) setLoading(false);}
  }, [gateway, projectId, account, accountSnapshot]);
  useEffect(() => {void refresh(); return () => {++version.current;};}, [refresh]);
  const blocked = !registryVerified || state.blocked || loading || !!error || snapshot?.account?.account !== account || snapshot?.account?.blockHash !== accountSnapshot?.blockHash;
  return <section id="review" className="space-y-4 rounded-2xl border p-5"><h2 className="text-xl font-semibold">Đánh giá milestone · Phase 3</h2><Link className="text-teal-700 underline" to="/sepolia/reviewer">Stake và lời mời reviewer</Link>
    {!config && <p>Phase 3 chưa được cấu hình trên Sepolia.</p>}
    {config && <><button className="min-h-11 underline" disabled={loading || state.busy} onClick={() => {if (account) void state.refresh(); else void refresh();}}>Đọc lại từ chain</button>
      {!account && <button className="ml-3 min-h-11 underline" disabled={state.busy} onClick={() => void state.connect()}>Kết nối ví</button>}
      {state.wallet && <p>Chain ví: {state.wallet.detectedChainId}{state.wallet.detectedChainId !== config.chainId && ' · Ví đang ở mạng khác; chuyển sang Sepolia'}</p>}
      {loading && <p role="status">Đang đọc trạng thái đánh giá…</p>}{error && <p role="alert">{error}</p>}
      {snapshot && <><p>Snapshot block {snapshot.blockNumber.toString()} · Milestone {(snapshot.currentMilestone + 1n).toString()} (ID {snapshot.currentMilestone.toString()}) · Lần hiện tại {Math.min(2, snapshot.milestone.rejectionCount + 1)} / 2</p>
        <ReviewEnrollmentCard key={`${account}:${state.wallet?.detectedChainId}`} snapshot={snapshot} account={account} blocked={blocked} execute={state.execute}/>
        {!snapshot.supported ? <p>Không áp dụng hệ thống reviewer Phase 3 cho dự án này.</p> : !snapshot.project.exists ? <p>Chưa hoàn tất thiết lập hệ thống đánh giá.</p> : <>
          <p role="status">{invitationLabels[invitationStatus(snapshot)]}</p><p>{snapshot.project.openReview === `0x${'0'.repeat(64)}` ? 'Chưa có reviewer đang hoạt động.' : 'Đã có reviewer đang hoạt động; không thể mời ví khác.'}</p>
          {snapshot.review.state !== 0 && <ReviewDecisionCard key={`${account}:${state.wallet?.detectedChainId}:${snapshot.reviewId}`} snapshot={snapshot} account={account} blocked={blocked} execute={state.execute}/>}
          {snapshot.review.state === 0 && snapshot.proposal.exists && <ReviewInvitationCard key={`${account}:${state.wallet?.detectedChainId}:${snapshot.proposal.id}`} snapshot={snapshot} account={account} blocked={blocked} execute={state.execute}/>}
          <ProjectBudgetCard snapshot={snapshot} account={account} blocked={blocked} execute={state.execute}/>
          <ReviewTimeoutCard snapshot={snapshot} account={account} blocked={blocked} execute={state.execute}/>
          <ReviewerProposalForm key={`${account}:${state.wallet?.detectedChainId}`} snapshot={snapshot} account={account} config={config} blocked={blocked} execute={state.execute}/>
        </>}
      </>}
      <ReviewTransaction state={state}/>
    </>}
  </section>;
}
