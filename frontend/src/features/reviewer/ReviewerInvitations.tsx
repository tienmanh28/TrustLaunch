import {useReleasePath} from '../release/ReleaseContext';
import {ActionIcon} from '../../components/ui/ActionIcon';
import {useGuidedMode} from '../guided/GuidedMode';
import {useCallback, useEffect, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {isHex} from 'viem';
import type {ReviewerGateway} from '../../blockchain/reviewerGateway';
import {discoverInvitations, type InvitationDiscovery, type DiscoveryCursor} from '../../blockchain/reviewDiscovery';
import {musdc} from '../../blockchain/reviewerModel';
import {invitationStatus, sameAddress} from '../../blockchain/reviewModel';
import type {useReviewerAccount} from './useReviewerAccount';
import {ReviewTimeoutCard} from './ReviewTimeoutCard';
import {ReviewDecisionCard} from './ReviewDecisionCard';
import {ReviewInvitationCard} from './ReviewCards';
export function ReviewerInvitations({gateway, state}: {gateway?: ReviewerGateway; state: ReturnType<typeof useReviewerAccount>}) {
  const {advanced} = useGuidedMode(), releasePath = useReleasePath();
  const [data, setData] = useState<InvitationDiscovery>(), [loading, setLoading] = useState(false), [error, setError] = useState(''), [projectId, setProjectId] = useState('');
  const [discoveryError, setDiscoveryError] = useState('');
  const cursor = useRef<DiscoveryCursor | undefined>(undefined), version = useRef(0), controller = useRef<AbortController | undefined>(undefined);
  const account = state.wallet?.account, snapshot = state.snapshot;
  const load = useCallback(async (page = 0) => {
    if (!gateway || !account || !snapshot || state.stale) return;
    controller.current?.abort(); const abort = new AbortController(); controller.current = abort;
    const generation = ++version.current;
    setLoading(true); setError('');
    setDiscoveryError('');
    let onAbort: (() => void) | undefined;
    const cancelled = new Promise<never>((_, reject) => {onAbort = () => reject(abort.signal.reason ?? new Error('Cancelled')); abort.signal.addEventListener('abort', onAbort, {once: true});});
    const timer = setTimeout(() => abort.abort(new Error('Discovery watchdog')), 30000);
    try {
      const result = await Promise.race([discoverInvitations(gateway, account, cursor.current, page, abort.signal, snapshot.blockNumber), cancelled]);
      if (version.current === generation) {setData(result); cursor.current = result.cursor;}
    } catch (cause) {if (version.current === generation) {setDiscoveryError(cause instanceof Error ? cause.message : String(cause)); setError(abort.signal.aborted ? 'Đã dừng tải; danh sách có thể chưa đầy đủ.' : 'Chưa đọc được lời mời; thử lại hoặc mở dự án bằng Project ID.');}}
    finally {clearTimeout(timer); if (onAbort) abort.signal.removeEventListener('abort', onAbort); if (version.current === generation) setLoading(false);}
  }, [gateway, account, snapshot, state.stale]);
  useEffect(() => {
    if (!snapshot || !sameAddress(cursor.current?.account, account)) {cursor.current = undefined; setData(undefined);}
    if (!snapshot || state.stale) setLoading(false);
    if (!snapshot) setError('');
    void load();
    return () => {++version.current; controller.current?.abort();};
  }, [load, account]);
  const visible = data && sameAddress(data.cursor.account, account) ? data : undefined;
  // Bounded RPC pages continue automatically until canonical coverage is complete.
  useEffect(() => {
    if (visible && !visible.complete && !visible.historyDegraded && !loading && !error && !state.stale) void load(visible.page);
  }, [visible, loading, error, state.stale, load]);
  useEffect(() => {
    if (!account || state.stale) return;
    const recover = () => {if (document.visibilityState !== 'hidden') void state.refresh();};
    const timer = setInterval(recover, 60000);
    window.addEventListener('focus', recover);
    document.addEventListener('visibilitychange', recover);
    return () => {clearInterval(timer); window.removeEventListener('focus', recover); document.removeEventListener('visibilitychange', recover);};
  }, [account, state.stale, state.refresh]);
  const pending = visible?.cards.filter(s => sameAddress(s.proposal.proposedReviewer, account) && invitationStatus(s) === 'pending') ?? [];
  const active = visible?.cards.filter(s => s.review.state === 1 && sameAddress(s.review.assignedReviewer, account)) ?? [];
  const activeIds = active.map(s => s.reviewId).join(','), seen = useRef({account, ids: activeIds}), [closed, setClosed] = useState(false);
  useEffect(() => {
    if (!visible) return;
    const before = seen.current; seen.current = {account, ids: activeIds};
    if (before.account !== account) {setClosed(false); return;}
    const gone = before.ids.split(',').filter(id => id && !activeIds.includes(id));
    if (gone.length && state.tx.action?.kind !== 'recordDecision') setClosed(true); else if (activeIds !== before.ids) setClosed(false);
  }, [visible, account, activeIds, state.tx.action]);
  const validId = isHex(projectId, {strict: true}) && projectId.length === 66;
  return <section className="reviewer-tasks space-y-4 rounded-2xl border p-5"><h2 className="text-lg font-semibold">Nhiệm vụ và lời mời reviewer</h2>
    {visible && <section className="task-attention-summary" aria-label="Việc reviewer cần chú ý"><h3>Việc cần chú ý</h3><p>{pending.length} lời mời đang chờ · {active.length} đánh giá đang hoạt động trên trang này.</p>{pending.length || active.length ? <><p>{pending.length ? 'Kiểm tra dự án, bằng chứng, hạn và bảo đảm trước khi nhận lời mời.' : 'Mở đánh giá đang hoạt động để kiểm tra bằng chứng và quyết định đúng hạn.'}</p><a className="tl-action tl-action--primary tl-link task-primary" href={pending.length ? '#reviewer-invitations' : '#reviewer-current'}>{pending.length ? 'Kiểm tra lời mời' : 'Mở đánh giá đang hoạt động'}</a></> : <><p>{visible.complete ? 'Chưa có nhiệm vụ đang mở trên trang này. Xem lịch sử hoặc khám phá dự án.' : 'Danh sách còn chưa đầy đủ; đây không phải kết luận rằng bạn không có nhiệm vụ.'}</p><a className="tl-action tl-action--primary tl-link task-primary" href={snapshot?.rewardAvailable && snapshot.rewardAvailable > 0n ? '#reviewer-rewards' : '#reviewer-assets'}>{snapshot?.rewardAvailable && snapshot.rewardAvailable > 0n ? 'Xem phần thưởng đã ghi có' : 'Xem tài sản bảo đảm'}</a></>}</section>}
    {(discoveryError || visible?.historyError) && <details><summary>Thông tin kỹ thuật lời mời</summary><pre className="whitespace-pre-wrap break-all">{discoveryError || visible?.historyError}</pre></details>}
    {closed && <p role="alert">Một lượt đánh giá không còn chờ bạn quyết định, nên phần lý do đang nhập cho lượt đó đã đóng. Xem mục Quyết định trước đây.</p>}
    {!account && <p>Kết nối ví để tìm lời mời dành cho bạn.</p>}
    <details open={advanced}><summary className="tl-action tl-action--disclosure">Công cụ kỹ thuật · tra cứu dự án</summary><label className="block" htmlFor="invitation-project-id">Mở dự án bằng mã dự án (Project ID)</label><input id="invitation-project-id" className="w-full rounded-lg border p-3" value={projectId} onChange={e => setProjectId(e.target.value.trim())} placeholder="0x… (bytes32)"/>
    {validId && <Link className="tl-action tl-action--secondary tl-link tl-link--action block min-h-11" to={releasePath(`/sepolia/projects/${projectId}#review`)}>Mở dự án và đọc lời mời từ chain</Link>}</details>
    {advanced && snapshot?.rewardAvailable !== undefined && <p>Phần thưởng có thể nhận: {musdc(snapshot.rewardAvailable)} · Tổng phần thưởng của ví trên các dự án · Chưa chuyển vào ví.</p>}
    {account && <><button className="tl-action tl-action--utility tl-action--refresh min-h-11" disabled={loading || state.stale} onClick={() => void state.refresh()}><ActionIcon kind="refresh"/>Đọc lại lời mời</button>
      {state.loading && !visible && <p role="status">Đang đọc trạng thái reviewer...</p>}
      {loading && !visible && <><p role="status">Đang tải lời mời reviewer...</p><button className="tl-action tl-action--secondary min-h-11" onClick={() => controller.current?.abort()}>Dừng tải</button></>}
      {error && <p role="alert">{error}</p>}
      {visible?.historyDegraded && <p role="status">Lịch sử lời mời chưa đầy đủ. Lời mời hiện tại được xác minh riêng từ chain.</p>}
      {visible && <><p hidden={!advanced}>Đã kiểm tra từ block {(gateway?.config.coordinatorDeploymentBlock ?? gateway?.config.registryDeploymentBlock)?.toString()} đến { (visible.cursor.next - 1n).toString()} · đọc tại block {visible.cursor.through.toString()}.</p>
        {!visible.complete && <><p>Phạm vi lịch sử chưa đầy đủ; lời mời hiển thị được đọc mới từ chain.</p><button className="tl-action tl-action--secondary min-h-11" disabled={loading || state.stale} onClick={() => void load(visible.page)}>Tải tiếp danh sách</button></>}
        {!loading && !state.loading && !state.stale && !error && visible.complete && !pending.length && !active.length && <p>{visible.total > 10 ? 'Trang này chưa có lời mời hoặc đánh giá đang hoạt động; xem trang tiếp theo.' : 'Hiện bạn chưa có nhiệm vụ đánh giá nào. Khi Creator mời bạn, lời mời sẽ xuất hiện ở đây. Chỉ nhận sau khi kiểm tra bằng chứng, bảo đảm và thời hạn.'}</p>}

        <section id="reviewer-invitations" aria-label="Lời mời hiện tại"><h3 className="text-lg font-semibold">Lời mời đang chờ</h3><div className={`grid gap-4 ${pending.length > 1 ? 'md:grid-cols-2' : ''}`}>{pending.map(s => <ReviewInvitationCard chain={gateway?.config.chainId} key={`${account}:${state.wallet?.detectedChainId}:${s.projectId}:${s.proposal.id}`} snapshot={s} account={account} blocked={state.blocked || loading || !!error} updating={!error && (state.updating || !state.blocked && loading)} execute={state.execute}/>)}</div>{!pending.length && <p>Chưa tìm thấy lời mời đang chờ trong dữ liệu đã đọc của trang này.</p>}</section>
        <section id="reviewer-current" className="active-review-tasks space-y-4"><h2 className="text-lg font-semibold">Đánh giá cần xử lý</h2><p>Kiểm tra bằng chứng và thời hạn trước khi đưa ra quyết định.</p><div className={`grid gap-4 ${active.length > 1 ? 'md:grid-cols-2' : ''}`}>{active.map(s => <ReviewDecisionCard chain={gateway?.config.chainId} key={`${account}:${state.wallet?.detectedChainId}:${s.reviewId}`} snapshot={s} account={account} blocked={state.blocked || loading || !!error} updating={!error && (state.updating || !state.blocked && loading)} execute={state.execute}/>)}</div><details><summary className="tl-action tl-action--disclosure">Thao tác quá hạn · kiểm tra quy tắc trước khi ký</summary>{visible.cards.filter(s => s.review.state === 1 && sameAddress(s.review.assignedReviewer, account)).map(s => <ReviewTimeoutCard key={s.reviewId} snapshot={s} account={account} blocked={state.blocked || loading || !!error} updating={!error && (state.updating || !state.blocked && loading)} execute={state.execute}/>)}</details></section>

        <details open={advanced}><summary className="tl-action tl-action--disclosure">Quyết định trước đây · lịch sử</summary>{visible.cards.filter(s => s.review.state >= 2 && sameAddress(s.review.assignedReviewer, account) && !s.attempts?.some(a => a.id === s.reviewId)).map(s => <ReviewDecisionCard chain={gateway?.config.chainId} key={s.reviewId} snapshot={s} account={account} blocked={true} execute={state.execute}/>)}{visible.cards.flatMap(s => (s.attempts ?? []).filter(a => a.review.state >= 2 && sameAddress(a.review.assignedReviewer, account)).map(a => <ReviewDecisionCard chain={gateway?.config.chainId} key={a.id} snapshot={{...s, reviewId: a.id, review: a.review, lock: a.lock}} account={account} blocked={true} execute={state.execute}/>))}</details>
        {visible.page > 0 && <button className="tl-action tl-action--secondary min-h-11" disabled={loading} onClick={() => void load(visible.page - 1)}>Trang trước</button>}
        {(visible.page + 1) * 10 < visible.total && <button className="tl-action tl-action--secondary ml-3 min-h-11" disabled={loading} onClick={() => void load(visible.page + 1)}>Trang tiếp</button>}
      </>}
    </>}
  </section>;
}
