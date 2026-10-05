import {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {keccak256, toBytes, type Address} from 'viem';
import {fetchVerifiedProjectMetadata} from '../../blockchain/registry';
import {decisionReasons, rationale, reviewStatus, sameAddress, sameAttempt, type ProjectReviewSnapshot, type ReviewAction} from '../../blockchain/reviewModel';
import {musdc, reviewerTime} from '../../blockchain/reviewerModel';
import {ReviewAddress} from './ReviewCards';
import {ReviewConfirmation} from './ReviewConfirmation';
export function evidenceLink(uri: string): string | undefined {
  if (/^ipfs:\/\/(Qm[1-9A-HJ-NP-Za-km-z]{44}|b[a-z2-7]{20,})(\/[^?#]*)?$/.test(uri)) return `https://ipfs.io/ipfs/${uri.slice(7)}`;
  try {const u = new URL(uri); if (u.protocol === 'https:' && !u.username && !u.password) return u.href;} catch { /* Unsafe URI remains text only. */ }
}
function CopyValue({value, label}: {value: string; label: string}) {
  const [status, setStatus] = useState('');
  return <p className="break-all">{label}: {value || 'Chưa có'} {value && <button className="min-h-11 underline" aria-label={`Sao chép ${label}`} onClick={() => void navigator.clipboard.writeText(value).then(() => setStatus('Đã sao chép')).catch(() => setStatus('Chưa sao chép được'))}>Sao chép</button>} <span role="status">{status}</span></p>;
}
const button = 'min-h-11 rounded-lg px-4 py-3 text-white disabled:opacity-50';
export function ReviewDecisionCard({snapshot: s, account, blocked, execute}: {snapshot: ProjectReviewSnapshot; account?: Address; blocked: boolean; execute: (a: ReviewAction) => Promise<void>}) {
  const [text, setText] = useState(''), [ack, setAck] = useState(false);
  const [prepared, setPrepared] = useState<Extract<ReviewAction, {kind: 'recordDecision'}>>();
  const [metadata, setMetadata] = useState<{title: string; criterion: string}>(), [metadataError, setMetadataError] = useState('');
  const [changed, setChanged] = useState(false);
  const r = s.review, context = r.snapshot, reasons = decisionReasons(s, account);
  let payload: ReturnType<typeof rationale> | undefined; try {payload = rationale(text);} catch { /* Inline validation. */ }
  const identity = `${s.reviewId}:${context.attempt}:${context.deadline}:${context.evidenceHash}:${context.criteriaHash}`;
  useEffect(() => {if (prepared && (prepared.reviewId !== s.reviewId || !sameAttempt(prepared.snapshot, context))) setChanged(true); setPrepared(undefined); setText(''); setAck(false);}, [account, identity]);
  useEffect(() => {if (blocked) setPrepared(undefined);}, [blocked]);
  useEffect(() => {
    let valid = true; setMetadata(undefined); setMetadataError('');
    if (s.metadataURI && s.metadataHash) void fetchVerifiedProjectMetadata(s.metadataURI, s.metadataHash).then(({metadata: m}) => {
      const criterion = m.milestones[Number(context.milestoneId)]?.criteria;
      if (!criterion || keccak256(toBytes(criterion)) !== context.criteriaHash) throw new Error('Tiêu chí không khớp hash của lần đánh giá.');
      if (valid) setMetadata({title: m.title, criterion});
    }).catch(() => {if (valid) setMetadataError('Không xác minh được metadata/tiêu chí; chỉ hash on-chain khả dụng.');});
    return () => {valid = false;};
  }, [s.metadataURI, s.metadataHash, identity]);
  const disabled = blocked || reasons.length > 0 || !payload || !ack;
  useEffect(() => {if (reasons.length) setPrepared(undefined);}, [s.blockHash, r.state, s.timestamp]);
  const canDecide = s.timestamp <= context.deadline && r.state === 1 && s.project.openReview === s.reviewId && sameAddress(account, r.assignedReviewer);
  const link = evidenceLink(s.milestone.evidenceURI), label = prepared?.approved ? 'Approve milestone' : 'Reject milestone';
  const download = () => {
    if (!payload) return;
    const url = URL.createObjectURL(new Blob([payload.text], {type: 'text/plain;charset=utf-8'}));
    const a = document.createElement('a'); a.href = url; a.download = `review-${context.attempt}-rationale.txt`; a.click(); URL.revokeObjectURL(url);
  };
  return <article className="min-w-0 space-y-3 rounded-2xl border p-5" aria-label="Đánh giá milestone">
    <Link className="block break-all text-teal-700 underline" to={`/sepolia/projects/${s.projectId}#review`}>Dự án {s.projectId}</Link>
    {metadata && <><h3 className="font-semibold">{metadata.title}</h3><p className="whitespace-pre-wrap break-words">Tiêu chí milestone đã xác minh: {metadata.criterion}</p></>}{metadataError && <p role="status">{metadataError}</p>}
    <p>Creator: <ReviewAddress address={s.creator} label="ví Creator"/></p>
    <p>Milestone {(context.milestoneId + 1n).toString()} (ID {context.milestoneId.toString()}) · Lần đánh giá {context.attempt} / 2</p>
    <p>Reviewer đã nhận: <ReviewAddress address={r.assignedReviewer} label="ví reviewer được phân công"/></p><p role="status">{reviewStatus(s)}</p>{r.state === 1 && <p>Đã chấp nhận lời mời · chưa quyết định milestone.</p>}
    <p>Hạn đánh giá: {reviewerTime(context.deadline)}</p><p>Thời điểm gửi bằng chứng: {reviewerTime(context.deadline - 172800n)} (suy ra từ hạn và reviewPeriod 48 giờ cố định).</p>
    <CopyValue label="Hash tiêu chí milestone" value={context.criteriaHash}/><p>Nội dung tiêu chí: xem metadata đã xác minh tại trang dự án; nếu chưa có, chỉ hash tiêu chí được đọc từ chain.</p>
    <CopyValue label="Evidence hash" value={context.evidenceHash}/><CopyValue label="Evidence URI hiện tại" value={s.milestone.evidenceURI}/>
    {link && <a className="block min-h-11 text-teal-700 underline" href={link} target="_blank" rel="noopener noreferrer">Mở bằng chứng bên ngoài</a>}
    <p>Frontend chưa tải hoặc xác minh nội dung bằng chứng khớp hash. URI hiện tại có thể thuộc lần mới; hash phía trên thuộc lần đánh giá này.</p>
    <p>Trạng thái dự án escrow: {['Funding', 'Active', 'Refundable', 'Completed'][s.projectState] ?? 'Không xác định'}</p>
    <p>Trạng thái escrow milestone hiện tại: {['Pending', 'InProgress', 'Submitted', 'Approved', 'Rejected', 'Released', 'Failed'][s.milestone.state] ?? 'Không xác định'}</p>
    <p>{s.lock[2] === 1 ? `Đang khóa ${musdc(s.account?.bond ?? 100_000_000n)} bảo đảm · chưa chi tiêu.` : s.lock[2] === 2 ? 'Tài sản bảo đảm đã được giải phóng.' : 'Chưa xác minh được khóa bảo đảm.'}</p>
    {s.account && sameAddress(s.account.account, r.assignedReviewer) && <p>Stake khả dụng: {musdc(s.account.available)} · Đang hoạt động: {s.account.active.toString()} / {s.account.max.toString()}</p>}
    {canDecide ? <><div id={`decision-reasons-${s.reviewId}`}>{reasons.map(reason => <p key={reason}>{reason}</p>)}{blocked && <p>Đang xác minh trạng thái hoặc ví/mạng; chưa thể ký.</p>}</div>
      <label className="flex items-start gap-3"><input type="checkbox" className="mt-2" checked={ack} disabled={blocked} onChange={e => {setAck(e.target.checked); setPrepared(undefined);}}/>Tôi đã kiểm tra tiêu chí và tài liệu đúng hash bằng nguồn khác. Frontend chưa xác minh nội dung.</label>
      <label className="block">Lý do quyết định (off-chain)<textarea className="mt-2 w-full rounded-lg border p-3" rows={4} value={text} disabled={blocked} onChange={e => {setText(e.target.value); setPrepared(undefined);}}/></label>
      <p>Chỉ Keccak-256 của văn bản UTF-8 được gửi on-chain. CRLF/CR chuyển thành LF; giữ nguyên khoảng trắng. Văn bản chỉ ở bộ nhớ, không tự lưu hoặc pin IPFS.</p>
      {!payload && <p>Nhập lý do quyết định không rỗng.</p>}{payload && <><CopyValue label="Rationale hash" value={payload.hash}/><pre className="whitespace-pre-wrap break-words">{payload.text}</pre><button className="min-h-11 underline" onClick={download}>Tải lý do .txt trước khi ký</button></>}
      <div className="flex flex-col gap-4">{[true, false].map(approved => <button key={String(approved)} className={`${button} ${approved ? 'bg-teal-700' : 'bg-rose-700'}`} disabled={disabled} aria-describedby={`decision-reasons-${s.reviewId}`} onClick={() => {setChanged(false); setPrepared({kind: 'recordDecision', projectId: s.projectId, reviewId: s.reviewId, snapshot: {...context}, approved, rationaleHash: payload!.hash});}}>{approved ? 'Approve milestone' : 'Reject milestone'}</button>)}</div>
    </> : <p>Chỉ đọc — thao tác dành cho reviewer hiện tại của đánh giá đang hoạt động.</p>}
    {changed && <p role="alert">Review attempt has changed. Reload current state before signing.</p>}
    <ReviewConfirmation isOpen={!!prepared} onClose={() => setPrepared(undefined)} title={`Xác nhận ${label}`} footer={<button className={`${button} ${prepared?.approved ? 'bg-teal-700' : 'bg-rose-700'}`} disabled={disabled} onClick={() => {
      const action = prepared; setPrepared(undefined); if (!action) return;
      if (action.reviewId !== s.reviewId || !sameAttempt(action.snapshot, context)) {setChanged(true); return;} void execute(action);
    }}>{label}</button>}>
      {prepared && <div className="space-y-3 break-all"><p>You are {prepared.approved ? 'approving' : 'rejecting'} milestone {(prepared.snapshot.milestoneId + 1n).toString()} (ID {prepared.snapshot.milestoneId.toString()}) for Project {prepared.projectId}.</p>
        <p>Lần đánh giá {prepared.snapshot.attempt} · Reviewer {account}</p><p>Hạn đánh giá: {reviewerTime(prepared.snapshot.deadline)}</p><p>Evidence hash: {prepared.snapshot.evidenceHash}</p><p>Criteria hash: {prepared.snapshot.criteriaHash}</p><p>Rationale hash: {prepared.rationaleHash}</p>
        <p>{prepared.approved ? 'Chấp thuận milestone; không tự finalize hoặc rút vốn.' : 'Từ chối milestone; lần 1 mở thời gian gửi lại bằng chứng, lần 2 đưa dự án sang Refundable.'}</p><p>Quyết định hợp lệ giải phóng collateral và ghi có reward. Contract là authority cuối cùng.</p></div>}
    </ReviewConfirmation>
  </article>;
}
