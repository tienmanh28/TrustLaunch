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
export function ReviewAddress({address, label}: {address: Address; label: string}) {
  const [copy, setCopy] = useState('');
  const display = getAddress(address);
  return <span className="inline-flex max-w-full flex-wrap items-center gap-2"><span title={display}>{display.slice(0, 6)}…{display.slice(-4)}</span>
    <button className="tl-action tl-action--utility tl-action--copy min-h-11 text-teal-700" aria-label={`Sao chép ${label}`} onClick={() => void writeClipboard(address).then(() => setCopy('Đã sao chép')).catch(() => setCopy('Chưa sao chép được'))}><ActionIcon kind="copy"/>Sao chép</button><span role="status">{copy}</span></span>;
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
  return <article className="space-y-3 rounded-2xl border p-5" aria-label="Lời mời đánh giá">
    <ContextProjectLink className="tl-action tl-action--secondary tl-link tl-link--action block break-all" to={`/sepolia/projects/${s.projectId}#review`}>Dự án {s.projectId}</ContextProjectLink>
    {display.displayTitle && <h3 className="font-semibold">{display.displayTitle}</h3>}
    {display.technicalFixtureLabel && <details><summary className="tl-action tl-action--disclosure">Thông tin kỹ thuật</summary><dl><div><dt>Dữ liệu kiểm thử</dt><dd>{display.technicalFixtureLabel}</dd></div>{title && <div><dt>Tên trong metadata gốc</dt><dd>{title}</dd></div>}</dl></details>}
    <p>Creator: <ReviewAddress address={s.creator} label="ví Creator"/></p>
    <p>Milestone {(context.milestoneId + 1n).toString()} (ID {context.milestoneId.toString()}) · Lần đánh giá {context.attempt} / 2</p>
    <p role="status">{invitationLabels[status]}{status === 'accepted' && s.timestamp > s.review.snapshot.deadline && ' · Quá hạn, chờ xử lý'}</p>
    <p>Reviewer được mời: <ReviewAddress address={p.proposedReviewer} label="ví reviewer"/></p>
    <p>Lời mời #{p.nonce.toString()} · Trạng thái on-chain: {p.open ? 'Đang mở' : 'Đã đóng; có thể do hủy, hết hạn hoặc không còn đúng trạng thái. Xem lịch sử để biết lý do'}</p>
    <p className="break-all">Mã lời mời: {p.id}</p>
    {s.proposalHistoryError && <details><summary className="tl-action tl-action--disclosure">Thông tin kỹ thuật lịch sử lời mời</summary><pre className="whitespace-pre-wrap break-all">{s.proposalHistoryError}</pre></details>}
    <p>Hạn chấp nhận: {reviewerTime(p.acceptBy)}</p><p>Hạn đánh giá: {reviewerTime(context.deadline)} · Nhận lời mời không gia hạn.</p>
    <p>Tài sản bảo đảm: {musdc(s.account?.bond ?? 100_000_000n)}</p>
    <EvidenceAction uri={s.milestone.evidenceURI} hash={context.evidenceHash} context={{projectId: s.projectId, projectTitle: title, milestone: (context.milestoneId + 1n).toString(), chain: chain?.toString(), block: s.blockNumber.toString(), reviewer: p.proposedReviewer, back: `/sepolia/projects/${s.projectId}#review`, source: 'proposal', escrow: s.escrow}}/>
    {s.account && sameAddress(s.account.account, p.proposedReviewer) && <><p>Stake khả dụng: {musdc(s.account.available)} · Đang hoạt động: {s.account.active.toString()} / {s.account.max.toString()}</p><p>Có thể nhận thêm {s.account.capacity.toString()} đánh giá.</p></>}
    {status === 'accepted' && <><p>Reviewer đã nhận: <ReviewAddress address={s.review.assignedReviewer} label="ví đã nhận"/></p><p>{s.lock[2] === 1 ? 'Đang khóa 100 mUSDC bảo đảm · chưa chi tiêu.' : 'Chưa xác minh được khóa bảo đảm.'}</p></>}
    {canSeeAccept && <><div id={reasonId}>{reasons.map(reason => <p key={reason}>{reason}</p>)}<SendStatus blocked={blocked} updating={updating}/></div>
      <button className={`tl-action tl-action--primary ${buttonClass}`} aria-describedby={reasonId} disabled={locked || reasons.length > 0} onClick={() => accept.prepare(true)}>Nhận đánh giá</button></>}
    {(accept.changed || cleaning.changed) && <p role="alert">{TERMS_CHANGED}</p>}
    {p.open && s.project.openProposal === p.id && <div className="flex flex-wrap gap-3">
      {sameAddress(account, s.creator) && <button className={`tl-action tl-action--destructive ${buttonClass}`} disabled={locked || !!cleanupReasons(s, account, 'cancelProposal').length} onClick={() => cleaning.prepare('cancelProposal')}>Hủy lời mời reviewer</button>}
      {cleanupReasons(s, account, 'expireProposal').length === 0 && <button className={`tl-action tl-action--primary ${buttonClass}`} disabled={locked} onClick={() => cleaning.prepare('expireProposal')}>Dọn lời mời hết hạn</button>}
    </div>}
    <ReviewConfirmation wallet={account} blocked={blocked} updating={updating} intent={cleanup ? {kind:cleanup,projectId:s.projectId,proposalId:p.id} : undefined} isOpen={!!cleanup} onClose={cleaning.close} title={cleanup === 'cancelProposal' ? 'Hủy lời mời reviewer' : 'Dọn lời mời hết hạn'} footer={<button className={`tl-action tl-action--primary ${buttonClass}`} disabled={blocked || !cleanup || !!cleanupReasons(s, account, cleanup).length} onClick={() => {if (cleanup) {const kind = cleanup; cleaning.close(); void execute({kind, projectId: s.projectId, proposalId: p.id});}}}>Xác nhận dọn lời mời</button>}>
      <div className="space-y-3 break-all"><p>Dự án {s.projectId}</p><p>Milestone ID {context.milestoneId.toString()} · Lần {context.attempt} · Reviewer {p.proposedReviewer}</p><p>Thao tác: {cleanup === 'cancelProposal' ? 'Hủy lời mời reviewer' : 'Dọn lời mời hết hạn'}</p><p>Reviewer chưa nhận lời mời thì không bị phạt (<Term termKey="slash">slash</Term>). Khoản giữ chỗ được trả lại. Chỉ mời người khác sau khi hệ thống đọc lại trạng thái mới trên blockchain; trạng thái cũng được đọc lại ngay trước khi bạn ký.</p></div>
    </ReviewConfirmation>
    <ReviewConfirmation wallet={account} blocked={blocked} updating={updating} intent={{kind:'acceptReview',projectId:s.projectId,proposalId:p.id}} isOpen={!!accept.prepared} onClose={accept.close} title="Xác nhận nhận đánh giá" footer={<button className={`tl-action tl-action--primary ${buttonClass}`} disabled={blocked || reasons.length > 0} onClick={() => {accept.close(); void execute({kind: 'acceptReview', projectId: s.projectId, proposalId: p.id});}}>Nhận đánh giá và khóa bảo đảm</button>}>
      <div className="space-y-3 break-words"><p className="break-all">Dự án {s.projectId} · Creator {s.creator}</p><p>Milestone {(context.milestoneId + 1n).toString()} (ID {context.milestoneId.toString()}) · Lần {context.attempt}</p>
        <p>Hạn chấp nhận: {reviewerTime(p.acceptBy)} · Hạn đánh giá: {reviewerTime(context.deadline)}</p>
        <p>Nhận nhiệm vụ này sẽ khóa 100 mUSDC làm tài sản bảo đảm cho đến khi đánh giá được xử lý. Đây là khoản khóa, không phải phí đã chi.</p>
        <p>Chỉ hết hạn không ghi nhận quyết định mới áp dụng khoản trừ cố định 10 mUSDC, ghi có cho Creator. Nhận lời mời không gia hạn đánh giá.</p>
        {s.account && sameAddress(s.account.account, account) && <p>Stake khả dụng trước: {musdc(s.account.available)} · Cần khóa: {musdc(s.account.bond)} · Còn khả dụng sau nhận: {s.account.available >= s.account.bond ? musdc(s.account.available-s.account.bond) : 'Chưa đủ bảo đảm'}. Thưởng cho quyết định hợp lệ: {musdc(s.reward)}.</p>}<p>Stake và số lượt nhận còn lại sẽ được đọc lại ngay trước khi ký.</p></div>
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
  return <section className="space-y-3 rounded-2xl border p-5"><h3 className="font-semibold">Mời reviewer</h3>
    <label className="block" htmlFor="proposal-reviewer">Ví reviewer</label><input id="proposal-reviewer" className="w-full rounded-lg border p-3" value={address} onChange={e => {setAddress(e.target.value.trim()); close();}} placeholder="0x…" autoComplete="off"/>
    <div id="proposal-reasons">{reasons.map(reason => <p key={reason}>{reason}</p>)}{address && addressReason && <p>{addressReason}</p>}{changed && <p role="alert">{TERMS_CHANGED}</p>}</div>
    {s.milestone.reviewDeadline === s.timestamp + s.minimumReviewTime && <p>Chỉ còn đúng 24 giờ: lời mời có thể không còn thời gian chấp nhận trong block sau.</p>}
    <p>Không cần stake khi được mời. Bạn vẫn có thể gửi lời mời cho ví chưa đủ stake; reviewer phải đủ stake và còn lượt nhận trước khi chấp nhận.</p>
    <SendStatus blocked={blocked} updating={updating}/>
    <button className={`tl-action tl-action--primary ${buttonClass}`} disabled={blocked && !updating || incomplete} aria-describedby="proposal-reasons" onClick={() => prepare(true)}>Mời reviewer</button>
    <ReviewConfirmation wallet={account} blocked={blocked} updating={updating} intent={{kind:'proposeReview',projectId:s.projectId,milestoneId:s.currentMilestone,reviewer:address as Address}} isOpen={!!confirm} onClose={close} title="Xác nhận lời mời đánh giá" footer={<button className={`tl-action tl-action--primary ${buttonClass}`} disabled={blocked || incomplete} onClick={() => {close(); void execute({kind: 'proposeReview', snapshot: {projectId: s.projectId, milestoneId: s.currentMilestone, attempt: s.milestone.rejectionCount + 1, deadline: s.milestone.reviewDeadline, evidenceHash: s.milestone.evidenceHash, criteriaHash: s.milestone.criteriaHash}, projectId: s.projectId, milestoneId: s.currentMilestone, reviewer: getAddress(address)});}}>Gửi lời mời đánh giá</button>}>
      <div className="space-y-3 break-all"><p>Dự án {s.projectId}</p><p>Milestone {(s.currentMilestone + 1n).toString()} (ID {s.currentMilestone.toString()}) · Lần đánh giá {s.milestone.rejectionCount + 1} / 2</p><p>Ví reviewer: {address}</p>
        <p>Hạn chấp nhận dự kiến: {reviewerTime(proposalExpiryEstimate(s))}. Hạn chính xác tính tại block giao dịch.</p><p>Hạn đánh giá: {reviewerTime(s.milestone.reviewDeadline)}</p><p>Dành trước {musdc(s.reward)} phí reviewer; chưa khóa stake của reviewer.</p></div>
    </ReviewConfirmation>
  </section>;
}
