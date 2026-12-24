import {useEffect, useId, useMemo, useRef, useState, type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {Check, CheckCircle2, Copy, Download, FileUp, Plus, Trash2, TriangleAlert, Undo2, WandSparkles} from 'lucide-react';
import {getAddress, isAddress, keccak256, zeroAddress, type Address} from 'viem';
import {amountLabel} from '../guided/model';
import {prepareEvidenceFile} from '../../blockchain/evidenceFile';
import {prepareProjectMetadata} from '../../blockchain/registry';
import {rationale, sameAddress} from '../../blockchain/reviewModel';
import {formatChainTime} from '../../utils/chainTime';
import {amountError, amountText, parseAmount} from './amount';
import {draftErrors, draftGoal, draftMetadata, draftTerms, emptyDraft, emptyMilestone, FUNDING_DAYS, MAX_MILESTONES, WORK_DAYS, type DraftErrors} from './createTerms';
import {downloadFile, PublicFileStep, textBytes, usePublicFile, type PublicFile} from './PublicFileStep';
import {BEGINNER_PATH} from './policy';
import {CREATE_DRAFT, forget, useSaved} from './saved';
import {focusFirstError} from './scroll';
import {current, FLOWS, lastReview, retryOf, short} from './steps';
import type {Act, Backend, CreateDraft, Examples, ProjectItem} from './types';

/** `detail`: what exactly is being signed, repeated next to the wallet. `onDone`: only after the contract has recorded it. */
export interface FooterProps {label?: string; detail?: string; prepare?: () => Act | undefined | Promise<Act | undefined>; onDone?(): void; plain?: {label: string; run(): void; busy?: boolean}}
export interface FormProps {backend: Backend; footer(props: FooterProps): ReactNode; locked: boolean}

export function Field({label, hint, error, children}: {label: string; hint?: string; error?: string; children(props: {id: string; 'aria-invalid': boolean; 'aria-describedby'?: string}): ReactNode}) {
  const id = useId(), described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  return <div className="bf-field"><label htmlFor={id}>{label}</label>{hint && <small id={`${id}-hint`}>{hint}</small>}
    {children({id, 'aria-invalid': !!error, 'aria-describedby': described || undefined})}
    {error && <p id={`${id}-error`} className="bf-problem" role="alert"><TriangleAlert aria-hidden="true"/>{error}</p>}</div>;
}
export function CopyButton({value, label}: {value: string; label: string}) {
  const [done, setDone] = useState('');
  return <span className="bf-copy"><button type="button" className="tl-action tl-action--secondary" onClick={async () => {
    try {await navigator.clipboard.writeText(value); setDone('Đã chép.');} catch {setDone(`Trình duyệt không cho chép. Bạn chép tay: ${value}`);}
  }}>{done === 'Đã chép.' ? <Check aria-hidden="true"/> : <Copy aria-hidden="true"/>}{label}</button><span role="status">{done}</span></span>;
}
function Choices({legend, value, options, onChange, disabled}: {legend: string; value: number; options: number[]; onChange(value: number): void; disabled: boolean}) {
  return <fieldset className="bf-choices" disabled={disabled}><legend>{legend}</legend>{options.map(option => <label key={option}><input type="radio" name={legend} checked={value === option} onChange={() => onChange(option)}/><span>{option} ngày</span></label>)}</fieldset>;
}

/** One field or form that an example can fill. The latest words the visitor wrote are kept; taking them back swaps, so newer words are not lost either. */
function useExample<T>(value: T, set: (value: T) => void, blank: boolean) {
  const [last, setLast] = useState<string>(), [mine, setMine] = useState<{value: T}>(), untouched = JSON.stringify(value) === last;
  return {filled: last !== undefined, untouched, replaced: !!mine,
    fill(next: T) {if (!blank && !untouched) setMine({value}); setLast(JSON.stringify(next)); set(next);},
    restore() {if (mine) set(mine.value); setMine(blank || untouched ? undefined : {value}); setLast(undefined);}};
}
/** Only where nothing is signed for real: the live backend has no `examples`, so this never appears next to a wallet. */
function ExampleButton({backend, disabled, example, fill, onRestore}: {backend: Backend; disabled: boolean; example: {filled: boolean; replaced: boolean; restore(): void}; fill(examples: Examples): void; onRestore?(): void}) {
  const {examples} = backend, button = useRef<HTMLButtonElement>(null);
  if (!examples) return null;
  return <div className="bf-inline"><button ref={button} type="button" className="tl-action tl-action--secondary" disabled={disabled} onClick={() => fill(examples)}><WandSparkles aria-hidden="true"/>Điền sẵn ví dụ</button>
    <small role="status">{!example.filled ? example.replaced && 'Đã lấy lại chữ của bạn. Bấm lần nữa để đổi lại.' : example.replaced ? 'Đã điền ví dụ thay cho chữ của bạn.' : 'Đã điền. Bạn sửa chữ nào cũng được.'}</small>
    {example.replaced && <button type="button" className="tl-action tl-action--utility" disabled={disabled} onClick={() => {example.restore(); onRestore?.(); button.current?.focus();}}><Undo2 aria-hidden="true"/>Lấy lại chữ của mình</button>}</div>;
}

export function CreateForm({backend, footer, locked, unfinished = false}: FormProps & {unfinished?: boolean}) {
  const [draft, setDraft] = useSaved<CreateDraft>(CREATE_DRAFT, emptyDraft(), !backend.simulated);
  // Someone with a project under way sees that first. Whatever is already typed here is never folded away.
  const blank = !(draft.title || draft.description || draft.milestones.some(item => item.criteria || item.amount));
  const [open, setOpen] = useState(!blank);
  const [errors, setErrors] = useState<DraftErrors>({}), [stage, setStage] = useState<'write' | 'file'>('write');
  const valid = !Object.keys(draftErrors(draft)).length;
  const file = useMemo<PublicFile | undefined>(() => {
    if (!valid) return undefined;
    const {bytes, hash} = prepareProjectMetadata(draftMetadata(draft)); return {name: 'thong-tin-du-an.json', bytes, hash};
  }, [draft, valid]);
  const state = usePublicFile(file, backend);
  const edit = (change: Partial<CreateDraft>) => {setOpen(true); setDraft({...draft, ...change});};
  const editMilestone = (index: number, change: Partial<CreateDraft['milestones'][number]>) => edit({milestones: draft.milestones.map((item, i) => i === index ? {...item, ...change} : item)});
  const many = draft.milestones.length > 1, example = useExample(draft, edit, blank);
  if (unfinished && !open) return <button type="button" className="tl-action tl-action--secondary" onClick={() => setOpen(true)}><Plus aria-hidden="true"/>Tạo dự án mới</button>;
  if (stage === 'file' && file) {
    const now = BigInt(Math.floor(Date.now() / 1000)), terms = draftTerms(draft, zeroAddress, now);
    return <><div className="bf-summary"><h3>{draft.title}</h3><p>{draft.description}</p><dl>
        <div><dt>Cần góp</dt><dd>{amountLabel(terms.fundingGoal)}</dd></div>
        <div><dt>Nhận góp vốn trong</dt><dd>{draft.fundingDays} ngày sau khi tạo</dd></div>
        {terms.milestones.map((item, index) => <div key={index}><dt>{many ? `Cột mốc ${index + 1}` : 'Làm xong khi'}</dt><dd>{draft.milestones[index].criteria}<br/>{amountLabel(item.allocation)}, nộp bằng chứng trước khoảng {formatChainTime(item.submissionDeadline)}</dd></div>)}
      </dl><button type="button" className="tl-action tl-action--utility" disabled={locked || state.busy} onClick={() => setStage('write')}>Sửa lại nội dung</button></div>
      <PublicFileStep file={file} state={state} simulated={backend.simulated}/>
      {footer(state.verified ? {prepare: () => ({via: 'create', draft, uri: state.uri}), onDone: () => forget(CREATE_DRAFT)} : {plain: {label: state.label, busy: state.busy, run: () => void state.check()}})}</>;
  }
  return <>{!backend.simulated && <details className="bf-more"><summary>Nên chuẩn bị trước những gì?</summary><ul className="bf-list">
      <li>Khoảng 10 phút, và một ví có ít ETH thử nghiệm để trả phí mạng.</li>
      <li>Một tài khoản Pinata miễn phí. Đây là nơi cất file công khai. Bạn cần nó lúc tạo dự án và lúc nộp bằng chứng.</li>
      <li>Mỗi cột mốc cần 20 mUSDC tiền công thẩm định. Token thử nhận miễn phí ngay trên trang này.</li></ul></details>}
    <ExampleButton backend={backend} disabled={locked} example={example} fill={examples => {example.fill({...draft, ...examples.draft()}); setErrors({});}} onRestore={() => setErrors({})}/>
    <Field label="Tên dự án" error={errors.title}>{props => <input {...props} value={draft.title} maxLength={120} placeholder="Ví dụ: Vườn rau trên sân thượng" onChange={event => edit({title: event.target.value})}/>}</Field>
    <Field label="Dự án làm gì?" hint="Viết vài câu để người góp vốn hiểu." error={errors.description}>{props => <textarea {...props} rows={3} maxLength={4000} value={draft.description} onChange={event => edit({description: event.target.value})}/>}</Field>
    <Choices legend="Nhận góp vốn trong" value={draft.fundingDays} options={FUNDING_DAYS} disabled={locked} onChange={fundingDays => edit({fundingDays})}/>
    {draft.milestones.map((item, index) => <div key={index} className={many ? 'bf-milestone' : 'bf-plain'}>
      {many && <h3>Cột mốc {index + 1}<button type="button" className="tl-action tl-action--utility" aria-label={`Bỏ cột mốc ${index + 1}`} onClick={() => edit({milestones: draft.milestones.filter((_, i) => i !== index)})}><Trash2 aria-hidden="true"/>Bỏ</button></h3>}
      <Field label={many ? 'Số tiền cho cột mốc này (mUSDC)' : 'Số vốn cần (mUSDC)'} error={errors[`amount-${index}`]}>{props => <input {...props} inputMode="decimal" value={item.amount} placeholder="1000" onChange={event => editMilestone(index, {amount: event.target.value})}/>}</Field>
      <Field label="Thế nào là làm xong?" hint="Người thẩm định sẽ so bằng chứng với đúng câu này." error={errors[`criteria-${index}`]}>{props => <textarea {...props} rows={2} maxLength={4000} value={item.criteria} placeholder="Ví dụ: Có 20 chậu rau đang lớn, kèm ảnh chụp và hoá đơn mua đất." onChange={event => editMilestone(index, {criteria: event.target.value})}/>}</Field>
      <Choices legend={index === 0 ? 'Làm xong trong (tính từ lúc đóng góp vốn)' : `Làm xong trong (sau cột mốc ${index})`} value={item.days} options={WORK_DAYS} disabled={locked} onChange={days => editMilestone(index, {days})}/>
    </div>)}
    {draft.milestones.length < MAX_MILESTONES && <button type="button" className="tl-action tl-action--utility" onClick={() => edit({milestones: [...draft.milestones, emptyMilestone()]})}><Plus aria-hidden="true"/>Chia thành nhiều cột mốc</button>}
    {many && valid && <p>Tổng cần góp: <strong>{amountLabel(draftGoal(draft))}</strong></p>}
    {footer({plain: {label: 'Xem lại và tiếp tục', run: () => {const found = draftErrors(draft); setErrors(found); if (Object.keys(found).length) focusFirstError(); else setStage('file');}}})}</>;
}

/** Either words typed here or a text file from the computer: both end as exact bytes with one fingerprint. */
function TextOrFile({label, hint, value, onChange, error, disabled, rows = 4, placeholder}: {label: string; hint?: string; value: TextValue; onChange(value: TextValue): void; error?: string; disabled: boolean; rows?: number; placeholder?: string}) {
  const input = useRef<HTMLInputElement>(null), [problem, setProblem] = useState('');
  return <Field label={label} hint={hint} error={problem || error}>{props => <>
    <textarea {...props} rows={rows} value={value.text} placeholder={placeholder} disabled={disabled} onChange={event => {setProblem(''); onChange({text: event.target.value});}}/>
    <span className="bf-inline"><input ref={input} type="file" accept=".txt,.md,.markdown,text/plain,text/markdown" className="sr-only" tabIndex={-1} aria-label="File chữ có sẵn" disabled={disabled} onChange={async event => {
      const file = event.target.files?.[0]; event.target.value = '';
      if (!file) return;
      try {const text = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true}).decode(prepare(file.name, new Uint8Array(await file.arrayBuffer()))); setProblem(''); onChange({text, name: file.name});}
      catch {setProblem('Trang chỉ đọc được file chữ (.txt, .md) dưới 1 MB. Ảnh và hoá đơn: bạn để đường dẫn vào trong phần chữ nhé.');}
    }}/><button type="button" className="tl-action tl-action--utility" disabled={disabled} onClick={() => input.current?.click()}><FileUp aria-hidden="true"/>Chọn file chữ có sẵn</button>
    {value.name && <small role="status">Đã lấy nội dung từ {value.name}</small>}</span></>}</Field>;
}
export interface TextValue {text: string; name?: string}
const prepare = (name: string, bytes: Uint8Array) => {prepareEvidenceFile(name, bytes); return bytes;};

