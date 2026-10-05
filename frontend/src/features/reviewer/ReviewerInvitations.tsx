import {useCallback, useEffect, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {isHex} from 'viem';
import type {ReviewerGateway} from '../../blockchain/reviewerGateway';
import {discoverInvitations, type InvitationDiscovery, type DiscoveryCursor} from '../../blockchain/reviewDiscovery';
import {musdc} from '../../blockchain/reviewerModel';
import {sameAddress} from '../../blockchain/reviewModel';
import type {useReviewerAccount} from './useReviewerAccount';
import {ReviewTimeoutCard} from './ReviewTimeoutCard';
import {ReviewDecisionCard} from './ReviewDecisionCard';
import {ReviewInvitationCard} from './ReviewCards';
export function ReviewerInvitations({gateway, state}: {gateway?: ReviewerGateway; state: ReturnType<typeof useReviewerAccount>}) {
  const [data, setData] = useState<InvitationDiscovery>(), [loading, setLoading] = useState(false), [error, setError] = useState(''), [projectId, setProjectId] = useState('');
  const cursor = useRef<DiscoveryCursor | undefined>(undefined), version = useRef(0), controller = useRef<AbortController | undefined>(undefined);
  const account = state.wallet?.account, snapshot = state.snapshot;
  const load = useCallback(async (page = 0) => {
    if (!gateway || !account || !snapshot || state.stale) return;
    controller.current?.abort(); const abort = new AbortController(); controller.current = abort;
    const generation = ++version.current;
    setLoading(true); setError('');
    let onAbort: (() => void) | undefined;
    const cancelled = new Promise<never>((_, reject) => {onAbort = () => reject(abort.signal.reason ?? new Error('Cancelled')); abort.signal.addEventListener('abort', onAbort, {once: true});});
    const timer = setTimeout(() => abort.abort(new Error('Discovery watchdog')), 30000);
    try {
      const result = await Promise.race([discoverInvitations(gateway, account, cursor.current, page, abort.signal, snapshot.blockNumber), cancelled]);
      if (version.current === generation) {setData(result); cursor.current = result.cursor;}
    } catch (cause) {if (version.current === generation) setError(abort.signal.aborted ? 'Đã dừng tải; danh sách có thể chưa đầy đủ.' : 'Chưa đọc được lời mời; thử lại hoặc mở dự án bằng Project ID.');}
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
  const validId = isHex(projectId, {strict: true}) && projectId.length === 66;
  return <section className="space-y-4 rounded-2xl border p-5"><h2 className="text-lg font-semibold">Invitations · Lời mời reviewer</h2>
    {!account && <p>Kết nối ví để tìm lời mời dành cho bạn.</p>}
    <label className="block" htmlFor="invitation-project-id">Mở dự án bằng Project ID</label><input id="invitation-project-id" className="w-full rounded-lg border p-3" value={projectId} onChange={e => setProjectId(e.target.value.trim())} placeholder="0x… (bytes32)"/>
    {validId && <Link className="block min-h-11 text-teal-700 underline" to={`/sepolia/projects/${projectId}#review`}>Mở dự án và đọc lời mời từ chain</Link>}
    {snapshot?.rewardAvailable !== undefined && <p>Reward available: {musdc(snapshot.rewardAvailable)} · Global wallet credit trên các dự án Phase 3 · Chưa nhận token; xem card reviewer reward.</p>}
    {account && <><button className="min-h-11 underline" disabled={loading || state.stale} onClick={() => void state.refresh()}>Đọc lại lời mời</button>
      {loading && <><p role="status">Đang tìm lời mời (tối đa 20 lượt log mỗi lần)…</p><button className="min-h-11 underline" onClick={() => controller.current?.abort()}>Dừng tải</button></>}
      {error && <p role="alert">{error}</p>}
      {visible && <><p>Đã kiểm tra từ block {(gateway?.config.coordinatorDeploymentBlock ?? gateway?.config.registryDeploymentBlock)?.toString()} đến { (visible.cursor.next - 1n).toString()} · Snapshot block {visible.cursor.through.toString()}.</p>
        {!visible.complete && <><p>Danh sách có thể chưa đầy đủ.</p><button className="min-h-11 underline" disabled={loading || state.stale} onClick={() => void load(visible.page)}>Tải tiếp danh sách</button></>}
        {visible.complete && !visible.total && <p>Không có lời mời trong toàn bộ phạm vi đã kiểm tra.</p>}
        {visible.total > 0 && !visible.cards.length && <p>Không có lời mời hiện tại dành cho ví này trên trang đã xác minh.</p>}
        <div className="grid gap-4 md:grid-cols-2">{visible.cards.filter(s => s.review.state === 0).map(s => <ReviewInvitationCard key={`${account}:${state.wallet?.detectedChainId}:${s.projectId}:${s.proposal.id}`} snapshot={s} account={account} blocked={state.blocked || loading || !!error} execute={state.execute}/>)}</div>
        <section className="space-y-4"><h2 className="text-lg font-semibold">Active reviews · Đánh giá đã nhận</h2><p>Đánh giá hiện tại và quyết định đã ghi nhận trên trang này; phạm vi discovery như trên.</p><div className="grid gap-4 md:grid-cols-2">{visible.cards.filter(s => s.review.state !== 0 && sameAddress(s.review.assignedReviewer, account)).map(s => <ReviewDecisionCard key={`${account}:${state.wallet?.detectedChainId}:${s.reviewId}`} snapshot={s} account={account} blocked={state.blocked || loading || !!error} execute={state.execute}/>)}</div>{visible.cards.filter(s => s.review.state === 1 && sameAddress(s.review.assignedReviewer, account)).map(s => <ReviewTimeoutCard key={s.reviewId} snapshot={s} account={account} blocked={state.blocked || loading || !!error} execute={state.execute}/>)}</section>
        {visible.cards.flatMap(s => (s.attempts ?? []).filter(a => a.review.state >= 2 && a.id !== s.reviewId && sameAddress(a.review.assignedReviewer, account)).map(a => <ReviewDecisionCard key={a.id} snapshot={{...s, reviewId: a.id, review: a.review, lock: a.lock}} account={account} blocked={true} execute={state.execute}/>))}
        {visible.page > 0 && <button className="min-h-11 underline" disabled={loading} onClick={() => void load(visible.page - 1)}>Trang trước</button>}
        {(visible.page + 1) * 10 < visible.total && <button className="ml-3 min-h-11 underline" disabled={loading} onClick={() => void load(visible.page + 1)}>Trang tiếp</button>}
      </>}
    </>}
  </section>;
}
