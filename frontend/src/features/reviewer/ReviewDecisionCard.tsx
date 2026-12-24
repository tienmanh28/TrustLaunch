import {getProjectDisplayMetadata} from '../registry/projectDisplayMetadata';
import {ContextProjectLink} from '../taskFlow/TaskContext';
import {writeClipboard} from '../../utils/clipboard';
import {resourceLink as evidenceLink} from '../../utils/resourceLink';
import {ActionIcon} from '../../components/ui/ActionIcon';
import {EvidenceAction} from '../evidence/EvidenceAction';
import {StepProgress} from '../guided/Guidance';
import {useGuidedMode} from '../guided/GuidedMode';
import {ShieldCheck, Clock3, LockKeyhole} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {MAX_EVIDENCE_FILE_BYTES, prepareEvidenceFile} from '../../blockchain/evidenceFile';
import {keccak256, toBytes, type Address} from 'viem';
import {fetchVerifiedProjectMetadata} from '../../blockchain/registry';
import {decisionReasons, rationale, reviewStatus, sameAddress, sameAttempt, type ProjectReviewSnapshot, type ReviewAction} from '../../blockchain/reviewModel';
import {musdc, reviewerTime} from '../../blockchain/reviewerModel';
import {ReviewAddress} from './ReviewCards';
import {ReviewConfirmation} from './ReviewConfirmation';
import {SendStatus} from '../../components/ui/SendStatus';
import {Term} from '../../components/ui/Term';
import {MILESTONE_LABELS, PROJECT_LABELS} from '../escrow/projectLabels';
export {resourceLink as evidenceLink} from '../../utils/resourceLink';
function CopyValue({value, label}: {value: string; label: string}) {
  const [status, setStatus] = useState('');
  return <p className="review-integrity-value break-all">{label}: <span className="review-value-text" title={value}>{value || 'Chưa có'}</span> {value && <button className="tl-action tl-action--utility tl-action--copy min-h-11" aria-label={`Sao chép ${label}`} onClick={() => void writeClipboard(value).then(() => setStatus('Đã sao chép')).catch(() => setStatus('Chưa sao chép được'))}><ActionIcon kind="copy"/>Sao chép</button>} <span role="status">{status}</span></p>;
}
const button = 'min-h-11 rounded-lg px-4 py-3 text-white disabled:opacity-50';
export function ReviewDecisionCard({snapshot: s, account, blocked, updating = false, execute, chain}: {chain?: number; snapshot: ProjectReviewSnapshot; account?: Address; blocked: boolean; updating?: boolean; execute: (a: ReviewAction) => Promise<void>}) {
  const {advanced} = useGuidedMode();
  const [text, setText] = useState(''), [ack, setAck] = useState(false);
  const [prepared, setPrepared] = useState<Extract<ReviewAction, {kind: 'recordDecision'}>>();
  const [metadata, setMetadata] = useState<{title: string; criterion: string}>(), [metadataError, setMetadataError] = useState('');
  const [file, setFile] = useState<{name: string; bytes: number; windows: boolean}>(), [fileError, setFileError] = useState(''), fileRequest = useRef(0);
  const [changed, setChanged] = useState(false), [cleared, setCleared] = useState(false);
  const r = s.review, context = r.snapshot, reasons = decisionReasons(s, account);
  let payload: ReturnType<typeof rationale> | undefined; try {payload = rationale(text);} catch { /* Inline validation. */ }
  const identity = `${s.reviewId}:${context.attempt}:${context.deadline}:${context.evidenceHash}:${context.criteriaHash}`;
  useEffect(() => {if (prepared && (prepared.reviewId !== s.reviewId || !sameAttempt(prepared.snapshot, context))) setChanged(true); if (prepared || text || ack) setCleared(true); setPrepared(undefined); setText(''); setAck(false); fileRequest.current++; setFile(undefined); setFileError('');}, [account, identity]);
  useEffect(() => {
    let valid = true; setMetadata(undefined); setMetadataError('');
    if (s.metadataURI && s.metadataHash) void fetchVerifiedProjectMetadata(s.metadataURI, s.metadataHash).then(({metadata: m}) => {
      const criterion = m.milestones[Number(context.milestoneId)]?.criteria;
      if (!criterion || keccak256(toBytes(criterion)) !== context.criteriaHash) throw new Error('Tiêu chí không khớp hash của lần đánh giá.');
      if (valid) setMetadata({title: m.title, criterion});
    }).catch(() => {if (valid) setMetadataError('Không xác minh được metadata/tiêu chí; chỉ hash on-chain khả dụng.');});
    return () => {valid = false;};
  }, [s.metadataURI, s.metadataHash, identity]);
  const display = getProjectDisplayMetadata(s.projectId, metadata);
  const incomplete = reasons.length > 0 || !payload || !ack;
  useEffect(() => {if (reasons.length) setPrepared(undefined);}, [s.blockHash, r.state, s.timestamp]);
  const canDecide = s.timestamp <= context.deadline && r.state === 1 && s.project.openReview === s.reviewId && sameAddress(account, r.assignedReviewer);
  const link = evidenceLink(s.milestone.evidenceURI), label = prepared?.approved ? 'Duyệt milestone' : 'Từ chối milestone';
  /** The file's text goes through the same rule as typed text; only the copying by hand, which loses the last line break, is gone. */
  const loadFile = async (picked?: File) => {
    const request = ++fileRequest.current; setFileError(''); if (!picked) return;
    try {
      if (!picked.size || picked.size > MAX_EVIDENCE_FILE_BYTES) throw Error('size');
      const loaded = prepareEvidenceFile(picked.name, new Uint8Array(await picked.arrayBuffer()));
      if (request !== fileRequest.current) return;
      setCleared(false); setPrepared(undefined); setText(loaded.preview); setFile({name: loaded.name, bytes: loaded.byteLength, windows: /\r/.test(loaded.preview)});
    } catch {if (request === fileRequest.current) setFileError('Chưa dùng được file này. Cần file văn bản UTF-8, từ 1 byte đến 1 MB. Lý do đang có trong ô vẫn giữ nguyên.');}
  };
  const download = () => {
    if (!payload) return;
    const url = URL.createObjectURL(new Blob([payload.text], {type: 'text/plain;charset=utf-8'}));
    const a = document.createElement('a'); a.href = url; a.download = `review-${context.attempt}-rationale.txt`; a.click(); URL.revokeObjectURL(url);
  };
  return <article className="review-decision-card min-w-0 space-y-3 rounded-2xl border p-5" aria-label="Đánh giá milestone">
    {canDecide && <><StepProgress current={!ack ? 1 : !payload ? 2 : 3} total={3} label={!ack ? 'Kiểm tra bằng chứng' : !payload ? 'Nhập lý do quyết định' : 'Xem lại và xác nhận'}/><p>Bạn đã nhận nhiệm vụ. Không quyết định đúng hạn có thể bị phạt 10 mUSDC khi xử lý quá hạn. Chấp thuận hay từ chối đúng hạn đều phải dựa trên tiêu chí và bằng chứng.</p></>}<div className="review-task-eyebrow"><ShieldCheck size={16}/><span>NHIỆM VỤ ĐÁNH GIÁ / {reviewStatus(s)}</span></div>
    <ContextProjectLink title={s.projectId} className="tl-action tl-action--secondary tl-link tl-link--action review-project-link block break-all" to={`/sepolia/projects/${s.projectId}#review`}>Dự án {s.projectId}</ContextProjectLink>
    {display.displayTitle && <h3 className="font-semibold">{display.displayTitle}</h3>}
    {metadata && <p className="whitespace-pre-wrap break-words">Tiêu chí milestone đã xác minh: {metadata.criterion}</p>}{metadataError && <p role="status">{metadataError}</p>}
    <p>Creator: <ReviewAddress address={s.creator} label="ví Creator"/></p>
    <p className="review-task-milestone">Milestone {(context.milestoneId + 1n).toString()} {advanced && `(ID ${context.milestoneId.toString()})`} · Lần đánh giá {context.attempt} / 2</p>
    <p>Reviewer đã nhận: <ReviewAddress address={r.assignedReviewer} label="ví reviewer được phân công"/></p><p role="status">{reviewStatus(s)}</p>{r.state === 1 && <p>Đã chấp nhận lời mời · chưa quyết định milestone.</p>}
    <p className="review-task-deadline"><Clock3 size={15}/>Hạn đánh giá: {reviewerTime(context.deadline)}</p>{advanced && <p>Thời điểm gửi bằng chứng: {reviewerTime(context.deadline - 172800n)} (suy ra từ hạn và thời gian đánh giá 48 giờ cố định).</p>}
    <details open={advanced} className="space-y-3"><summary className="tl-action tl-action--disclosure">Đối chiếu dấu vân tay bằng chứng và tiêu chí</summary>{display.technicalFixtureLabel && <dl><div><dt>Dữ liệu kiểm thử</dt><dd>{display.technicalFixtureLabel}</dd></div>{metadata && <div><dt>Tên trong metadata gốc</dt><dd>{metadata.title}</dd></div>}</dl>}<CopyValue label="Hash tiêu chí milestone" value={context.criteriaHash}/><p>Nội dung tiêu chí: xem metadata đã xác minh tại trang dự án; nếu chưa có, chỉ hash tiêu chí được đọc từ chain.</p>
    <CopyValue label="Hash bằng chứng" value={context.evidenceHash}/><CopyValue label="Đường dẫn bằng chứng (URI) hiện tại" value={s.milestone.evidenceURI}/></details>
    {link && <EvidenceAction uri={s.milestone.evidenceURI} hash={context.evidenceHash} originalHref={link} context={{projectId: s.projectId, projectTitle: metadata?.title, milestone: (context.milestoneId + 1n).toString(), chain: chain?.toString(), block: s.blockNumber.toString(), reviewer: r.assignedReviewer, status: reviewStatus(s), back: `/sepolia/projects/${s.projectId}#review`, source: 'review', escrow: s.escrow}}/>}
    <details><summary className="tl-action tl-action--disclosure">Cách kiểm chứng bằng chứng</summary><p>Trang này chưa tải và chưa đối chiếu nội dung bằng chứng với hash. URI hiện tại có thể thuộc lần mới; hash phía trên thuộc lần đánh giá này.</p></details>
    {advanced && <><p>Trạng thái dự án: {PROJECT_LABELS[s.projectState] ?? 'Không xác định'}</p>
    <p>Trạng thái milestone hiện tại: {MILESTONE_LABELS[s.milestone.state] ?? 'Không xác định'}</p></>}
    <p className="review-task-collateral"><LockKeyhole size={15}/>{s.lock[2] === 1 ? `Đang khóa ${musdc(s.account?.bond ?? 100_000_000n)} bảo đảm · chưa chi tiêu.` : s.lock[2] === 2 ? 'Tài sản bảo đảm đã được giải phóng.' : 'Chưa xác minh được khóa bảo đảm.'}</p>
    {s.account && sameAddress(s.account.account, r.assignedReviewer) && <p>Stake khả dụng: {musdc(s.account.available)} · Đang hoạt động: {s.account.active.toString()} / {s.account.max.toString()}</p>}
    {canDecide ? <><div id={`decision-reasons-${s.reviewId}`}>{reasons.map(reason => <p key={reason}>{reason}</p>)}</div>
      <p>Chấp thuận xác nhận bằng chứng đáp ứng tiêu chí. Từ chối xác nhận chưa đạt: lần 1 cho phép gửi lại, lần 2 mở hoàn tiền. Quyết định hợp lệ giải phóng bảo đảm và ghi có thưởng; không tự chuyển tiền dự án về ví.</p><h3 className="font-semibold">1. Kiểm tra bằng chứng · 2. Xác nhận đã đọc</h3>
      <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0" checked={ack} onChange={e => {setCleared(false); setAck(e.target.checked); setPrepared(undefined);}}/>Tôi đã kiểm tra tiêu chí và tài liệu đúng hash bằng nguồn khác. Trang này chưa xác minh nội dung.</label>
      <h3 className="font-semibold">3. Nhập lý do · 4. Xem lại quyết định · 5. Tiếp tục đến ví</h3>
      <label className="block">Lý do quyết định (không ghi lên blockchain)<textarea className="mt-2 w-full rounded-lg border p-3" rows={4} value={text} onChange={e => {setCleared(false); setText(e.target.value); setPrepared(undefined); fileRequest.current++; setFile(undefined);}}/></label>
      <label className="block">Hoặc nạp lý do từ file (.md, .txt)<input type="file" className="mt-2 block min-h-11 w-full rounded-lg border p-2" accept=".md,.txt,text/plain,text/markdown" onChange={e => {void loadFile(e.target.files?.[0]); e.target.value = '';}}/></label>
      {file && <p role="status">Đã nạp {file.name} · {file.bytes} byte. Dấu xuống dòng cuối được giữ nguyên.{file.windows && ' File dùng kiểu xuống dòng của Windows; hash được tính theo kiểu LF, nên hãy giữ bản "Tải lý do .txt" để đối chiếu sau này.'}</p>}
      {fileError && <p role="alert">{fileError}</p>}
      <details open={advanced} className="space-y-3"><summary className="tl-action tl-action--disclosure">Cách lưu và đối chiếu lý do quyết định</summary><p>Chỉ <Term termKey="hash"/> của lý do được ghi lên blockchain, không lưu nội dung. Hãy tự giữ bản văn bản.</p><p className="text-xs">Chi tiết kỹ thuật: hash là Keccak-256 của văn bản UTF-8; CRLF/CR chuyển thành LF, giữ nguyên khoảng trắng. Văn bản chỉ ở bộ nhớ, không tự lưu hoặc pin IPFS.</p>
      {!payload && <p>Nhập lý do quyết định không rỗng.</p>}{payload && <><CopyValue label="Hash lý do" value={payload.hash}/><pre className="whitespace-pre-wrap break-words">{payload.text}</pre><button className="tl-action tl-action--secondary min-h-11" onClick={download}>Tải lý do .txt trước khi ký</button></>}</details>
      <SendStatus blocked={blocked} updating={updating}/>
      <div className="review-decision-actions flex flex-col gap-4">{[true, false].map(approved => <button key={String(approved)} className={`tl-action tl-action--primary ${button} ${approved ? 'bg-emerald-700' : 'bg-rose-700'}`} disabled={blocked && !updating || incomplete} aria-describedby={`decision-reasons-${s.reviewId}`} onClick={() => {setChanged(false); setPrepared({kind: 'recordDecision', projectId: s.projectId, reviewId: s.reviewId, snapshot: {...context}, approved, rationaleHash: payload!.hash});}}>{advanced ? approved ? 'Duyệt milestone' : 'Từ chối milestone' : approved ? 'Chấp thuận bằng chứng' : 'Yêu cầu sửa bằng chứng'}</button>)}</div>
    </> : <p>Chỉ đọc — thao tác dành cho reviewer hiện tại của đánh giá đang hoạt động.</p>}
    {cleared && <p role="alert">Lượt đánh giá đã đổi (lần mới hoặc bằng chứng mới), nên lý do và ô xác nhận cũ đã được xoá. Kiểm tra lại bằng chứng rồi nhập lại.</p>}
    {changed && <p role="alert">Lần đánh giá đã thay đổi. Đọc lại trạng thái hiện tại trước khi ký.</p>}
    <ReviewConfirmation intent={prepared} wallet={account} blocked={blocked} updating={updating} isOpen={!!prepared} onClose={() => setPrepared(undefined)} title={`Xác nhận: ${label}`} footer={<button className={`tl-action tl-action--primary ${button} ${prepared?.approved ? 'bg-emerald-700' : 'bg-rose-700'}`} disabled={blocked || incomplete} onClick={() => {
      const action = prepared; setPrepared(undefined); if (!action) return;
      if (action.reviewId !== s.reviewId || !sameAttempt(action.snapshot, context)) {setChanged(true); return;} void execute(action);
    }}>{label}</button>}>
      {prepared && <div className="space-y-3 break-all"><p>Bạn đang {prepared.approved ? 'duyệt' : 'từ chối'} milestone {(prepared.snapshot.milestoneId + 1n).toString()} (ID {prepared.snapshot.milestoneId.toString()}) của dự án {prepared.projectId}.</p>
        <p>Lần đánh giá {prepared.snapshot.attempt} · Reviewer {account}</p><p>Hạn đánh giá: {reviewerTime(prepared.snapshot.deadline)}</p><p>Hash bằng chứng: {prepared.snapshot.evidenceHash}</p><p>Hash tiêu chí: {prepared.snapshot.criteriaHash}</p><p>Hash lý do: {prepared.rationaleHash}</p>
        <p>{prepared.approved ? 'Chấp thuận milestone; không tự chốt milestone hoặc rút vốn.' : 'Từ chối milestone; lần 1 mở thời gian gửi lại bằng chứng, lần 2 mở hoàn tiền cho dự án.'}</p><p>Quyết định hợp lệ giải phóng tài sản bảo đảm và ghi có phần thưởng. Hợp đồng là nơi quyết định cuối cùng.</p></div>}
    </ReviewConfirmation>
  </article>;
}