export function EvidenceForm({backend, footer, locked}: FormProps) {
  const {world} = backend, m = current(world), index = Number(world.project!.currentMilestoneId);
  const [value, setValue] = useSaved<TextValue>(`evidence:${world.info?.id}:${index}:${m?.rejectionCount}`, {text: ''}, !backend.simulated);
  const [stage, setStage] = useState<'write' | 'file'>('write'), [error, setError] = useState('');
  const file = useMemo<PublicFile | undefined>(() => {
    if (!value.text.trim()) return undefined;
    const bytes = textBytes(value.text); return {name: value.name ?? `bang-chung-cot-moc-${index + 1}${m?.rejectionCount ? '-nop-lai' : ''}.md`, bytes, hash: keccak256(bytes)};
  }, [value.text, value.name, index, m?.rejectionCount]);
  const state = usePublicFile(file, backend), promise = world.info?.criteria[index], example = useExample(value, setValue, !value.text.trim());
  const refused = m?.state === 4 && lastReview(world) === 'rejected';
  return <>{promise && <blockquote className="bf-promise"><strong>Bạn đã hứa:</strong> {promise}</blockquote>}
    {refused && <blockquote className="bf-promise" data-kind="refusal">{world.refusal ? <><strong>Người thẩm định viết:</strong> {world.refusal}</> : <><strong>Vì sao chưa được duyệt?</strong> Blockchain chỉ giữ dấu vân tay của lý do. Bạn hỏi người thẩm định <span title={world.review!.review.assignedReviewer}>{short(world.review!.review.assignedReviewer)}</span> trước khi nộp lại nhé.</>}</blockquote>}
    {stage === 'write' || !file ? <><ExampleButton backend={backend} disabled={locked} example={example} fill={examples => {example.fill({text: examples.evidence(promise ?? '', retryOf(m?.rejectionCount ?? 0, world.refusal))}); setError('');}} onRestore={() => setError('')}/>
      <TextOrFile label="Bằng chứng của bạn" hint="Kể bạn đã làm gì, rồi dán đường dẫn ảnh, video hoặc hoá đơn." rows={6} value={value} error={error} disabled={locked} onChange={next => {setValue(next); setError('');}} placeholder={'Đã trồng 20 chậu rau.\nẢnh: https://…\nHoá đơn: https://…'}/>
      <details className="bf-more"><summary>Ảnh trong điện thoại thì lấy đường dẫn thế nào?</summary><p>Bạn đưa ảnh lên Google Drive, Google Photos hoặc chỗ bạn hay dùng, bật chia sẻ cho người có đường dẫn, chép đường dẫn rồi dán vào ô bên trên. Ai có đường dẫn cũng xem được, nên bạn che thông tin riêng trước nhé.</p></details>
      {footer({plain: {label: 'Tiếp tục', run: () => {
        if (!file) {setError('Bạn viết vài dòng bằng chứng hoặc chọn file nhé.'); focusFirstError(); return;}
        try {prepare(file.name, file.bytes); setStage('file');} catch {setError('Nội dung dài quá 1 MB. Bạn rút gọn giúp nhé.');}
      }}})}</>
      : <><div className="bf-summary"><h3>Nội dung sẽ nộp</h3><pre>{value.text}</pre><button type="button" className="tl-action tl-action--utility" disabled={locked || state.busy} onClick={() => setStage('write')}>Sửa lại</button></div>
        <PublicFileStep file={file} state={state} simulated={backend.simulated}/>
        {footer(state.verified ? {prepare: () => ({via: 'escrow', action: {kind: 'submitEvidence', milestoneId: BigInt(index), evidenceHash: file.hash, evidenceURI: state.uri}})}
          : {plain: {label: state.label, busy: state.busy, run: () => void state.check()}})}</>}</>;
}

