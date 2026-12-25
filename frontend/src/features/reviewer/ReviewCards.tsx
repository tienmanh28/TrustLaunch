import {getProjectDisplayMetadata} from '../registry/projectDisplayMetadata';
import {ContextProjectLink} from '../taskFlow/TaskContext';
import {EvidenceAction} from '../evidence/EvidenceAction';
import {writeClipboard} from '../../utils/clipboard';
import {ActionIcon} from '../../components/ui/ActionIcon';
import {useEffect, useState} from 'react';
import {getAddress, type Address} from 'viem';
import type {ReviewerConfig} from '../../blockchain/config';
import {cleanupReasons, acceptanceReasons, invitationLabels, invitationStatus, proposalExpiryEstimate, proposalReasons, reviewerAddressReason, sameAddress, type ProjectReviewSnapshot, type ReviewAction} from '../../blockchain/reviewModel';
import {musdc, reviewerTime} from '../../blockchain/reviewerModel';
import {ReviewConfirmation} from './ReviewConfirmation';
import {SendStatus} from '../../components/ui/SendStatus';
import {TERMS_CHANGED, usePrepared} from './usePrepared';
import {fetchVerifiedProjectMetadata} from '../../blockchain/registry';
import {Term} from '../../components/ui/Term';
import {messages} from '../../i18n';

