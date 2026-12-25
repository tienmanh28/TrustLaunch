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
import {messages} from '../../i18n';

const t = () => messages('sepolia').reviewDecisionCard;
export {resourceLink as evidenceLink} from '../../utils/resourceLink';
function CopyValue({value, label}: {value: string; label: string}) {
  const [status, setStatus] = useState('');
  return <p className="review-integrity-value break-all">{label}: <span className="review-value-text" title={value}>{value || t().none}</span> {value && <button className="tl-action tl-action--utility tl-action--copy min-h-11" aria-label={t().copyLabel(label)} onClick={() => void writeClipboard(value).then(() => setStatus(t().copied)).catch(() => setStatus(t().copyFailed))}><ActionIcon kind="copy"/>{t().copy}</button>} <span role="status">{status}</span></p>;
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
      if (!criterion || keccak256(toBytes(criterion)) !== context.criteriaHash) throw new Error(t().criteriaMismatch);
      if (valid) setMetadata({title: m.title, criterion});
    }).catch(() => {if (valid) setMetadataError(t().metadataUnverified);});
    return () => {valid = false;};
  }, [s.metadataURI, s.metadataHash, identity]);
  const display = getProjectDisplayMetadata(s.projectId, metadata);
  const incomplete = reasons.length > 0 || !payload || !ack;
  useEffect(() => {if (reasons.length) setPrepared(undefined);}, [s.blockHash, r.state, s.timestamp]);
  const canDecide = s.timestamp <= context.deadline && r.state === 1 && s.project.openReview === s.reviewId && sameAddress(account, r.assignedReviewer);
  const link = evidenceLink(s.milestone.evidenceURI), label = prepared?.approved ? t().approveMilestone : t().rejectMilestone;
  /** The file's text goes through the same rule as typed text; only the copying by hand, which loses the last line break, is gone. */
  const loadFile = async (picked?: File) => {
    const request = ++fileRequest.current; setFileError(''); if (!picked) return;
    try {
      if (!picked.size || picked.size > MAX_EVIDENCE_FILE_BYTES) throw Error('size');
      const loaded = prepareEvidenceFile(picked.name, new Uint8Array(await picked.arrayBuffer()));
      if (request !== fileRequest.current) return;
      setCleared(false); setPrepared(undefined); setText(loaded.preview); setFile({name: loaded.name, bytes: loaded.byteLength, windows: /\r/.test(loaded.preview)});
    } catch {if (request === fileRequest.current) setFileError(t().fileUnusable);}
  };
  const download = () => {
    if (!payload) return;
    const url = URL.createObjectURL(new Blob([payload.text], {type: 'text/plain;charset=utf-8'}));
    const a = document.createElement('a'); a.href = url; a.download = `review-${context.attempt}-rationale.txt`; a.click(); URL.revokeObjectURL(url);
  };
  return <article className="review-decision-card min-w-0 space-y-3 rounded-2xl border p-5" aria-label={t().label}>
    {canDecide && <><StepProgress current={!ack ? 1 : !payload ? 2 : 3} total={3} label={!ack ? t().stepCheck : !payload ? t().stepReason : t().stepConfirm}/><p>{t().accepted}</p></>}<div className="review-task-eyebrow"><ShieldCheck size={16}/><span>{t().eyebrow(reviewStatus(s))}</span></div>
    <ContextProjectLink title={s.projectId} className="tl-action tl-action--secondary tl-link tl-link--action review-project-link block break-all" to={`/sepolia/projects/${s.projectId}#review`}>{t().project(s.projectId)}</ContextProjectLink>
    {display.displayTitle && <h3 className="font-semibold">{display.displayTitle}</h3>}
    {metadata && <p className="whitespace-pre-wrap break-words">{t().verifiedCriteria(metadata.criterion)}</p>}{metadataError && <p role="status">{metadataError}</p>}
    <p>Creator: <ReviewAddress address={s.creator} label={t().creatorWallet}/></p>
    <p className="review-task-milestone">{t().milestoneAttempt((context.milestoneId + 1n).toString(), advanced && `(ID ${context.milestoneId.toString()})`, context.attempt)}</p>
    <p>{t().acceptedReviewer}<ReviewAddress address={r.assignedReviewer} label={t().assignedWallet}/></p><p role="status">{reviewStatus(s)}</p>{r.state === 1 && <p>{t().undecided}</p>}
    <p className="review-task-deadline"><Clock3 size={15}/>{t().reviewDeadline(reviewerTime(context.deadline))}</p>{advanced && <p>{t().submittedAt(reviewerTime(context.deadline - 172800n))}</p>}
    <details open={advanced} className="space-y-3"><summary className="tl-action tl-action--disclosure">{t().compareFingerprints}</summary>{display.technicalFixtureLabel && <dl><div><dt>{t().testData}</dt><dd>{display.technicalFixtureLabel}</dd></div>{metadata && <div><dt>{t().originalTitle}</dt><dd>{metadata.title}</dd></div>}</dl>}<CopyValue label={t().criteriaHashLabel} value={context.criteriaHash}/><p>{t().criteriaSource}</p>
    <CopyValue label={t().evidenceHashLabel} value={context.evidenceHash}/><CopyValue label={t().evidenceUriLabel} value={s.milestone.evidenceURI}/></details>
    {link && <EvidenceAction uri={s.milestone.evidenceURI} hash={context.evidenceHash} originalHref={link} context={{projectId: s.projectId, projectTitle: metadata?.title, milestone: (context.milestoneId + 1n).toString(), chain: chain?.toString(), block: s.blockNumber.toString(), reviewer: r.assignedReviewer, status: reviewStatus(s), back: `/sepolia/projects/${s.projectId}#review`, source: 'review', escrow: s.escrow}}/>}
    <details><summary className="tl-action tl-action--disclosure">{t().howToVerify}</summary><p>{t().notVerified}</p></details>
    {advanced && <><p>{t().projectStatus(PROJECT_LABELS[s.projectState] ?? t().unknown)}</p>
    <p>{t().milestoneStatus(MILESTONE_LABELS[s.milestone.state] ?? t().unknown)}</p></>}
    <p className="review-task-collateral"><LockKeyhole size={15}/>{s.lock[2] === 1 ? t().locked(musdc(s.account?.bond ?? 100_000_000n)) : s.lock[2] === 2 ? t().released : t().lockUnverified}</p>
    {s.account && sameAddress(s.account.account, r.assignedReviewer) && <p>{t().availableStake(musdc(s.account.available), s.account.active.toString(), s.account.max.toString())}</p>}
    {canDecide ? <><div id={`decision-reasons-${s.reviewId}`}>{reasons.map(reason => <p key={reason}>{reason}</p>)}</div>
      <p>{t().decisionMeaning}</p><h3 className="font-semibold">{t().stepsCheck}</h3>
      <label className="flex items-start gap-3"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0" checked={ack} onChange={e => {setCleared(false); setAck(e.target.checked); setPrepared(undefined);}}/>{t().acknowledge}</label>
      <h3 className="font-semibold">{t().stepsReason}</h3>
      <label className="block">{t().reasonField}<textarea className="mt-2 w-full rounded-lg border p-3" rows={4} value={text} onChange={e => {setCleared(false); setText(e.target.value); setPrepared(undefined); fileRequest.current++; setFile(undefined);}}/></label>
      <label className="block">{t().loadFile}<input type="file" className="mt-2 block min-h-11 w-full rounded-lg border p-2" accept=".md,.txt,text/plain,text/markdown" onChange={e => {void loadFile(e.target.files?.[0]); e.target.value = '';}}/></label>
      {file && <p role="status">{t().fileLoaded(file.name, file.bytes, file.windows && t().windowsBreaks)}</p>}
      {fileError && <p role="alert">{fileError}</p>}
      <details open={advanced} className="space-y-3"><summary className="tl-action tl-action--disclosure">{t().howStored}</summary><p>{t().onlyHash(<Term termKey="hash"/>)}</p><p className="text-xs">{t().hashDetails}</p>
      {!payload && <p>{t().reasonRequired}</p>}{payload && <><CopyValue label={t().reasonHashLabel} value={payload.hash}/><pre className="whitespace-pre-wrap break-words">{payload.text}</pre><button className="tl-action tl-action--secondary min-h-11" onClick={download}>{t().downloadReason}</button></>}</details>
      <SendStatus blocked={blocked} updating={updating}/>
      <div className="review-decision-actions flex flex-col gap-4">{[true, false].map(approved => <button key={String(approved)} className={`tl-action tl-action--primary ${button} ${approved ? 'bg-emerald-700' : 'bg-rose-700'}`} disabled={blocked && !updating || incomplete} aria-describedby={`decision-reasons-${s.reviewId}`} onClick={() => {setChanged(false); setPrepared({kind: 'recordDecision', projectId: s.projectId, reviewId: s.reviewId, snapshot: {...context}, approved, rationaleHash: payload!.hash});}}>{advanced ? approved ? t().approveMilestone : t().rejectMilestone : approved ? t().approveEvidence : t().requestChanges}</button>)}</div>
    </> : <p>{t().readOnly}</p>}
    {cleared && <p role="alert">{t().attemptCleared}</p>}
    {changed && <p role="alert">{t().attemptChanged}</p>}
    <ReviewConfirmation intent={prepared} wallet={account} blocked={blocked} updating={updating} isOpen={!!prepared} onClose={() => setPrepared(undefined)} title={t().confirmTitle(label)} footer={<button className={`tl-action tl-action--primary ${button} ${prepared?.approved ? 'bg-emerald-700' : 'bg-rose-700'}`} disabled={blocked || incomplete} onClick={() => {
      const action = prepared; setPrepared(undefined); if (!action) return;
      if (action.reviewId !== s.reviewId || !sameAttempt(action.snapshot, context)) {setChanged(true); return;} void execute(action);
    }}>{label}</button>}>
      {prepared && <div className="space-y-3 break-all"><p>{t().deciding(prepared.approved ? t().approving : t().rejecting, (prepared.snapshot.milestoneId + 1n).toString(), prepared.snapshot.milestoneId.toString(), prepared.projectId)}</p>
        <p>{t().confirmAttempt(prepared.snapshot.attempt, account)}</p><p>{t().confirmDeadline(reviewerTime(prepared.snapshot.deadline))}</p><p>{t().confirmEvidenceHash(prepared.snapshot.evidenceHash)}</p><p>{t().confirmCriteriaHash(prepared.snapshot.criteriaHash)}</p><p>{t().confirmReasonHash(prepared.rationaleHash)}</p>
        <p>{prepared.approved ? t().approveEffect : t().rejectEffect}</p><p>{t().decisionEffect}</p></div>}
    </ReviewConfirmation>
  </article>;
}