export function InviteForm({backend, footer, locked}: FormProps) {
  const {review} = backend.world;
  const [address, setAddress] = useState(''), [errors, setErrors] = useState<{address?: string; sure?: string}>({});
  // The contract refuses a reviewer without a free 100 mUSDC deposit, and time runs out while the invitation is open. So say it now.
  const [deposit, setDeposit] = useState<'none' | 'checking' | 'enough' | 'short' | 'unknown'>('none'), [sure, setSure] = useState(false), asked = useRef<Promise<typeof deposit>>(undefined), id = useId();
  const problem = (value: string) => !isAddress(value) ? 'Địa chỉ ví bắt đầu bằng 0x và có 42 ký tự. Bạn dán lại giúp nhé.'
    : [zeroAddress, review?.creator, review?.escrow].some(item => item && sameAddress(item, value)) ? 'Bạn không tự thẩm định dự án của mình được. Hãy mời ví của người khác.' : backend.reviewerReason?.(value) ?? '';
  const example = useExample(address, setAddress, !address), suggested = !!backend.examples && sameAddress(address, backend.examples.reviewer);
  useEffect(() => {
    setSure(false); setDeposit('none'); asked.current = undefined;
    if (suggested || problem(address) || !backend.reviewerState) return;
    let live = true; setDeposit('checking');
    asked.current = backend.reviewerState(address as Address).then(state => state.available >= 100_000_000n ? 'enough' as const : 'short' as const, () => 'unknown' as const);
    void asked.current.then(result => {if (live) setDeposit(result);});
    return () => {live = false;};
  }, [address]);
  return <><ExampleButton backend={backend} disabled={locked} example={example} fill={examples => {example.fill(examples.reviewer); setErrors({});}} onRestore={() => setErrors({})}/>
    <Field label="Địa chỉ ví người thẩm định" hint={backend.simulated ? 'Ví dụ là ví của vai Người thẩm định trong bản mô phỏng này. Người này đặt cọc khi nhận việc.' : 'Hỏi họ địa chỉ ví bắt đầu bằng 0x. Nên chọn người không quen biết bạn, để người góp vốn tin kết quả.'} error={errors.address}>
    {props => <input {...props} value={address} disabled={locked} autoComplete="off" spellCheck={false} placeholder="0x…" onChange={event => {setAddress(event.target.value.trim()); setErrors({});}}/>}</Field>
    {deposit === 'checking' && <p className="bf-note" role="status">Đang xem ví này đã đặt cọc chưa…</p>}
    {deposit === 'enough' && <p className="bf-ok" role="status"><CheckCircle2 aria-hidden="true"/>Ví này đã đặt cọc, nhận việc được ngay.</p>}
    {deposit === 'unknown' && <p className="bf-warn" role="status"><TriangleAlert aria-hidden="true"/>Chưa đọc được tiền cọc của ví này. Bạn hỏi họ đã đặt cọc 100 mUSDC chưa rồi hãy mời.</p>}
    {deposit === 'short' && <><p className="bf-warn" role="status"><TriangleAlert aria-hidden="true"/>Ví này chưa đủ 100 mUSDC tiền cọc nên chưa nhận việc được. Tốt nhất là chờ họ đặt cọc xong rồi mời, vì lời mời có hạn và thường không đủ thời gian mời người thứ hai.</p>
      <label className="bf-check"><input type="checkbox" checked={sure} disabled={locked} aria-invalid={!!errors.sure} aria-describedby={errors.sure ? `${id}-sure` : undefined} onChange={event => {setSure(event.target.checked); setErrors({});}}/><span>Mình vẫn muốn mời ví này và sẽ nhắc họ đặt cọc ngay.</span></label>
      {errors.sure && <p id={`${id}-sure`} className="bf-problem" role="alert"><TriangleAlert aria-hidden="true"/>{errors.sure}</p>}</>}
    {!backend.simulated && <details className="bf-more"><summary>Chưa biết mời ai?</summary><p>Trang chưa có danh sách người thẩm định. Bạn rủ một người có ví và gửi họ đường dẫn này. Họ đặt cọc xong thì gửi lại bạn địa chỉ ví.</p>
      <CopyButton label="Chép đường dẫn cho người thẩm định" value={`${location.origin}${BEGINNER_PATH}/${FLOWS.reviewer.path}`}/></details>}
    {footer({prepare: async () => {
      const found = problem(address); setErrors({address: found}); if (found) {focusFirstError(); return undefined;}
      if (await asked.current === 'short' && !sure) {setDeposit('short'); setErrors({sure: 'Bạn đánh dấu ô này nếu vẫn muốn mời, hoặc điền ví khác.'}); focusFirstError(); return undefined;}
      return {via: 'review', action: {kind: 'proposeReview', projectId: review!.projectId, milestoneId: review!.currentMilestone, reviewer: getAddress(address),
        snapshot: {projectId: review!.projectId, milestoneId: review!.currentMilestone, attempt: review!.milestone.rejectionCount + 1, deadline: review!.milestone.reviewDeadline, evidenceHash: review!.milestone.evidenceHash, criteriaHash: review!.milestone.criteriaHash}}};
    }})}</>;
}

