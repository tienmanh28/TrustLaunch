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
import {messages} from '../../i18n';

const t = () => messages('sepolia').reviewerInvitations;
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
    } catch (cause) {if (version.current === generation) {setDiscoveryError(cause instanceof Error ? cause.message : String(cause)); setError(abort.signal.aborted ? t().loadStopped : t().unread);}}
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
  return <section className="reviewer-tasks space-y-4 rounded-2xl border p-5"><h2 className="text-lg font-semibold">{t().title}</h2>
    {visible && <section className="task-attention-summary" aria-label={t().attentionLabel}><h3>{t().attention}</h3><p>{t().attentionCounts(pending.length, active.length)}</p>{pending.length || active.length ? <><p>{pending.length ? t().checkBeforeAccept : t().openActiveHint}</p><a className="tl-action tl-action--primary tl-link task-primary" href={pending.length ? '#reviewer-invitations' : '#reviewer-current'}>{pending.length ? t().checkInvitations : t().openActive}</a></> : <><p>{visible.complete ? t().noTasks : t().listIncomplete}</p><a className="tl-action tl-action--primary tl-link task-primary" href={snapshot?.rewardAvailable && snapshot.rewardAvailable > 0n ? '#reviewer-rewards' : '#reviewer-assets'}>{snapshot?.rewardAvailable && snapshot.rewardAvailable > 0n ? t().viewRewards : t().viewCollateral}</a></>}</section>}
    {(discoveryError || visible?.historyError) && <details><summary>{t().technical}</summary><pre className="whitespace-pre-wrap break-all">{discoveryError || visible?.historyError}</pre></details>}
    {closed && <p role="alert">{t().reviewClosed}</p>}
    {!account && <p>{t().connect}</p>}
    <details open={advanced}><summary className="tl-action tl-action--disclosure">{t().lookupTool}</summary><label className="block" htmlFor="invitation-project-id">{t().openById}</label><input id="invitation-project-id" className="w-full rounded-lg border p-3" value={projectId} onChange={e => setProjectId(e.target.value.trim())} placeholder="0x… (bytes32)"/>
    {validId && <Link className="tl-action tl-action--secondary tl-link tl-link--action block min-h-11" to={releasePath(`/sepolia/projects/${projectId}#review`)}>{t().openProject}</Link>}</details>
    {advanced && snapshot?.rewardAvailable !== undefined && <p>{t().claimableRewards(musdc(snapshot.rewardAvailable))}</p>}
    {account && <><button className="tl-action tl-action--utility tl-action--refresh min-h-11" disabled={loading || state.stale} onClick={() => void state.refresh()}><ActionIcon kind="refresh"/>{t().refresh}</button>
      {state.loading && !visible && <p role="status">{t().readingState}</p>}
      {loading && !visible && <><p role="status">{t().loading}</p><button className="tl-action tl-action--secondary min-h-11" onClick={() => controller.current?.abort()}>{t().stop}</button></>}
      {error && <p role="alert">{error}</p>}
      {visible?.historyDegraded && <p role="status">{t().historyDegraded}</p>}
      {visible && <><p hidden={!advanced}>{t().scanned((gateway?.config.coordinatorDeploymentBlock ?? gateway?.config.registryDeploymentBlock)?.toString(), (visible.cursor.next - 1n).toString(), visible.cursor.through.toString())}</p>
        {!visible.complete && <><p>{t().rangeIncomplete}</p><button className="tl-action tl-action--secondary min-h-11" disabled={loading || state.stale} onClick={() => void load(visible.page)}>{t().loadMore}</button></>}
        {!loading && !state.loading && !state.stale && !error && visible.complete && !pending.length && !active.length && <p>{visible.total > 10 ? t().emptyPage : t().empty}</p>}

        <section id="reviewer-invitations" aria-label={t().currentLabel}><h3 className="text-lg font-semibold">{t().pendingTitle}</h3><div className={`grid gap-4 ${pending.length > 1 ? 'md:grid-cols-2' : ''}`}>{pending.map(s => <ReviewInvitationCard chain={gateway?.config.chainId} key={`${account}:${state.wallet?.detectedChainId}:${s.projectId}:${s.proposal.id}`} snapshot={s} account={account} blocked={state.blocked || loading || !!error} updating={!error && (state.updating || !state.blocked && loading)} execute={state.execute}/>)}</div>{!pending.length && <p>{t().noPending}</p>}</section>
        <section id="reviewer-current" className="active-review-tasks space-y-4"><h2 className="text-lg font-semibold">{t().activeTitle}</h2><p>{t().activeHint}</p><div className={`grid gap-4 ${active.length > 1 ? 'md:grid-cols-2' : ''}`}>{active.map(s => <ReviewDecisionCard chain={gateway?.config.chainId} key={`${account}:${state.wallet?.detectedChainId}:${s.reviewId}`} snapshot={s} account={account} blocked={state.blocked || loading || !!error} updating={!error && (state.updating || !state.blocked && loading)} execute={state.execute}/>)}</div><details><summary className="tl-action tl-action--disclosure">{t().timeoutActions}</summary>{visible.cards.filter(s => s.review.state === 1 && sameAddress(s.review.assignedReviewer, account)).map(s => <ReviewTimeoutCard key={s.reviewId} snapshot={s} account={account} blocked={state.blocked || loading || !!error} updating={!error && (state.updating || !state.blocked && loading)} execute={state.execute}/>)}</details></section>

        <details open={advanced}><summary className="tl-action tl-action--disclosure">{t().previous}</summary>{visible.cards.filter(s => s.review.state >= 2 && sameAddress(s.review.assignedReviewer, account) && !s.attempts?.some(a => a.id === s.reviewId)).map(s => <ReviewDecisionCard chain={gateway?.config.chainId} key={s.reviewId} snapshot={s} account={account} blocked={true} execute={state.execute}/>)}{visible.cards.flatMap(s => (s.attempts ?? []).filter(a => a.review.state >= 2 && sameAddress(a.review.assignedReviewer, account)).map(a => <ReviewDecisionCard chain={gateway?.config.chainId} key={a.id} snapshot={{...s, reviewId: a.id, review: a.review, lock: a.lock}} account={account} blocked={true} execute={state.execute}/>))}</details>
        {visible.page > 0 && <button className="tl-action tl-action--secondary min-h-11" disabled={loading} onClick={() => void load(visible.page - 1)}>{t().previousPage}</button>}
        {(visible.page + 1) * 10 < visible.total && <button className="tl-action tl-action--secondary ml-3 min-h-11" disabled={loading} onClick={() => void load(visible.page + 1)}>{t().nextPage}</button>}
      </>}
    </>}
  </section>;
}