const t = () => messages('sepolia').reviewCards;
export function ReviewAddress({address, label}: {address: Address; label: string}) {
  const [copy, setCopy] = useState('');
  const display = getAddress(address);
  return <span className="inline-flex max-w-full flex-wrap items-center gap-2"><span title={display}>{display.slice(0, 6)}…{display.slice(-4)}</span>
    <button className="tl-action tl-action--utility tl-action--copy min-h-11 text-teal-700" aria-label={t().copyLabel(label)} onClick={() => void writeClipboard(address).then(() => setCopy(t().copied)).catch(() => setCopy(t().copyFailed))}><ActionIcon kind="copy"/>{t().copy}</button><span role="status">{copy}</span></span>;
}
const buttonClass = 'min-h-11 rounded-lg bg-teal-700 px-4 text-white disabled:opacity-50';
export function ReviewInvitationCard({snapshot: s, account, blocked, updating = false, execute, chain}: {snapshot: ProjectReviewSnapshot; account?: Address; blocked: boolean; updating?: boolean; execute: (a: ReviewAction) => Promise<void>; chain?: number}) {
  const [title, setTitle] = useState<string>();
  useEffect(() => {
    let valid = true; setTitle(undefined);
    if (s.metadataURI && s.metadataHash) void fetchVerifiedProjectMetadata(s.metadataURI, s.metadataHash)
      .then(({metadata}) => {if (valid) setTitle(metadata.title);}).catch(() => { /* On-chain identity remains available. */ });
    return () => {valid = false;};
  }, [s.metadataURI, s.metadataHash]);
  const status = invitationStatus(s), reasons = acceptanceReasons(s, account), p = s.proposal;
  const canSeeAccept = sameAddress(account, p.proposedReviewer) && status !== 'accepted';
  const context = p.snapshot, locked = blocked && !updating;
  const terms = `${account}:${p.id}:${status}`;
  const accept = usePrepared<true>(`${terms}:${reasons.length > 0}`);
  const cleaning = usePrepared<'cancelProposal' | 'expireProposal'>(terms), cleanup = cleaning.prepared;
  const display = getProjectDisplayMetadata(s.projectId, {title});
  const reasonId = `accept-reason-${s.projectId}`;
  return <article className="space-y-3 rounded-2xl border p-5" aria-label={t().invitationLabel}>
    <ContextProjectLink className="tl-action tl-action--secondary tl-link tl-link--action block break-all" to={`/sepolia/projects/${s.projectId}#review`}>{t().project(s.projectId)}</ContextProjectLink>
    {display.displayTitle && <h3 className="font-semibold">{display.displayTitle}</h3>}
    {display.technicalFixtureLabel && <details><summary className="tl-action tl-action--disclosure">{t().technical}</summary><dl><div><dt>{t().testData}</dt><dd>{display.technicalFixtureLabel}</dd></div>{title && <div><dt>{t().originalTitle}</dt><dd>{title}</dd></div>}</dl></details>}
    <p>Creator: <ReviewAddress address={s.creator} label={t().creatorWallet}/></p>
    <p>{t().milestoneAttempt((context.milestoneId + 1n).toString(), context.milestoneId.toString(), context.attempt)}</p>
    <p role="status">{invitationLabels[status]}{status === 'accepted' && s.timestamp > s.review.snapshot.deadline && t().overdue}</p>
    <p>{t().invitedReviewer}<ReviewAddress address={p.proposedReviewer} label={t().reviewerWallet}/></p>
    <p>{t().invitationState(p.nonce.toString(), p.open ? t().open : t().closed)}</p>
    <p className="break-all">{t().invitationId(p.id)}</p>
    {s.proposalHistoryError && <details><summary className="tl-action tl-action--disclosure">{t().historyTechnical}</summary><pre className="whitespace-pre-wrap break-all">{s.proposalHistoryError}</pre></details>}
    <p>{t().acceptBy(reviewerTime(p.acceptBy))}</p><p>{t().reviewDeadlineNote(reviewerTime(context.deadline))}</p>
    <p>{t().collateral(musdc(s.account?.bond ?? 100_000_000n))}</p>
    <EvidenceAction uri={s.milestone.evidenceURI} hash={context.evidenceHash} context={{projectId: s.projectId, projectTitle: title, milestone: (context.milestoneId + 1n).toString(), chain: chain?.toString(), block: s.blockNumber.toString(), reviewer: p.proposedReviewer, back: `/sepolia/projects/${s.projectId}#review`, source: 'proposal', escrow: s.escrow}}/>
    {s.account && sameAddress(s.account.account, p.proposedReviewer) && <><p>{t().availableStake(musdc(s.account.available), s.account.active.toString(), s.account.max.toString())}</p><p>{t().capacity(s.account.capacity.toString())}</p></>}
    {status === 'accepted' && <><p>{t().acceptedReviewer}<ReviewAddress address={s.review.assignedReviewer} label={t().acceptedWallet}/></p><p>{s.lock[2] === 1 ? t().locked : t().lockUnverified}</p></>}
    {canSeeAccept && <><div id={reasonId}>{reasons.map(reason => <p key={reason}>{reason}</p>)}<SendStatus blocked={blocked} updating={updating}/></div>
      <button className={`tl-action tl-action--primary ${buttonClass}`} aria-describedby={reasonId} disabled={locked || reasons.length > 0} onClick={() => accept.prepare(true)}>{t().accept}</button></>}
    {(accept.changed || cleaning.changed) && <p role="alert">{TERMS_CHANGED}</p>}
    {p.open && s.project.openProposal === p.id && <div className="flex flex-wrap gap-3">
      {sameAddress(account, s.creator) && <button className={`tl-action tl-action--destructive ${buttonClass}`} disabled={locked || !!cleanupReasons(s, account, 'cancelProposal').length} onClick={() => cleaning.prepare('cancelProposal')}>{t().cancel}</button>}
      {cleanupReasons(s, account, 'expireProposal').length === 0 && <button className={`tl-action tl-action--primary ${buttonClass}`} disabled={locked} onClick={() => cleaning.prepare('expireProposal')}>{t().clearExpired}</button>}
    </div>}
    <ReviewConfirmation wallet={account} blocked={blocked} updating={updating} intent={cleanup ? {kind:cleanup,projectId:s.projectId,proposalId:p.id} : undefined} isOpen={!!cleanup} onClose={cleaning.close} title={cleanup === 'cancelProposal' ? t().cancel : t().clearExpired} footer={<button className={`tl-action tl-action--primary ${buttonClass}`} disabled={blocked || !cleanup || !!cleanupReasons(s, account, cleanup).length} onClick={() => {if (cleanup) {const kind = cleanup; cleaning.close(); void execute({kind, projectId: s.projectId, proposalId: p.id});}}}>{t().confirmClear}</button>}>
      <div className="space-y-3 break-all"><p>{t().cleanupProject(s.projectId)}</p><p>{t().cleanupTarget(context.milestoneId.toString(), context.attempt, p.proposedReviewer)}</p><p>{t().cleanupAction(cleanup === 'cancelProposal' ? t().cancel : t().clearExpired)}</p><p>{t().cleanupNote(x => <Term termKey="slash">{x}</Term>)}</p></div>
    </ReviewConfirmation>
    <ReviewConfirmation wallet={account} blocked={blocked} updating={updating} intent={{kind:'acceptReview',projectId:s.projectId,proposalId:p.id}} isOpen={!!accept.prepared} onClose={accept.close} title={t().confirmAcceptTitle} footer={<button className={`tl-action tl-action--primary ${buttonClass}`} disabled={blocked || reasons.length > 0} onClick={() => {accept.close(); void execute({kind: 'acceptReview', projectId: s.projectId, proposalId: p.id});}}>{t().acceptAndLock}</button>}>
      <div className="space-y-3 break-words"><p className="break-all">{t().projectCreator(s.projectId, s.creator)}</p><p>{t().acceptTarget((context.milestoneId + 1n).toString(), context.milestoneId.toString(), context.attempt)}</p>
        <p>{t().acceptDeadlines(reviewerTime(p.acceptBy), reviewerTime(context.deadline))}</p>
        <p>{t().lockExplained}</p>
        <p>{t().penaltyRule}</p>
        {s.account && sameAddress(s.account.account, account) && <p>{t().stakeEffect(musdc(s.account.available), musdc(s.account.bond), s.account.available >= s.account.bond ? musdc(s.account.available-s.account.bond) : t().notEnoughCollateral, musdc(s.reward))}</p>}<p>{t().rereadNote}</p></div>
    </ReviewConfirmation>
  </article>;
}
export function ReviewerProposalForm({snapshot: s, account, config, blocked, updating = false, execute}: {snapshot: ProjectReviewSnapshot; account?: Address; config: ReviewerConfig; blocked: boolean; updating?: boolean; execute: (a: ReviewAction) => Promise<void>}) {
  const [address, setAddress] = useState('');
  const reasons = proposalReasons(s, account);
  const {prepared: confirm, prepare, close, changed} = usePrepared<true>(`${account}:${s.currentMilestone}:${s.milestone.rejectionCount}:${s.milestone.reviewDeadline}:${s.milestone.evidenceHash}:${reasons.length > 0}`);
  if (!sameAddress(account, s.creator) || s.milestone.rejectionCount >= 2 || ![1, 2].includes(s.milestone.state) || s.projectState !== 1) return null;
  const addressReason = reviewerAddressReason(address, s, config);
  const incomplete = reasons.length > 0 || !!addressReason;
  return <section className="space-y-3 rounded-2xl border p-5"><h3 className="font-semibold">{t().invite}</h3>
    <label className="block" htmlFor="proposal-reviewer">{t().reviewerWalletField}</label><input id="proposal-reviewer" className="w-full rounded-lg border p-3" value={address} onChange={e => {setAddress(e.target.value.trim()); close();}} placeholder="0x…" autoComplete="off"/>
    <div id="proposal-reasons">{reasons.map(reason => <p key={reason}>{reason}</p>)}{address && addressReason && <p>{addressReason}</p>}{changed && <p role="alert">{TERMS_CHANGED}</p>}</div>
    {s.milestone.reviewDeadline === s.timestamp + s.minimumReviewTime && <p>{t().exactly24h}</p>}
    <p>{t().noStakeToInvite}</p>
    <SendStatus blocked={blocked} updating={updating}/>
    <button className={`tl-action tl-action--primary ${buttonClass}`} disabled={blocked && !updating || incomplete} aria-describedby="proposal-reasons" onClick={() => prepare(true)}>{t().invite}</button>
    <ReviewConfirmation wallet={account} blocked={blocked} updating={updating} intent={{kind:'proposeReview',projectId:s.projectId,milestoneId:s.currentMilestone,reviewer:address as Address}} isOpen={!!confirm} onClose={close} title={t().confirmInviteTitle} footer={<button className={`tl-action tl-action--primary ${buttonClass}`} disabled={blocked || incomplete} onClick={() => {close(); void execute({kind: 'proposeReview', snapshot: {projectId: s.projectId, milestoneId: s.currentMilestone, attempt: s.milestone.rejectionCount + 1, deadline: s.milestone.reviewDeadline, evidenceHash: s.milestone.evidenceHash, criteriaHash: s.milestone.criteriaHash}, projectId: s.projectId, milestoneId: s.currentMilestone, reviewer: getAddress(address)});}}>{t().sendInvite}</button>}>
      <div className="space-y-3 break-all"><p>{t().inviteProject(s.projectId)}</p><p>{t().inviteTarget((s.currentMilestone + 1n).toString(), s.currentMilestone.toString(), s.milestone.rejectionCount + 1)}</p><p>{t().inviteWallet(address)}</p>
        <p>{t().estimatedAcceptBy(reviewerTime(proposalExpiryEstimate(s)))}</p><p>{t().inviteReviewDeadline(reviewerTime(s.milestone.reviewDeadline))}</p><p>{t().feeReserved(musdc(s.reward))}</p></div>
    </ReviewConfirmation>
  </section>;
}