export function ProjectList({items, action, onPick, empty}: {items?: ProjectItem[]; action: string | ((item: ProjectItem) => string); onPick(id: ProjectItem['id']): void; empty: string}) {
  if (!items) return <p role="status">Đang tìm dự án trên blockchain…</p>;
  if (!items.length) return <p>{empty}</p>;
  return <ul className="bf-projects">{items.map(item => {const {id, title, state} = item; return <li key={id}><button type="button" onClick={() => onPick(id)}>
    <strong>{title}</strong><span>{amountLabel(state.totalContributed)} trên {amountLabel(state.fundingGoal)}</span>
    <progress max={100} value={Number(state.totalContributed * 100n / (state.fundingGoal || 1n))} aria-label={`Đã góp ${state.totalContributed * 100n / (state.fundingGoal || 1n)}%`}/>
    {state.projectState === 0 && <small>Góp trước {formatChainTime(state.fundingDeadline)}</small>}<em>{typeof action === 'string' ? action : action(item)}</em></button></li>;})}</ul>;
}
export function ProjectFacts({backend}: {backend: Backend}) {
  const {info, project: s} = backend.world;
  if (!info || !s) return null;
  return <div className="bf-summary"><h3>{info.title ?? `Dự án ${short(info.id)}`}</h3>{info.description && <p>{info.description}</p>}
    {!info.title && <p className="bf-warn"><TriangleAlert aria-hidden="true"/>Chưa tải được mô tả dự án, hoặc mô tả không khớp với dấu vân tay đã khoá. Bạn chưa nên góp tiền hay nhận việc.</p>}
    <dl>{info.criteria.map((criterion, index) => <div key={index}><dt>{info.criteria.length > 1 ? `Cột mốc ${index + 1}` : 'Làm xong khi'}</dt><dd>{criterion}<br/>{amountLabel(s.milestones[index].allocation)}, nộp trước {formatChainTime(s.milestones[index].submissionDeadline)}</dd></div>)}
      <div><dt>Chủ dự án</dt><dd title={s.creator}>{short(s.creator)}</dd></div></dl></div>;
}

export function FundForm({backend, footer, locked, amount, onAmount}: FormProps & {amount: string; onAmount(value: string): void}) {
  const s = backend.world.project!, balance = backend.world.me?.balance ?? 0n, left = s.fundingGoal - s.totalContributed, [error, setError] = useState('');
  const max = left < balance ? left : balance;
  const problem = () => {
    const invalid = amountError(amount); if (invalid) return amount.trim() ? invalid : 'Bạn nhập số tiền muốn góp nhé.';
    const value = parseAmount(amount);
    return value > left ? `Dự án chỉ còn cần ${amountLabel(left)}.` : value > balance ? `Ví bạn chỉ có ${amountLabel(balance)}.` : '';
  };
  return <><ProjectFacts backend={backend}/><Field label="Bạn muốn góp bao nhiêu? (mUSDC)" hint={`Dự án còn cần ${amountLabel(left)}. Ví bạn có ${amountLabel(balance)}.`} error={error}>
    {props => <input {...props} inputMode="decimal" value={amount} disabled={locked} placeholder="100" onChange={event => {onAmount(event.target.value); setError('');}}/>}</Field>
    <div className="bf-inline">{[100_000_000n, 500_000_000n].filter(value => value < max).map(value => <button type="button" key={`${value}`} className="tl-action tl-action--utility" disabled={locked} onClick={() => {onAmount(`${value / 1_000_000n}`); setError('');}}>{`${value / 1_000_000n}`}</button>)}
      <button type="button" className="tl-action tl-action--utility" disabled={locked || max <= 0n} onClick={() => {onAmount(amountText(max)); setError('');}}>Nhiều nhất có thể</button></div>
    {footer({prepare: () => {
      const found = problem(); setError(found); if (found) {focusFirstError(); return undefined;}
      const value = parseAmount(amount);
      return {via: 'escrow', action: {kind: s.accountAllowance >= value ? 'contribute' : 'approve', amount: value}};
    }})}</>;
}

/** A text that may be longer than its box says so, because a box cut in the middle of a line looks complete on a phone. */
function LongText({text, label}: {text: string; label: string}) {
  const box = useRef<HTMLPreElement>(null), [more, setMore] = useState(false);
  const look = () => {const item = box.current; if (item) setMore(item.scrollHeight - item.scrollTop - item.clientHeight > 8);};
  useEffect(() => {look(); window.addEventListener('resize', look); return () => window.removeEventListener('resize', look);}, [text]);
  return <><pre ref={box} tabIndex={0} aria-label={label} onScroll={look}>{text}</pre>{more && <p className="bf-note">Còn nữa, bạn cuộn xuống trong khung để đọc hết.</p>}</>;
}

export function DecideForm({backend, footer, locked}: FormProps) {
  const {world} = backend, review = world.review!, index = Number(review.review.snapshot.milestoneId), criterion = world.info?.criteria[index], m = world.project!.milestones[index];
  const [value, setValue] = useSaved<TextValue>(`reason:${review.reviewId}`, {text: ''}, !backend.simulated);
  const [approved, setApproved] = useState<boolean>(), [ack, setAck] = useState(false), [errors, setErrors] = useState<{text?: string; choice?: string; ack?: string}>({});
  const [evidence, setEvidence] = useState<{status: 'loading' | 'match' | 'mismatch' | 'missing'; text?: string}>({status: 'loading'}), [attempt, setAttempt] = useState(0), id = useId();
  useEffect(() => {
    let live = true; setEvidence({status: 'loading'});
    backend.loadText(m.evidenceURI).then(file => {if (live) setEvidence({status: file.hash === m.evidenceHash ? 'match' : 'mismatch', text: file.text});}).catch(() => {if (live) setEvidence({status: 'missing'});});
    return () => {live = false;};
  }, [m.evidenceURI, m.evidenceHash, attempt]);
  // An example that nobody has edited follows the decision, so that the words never argue against it.
  const example = useExample(value, setValue, !value.text.trim());
  const fillReason = (examples: Examples, pass: boolean) => {example.fill({text: examples.reason(criterion ?? '', pass, retryOf(m.rejectionCount, world.refusal))}); setErrors(before => ({...before, text: undefined}));};
  const decide = (pass: boolean) => {setApproved(pass); setErrors(before => ({...before, choice: undefined})); if (backend.examples && example.untouched) fillReason(backend.examples, pass);};
  const chain = backend.simulated ? 'blockchain mô phỏng' : 'blockchain', readable = evidence.status === 'match' && !!criterion;
  return <><div className="bf-compare"><section><h3>Lời hứa</h3>{criterion ? <p>{criterion}</p> : <p className="bf-warn"><TriangleAlert aria-hidden="true"/>Chưa đọc được lời hứa đúng với bản đã khoá trên {chain}. Bạn chưa thể chọn Đạt khi chưa biết họ hứa gì.</p>}{!criterion && <button type="button" className="tl-action tl-action--utility" onClick={() => void backend.refresh()}>Tải lại lời hứa</button>}</section>
    <section><h3>Bằng chứng</h3>{evidence.status === 'loading' ? <p role="status">Đang tải bằng chứng…</p> : evidence.status === 'match' ? <><LongText text={evidence.text ?? ''} label="Nội dung bằng chứng"/><p className="bf-ok"><CheckCircle2 aria-hidden="true"/>Nội dung đúng với bản đã khoá trên {chain}.</p></>
      : <><p className="bf-problem" role="alert"><TriangleAlert aria-hidden="true"/>{evidence.status === 'missing' ? 'Chưa tải được bằng chứng.' : 'File này đã bị thay đổi so với bản khoá trên ' + chain + '.'} Bạn chưa thể chọn Đạt khi chưa đọc được bản đúng.</p><button type="button" className="tl-action tl-action--utility" onClick={() => setAttempt(attempt + 1)}>Tải lại bằng chứng</button></>}</section></div>
    <ExampleButton backend={backend} disabled={locked} example={example} fill={examples => fillReason(examples, approved ?? true)} onRestore={() => setErrors(before => ({...before, text: undefined}))}/>
    <TextOrFile label="Lý do của bạn" hint={backend.simulated ? 'Chủ dự án sẽ đọc được lý do này. Ở bản thật, blockchain chỉ giữ dấu vân tay, nên bạn tự gửi bản gốc cho họ.' : 'Blockchain chỉ giữ dấu vân tay của lý do. Bạn lưu bản gốc và gửi cho chủ dự án, vì họ không đọc được nó ở đây.'} value={value} error={errors.text} disabled={locked} onChange={next => {setValue(next); setErrors({...errors, text: undefined});}} rows={3} placeholder="Ví dụ: Ảnh có đủ 20 chậu rau, hoá đơn khớp số lượng."/>
    <fieldset className="bf-decision" disabled={locked} aria-describedby={errors.choice ? `${id}-choice` : undefined}><legend>Quyết định của bạn</legend>
      <label><input type="radio" name={`${id}-decision`} checked={approved === true} disabled={!readable} aria-invalid={!!errors.choice} onChange={() => decide(true)}/><span>Đạt, trả tiền cho dự án</span></label>
      <label><input type="radio" name={`${id}-decision`} checked={approved === false} aria-invalid={!!errors.choice} onChange={() => decide(false)}/><span>{m.rejectionCount > 0 ? 'Chưa đạt, dự án dừng và hoàn tiền' : 'Chưa đạt, cần làm lại'}</span></label>
      {errors.choice && <p id={`${id}-choice`} className="bf-problem" role="alert"><TriangleAlert aria-hidden="true"/>{errors.choice}</p>}</fieldset>
    <label className="bf-check"><input type="checkbox" checked={ack} disabled={locked} aria-invalid={!!errors.ack} aria-describedby={errors.ack ? `${id}-ack` : undefined} onChange={event => {setAck(event.target.checked); setErrors({...errors, ack: undefined});}}/><span>Mình đã xem bằng chứng và so với lời hứa. Mình hiểu là quyết định rồi không đổi được.</span></label>
    {errors.ack && <p id={`${id}-ack`} className="bf-problem" role="alert"><TriangleAlert aria-hidden="true"/>{errors.ack}</p>}
    {value.text.trim() && <button type="button" className="tl-action tl-action--utility" onClick={() => downloadFile({name: 'ly-do.txt', bytes: textBytes(rationale(value.text).text)})}><Download aria-hidden="true"/>Lưu bản gốc lý do về máy</button>}
    {footer({label: approved === undefined ? undefined : `Gửi quyết định: ${approved ? 'Đạt' : 'Chưa đạt'}`, detail: approved === undefined ? undefined : `Quyết định: ${approved ? 'Đạt' : 'Chưa đạt'}`, prepare: () => {
      const found = {text: value.text.trim() ? undefined : 'Bạn viết giúp một câu lý do nhé.', choice: approved === undefined || approved && !readable ? 'Bạn chọn Đạt hoặc Chưa đạt nhé.' : undefined, ack: ack ? undefined : 'Bạn đánh dấu ô này sau khi đã xem bằng chứng nhé.'};
      setErrors(found); if (found.text || found.choice || found.ack) {focusFirstError(); return undefined;}
      backend.publish?.(textBytes(rationale(value.text).text));
      return {via: 'review', action: {kind: 'recordDecision', projectId: review.projectId, reviewId: review.reviewId, snapshot: review.review.snapshot, approved: approved!, rationaleHash: rationale(value.text).hash}};
    }})}</>;
}
