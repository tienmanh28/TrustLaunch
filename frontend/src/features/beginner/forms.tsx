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
import {draftErrors, draftGoal, draftMetadata, draftTerms, emptyDraft, emptyMilestone, FUNDING_DAYS, MAX_MILESTONES, WORK_DAYS, type DraftErrors, type Message} from './createTerms';
import {downloadFile, PublicFileStep, textBytes, usePublicFile, type PublicFile} from './PublicFileStep';
import {BEGINNER_PATH} from './policy';
import {CREATE_DRAFT, forget, useSaved} from './saved';
import {focusFirstError} from './scroll';
import {useLocale} from '../../i18n';
import {current, FLOWS, lastReview, retryOf, short} from './steps';
import type {Act, Backend, CreateDraft, Examples, ProjectItem} from './types';
import {messages} from '../../i18n';

const t = () => messages('core').forms;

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
  const [done, setDone] = useState<'copied' | 'refused'>();
  return <span className="bf-copy"><button type="button" className="tl-action tl-action--secondary" onClick={async () => {
    try {await navigator.clipboard.writeText(value); setDone('copied');} catch {setDone('refused');}
  }}>{done === 'copied' ? <Check aria-hidden="true"/> : <Copy aria-hidden="true"/>}{label}</button><span role="status">{done === 'copied' ? t().copied : done === 'refused' ? t().copyByHand(value) : ''}</span></span>;
}
function Choices({legend, value, options, onChange, disabled}: {legend: string; value: number; options: number[]; onChange(value: number): void; disabled: boolean}) {
  const name = useId();
  return <fieldset className="bf-choices" disabled={disabled}><legend>{legend}</legend>{options.map(option => <label key={option}><input type="radio" name={name} checked={value === option} onChange={() => onChange(option)}/><span>{t().days(option)}</span></label>)}</fieldset>;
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
  return <div className="bf-inline"><button ref={button} type="button" className="tl-action tl-action--secondary" disabled={disabled} onClick={() => fill(examples)}><WandSparkles aria-hidden="true"/>{t().fillExample}</button>
    <small role="status">{!example.filled ? example.replaced && t().gotWordsBack : example.replaced ? t().exampleReplaced : t().exampleFilled}</small>
    {example.replaced && <button type="button" className="tl-action tl-action--utility" disabled={disabled} onClick={() => {example.restore(); onRestore?.(); button.current?.focus();}}><Undo2 aria-hidden="true"/>{t().getWordsBack}</button>}</div>;
}

export function CreateForm({backend, footer, locked, unfinished = false}: FormProps & {unfinished?: boolean}) {
  const [draft, setDraft] = useSaved<CreateDraft>(CREATE_DRAFT, emptyDraft(), !backend.simulated);
  // Someone with a project under way sees that first. Whatever is already typed here is never folded away.
  const blank = !(draft.title || draft.description || draft.milestones.some(item => item.criteria || item.amount));
  const [open, setOpen] = useState(!blank);
  const [errors, setErrors] = useState<DraftErrors>({}), [stage, setStage] = useState<'write' | 'file'>('write');
  const locale = useLocale(), valid = !Object.keys(draftErrors(draft)).length;
  const file = useMemo<PublicFile | undefined>(() => {
    if (!valid) return undefined;
    const {bytes, hash} = prepareProjectMetadata(draftMetadata(draft)); return {name: t().metadataFile, bytes, hash};
  }, [draft, valid, locale]);
  const state = usePublicFile(file, backend);
  const edit = (change: Partial<CreateDraft>) => {setOpen(true); setDraft({...draft, ...change});};
  const editMilestone = (index: number, change: Partial<CreateDraft['milestones'][number]>) => edit({milestones: draft.milestones.map((item, i) => i === index ? {...item, ...change} : item)});
  const many = draft.milestones.length > 1, example = useExample(draft, edit, blank);
  if (unfinished && !open) return <button type="button" className="tl-action tl-action--secondary" onClick={() => setOpen(true)}><Plus aria-hidden="true"/>{t().newProject}</button>;
  if (stage === 'file' && file) {
    const now = BigInt(Math.floor(Date.now() / 1000)), terms = draftTerms(draft, zeroAddress, now);
    return <><div className="bf-summary"><h3>{draft.title}</h3><p>{draft.description}</p><dl>
        <div><dt>{t().goal}</dt><dd>{amountLabel(terms.fundingGoal)}</dd></div>
        <div><dt>{t().fundingFor}</dt><dd>{t().daysAfterCreation(draft.fundingDays)}</dd></div>
        {terms.milestones.map((item, index) => <div key={index}><dt>{many ? t().milestone(index + 1) : t().doneWhen}</dt><dd>{t().criterionBefore(draft.milestones[index].criteria, amountLabel(item.allocation), formatChainTime(item.submissionDeadline))}</dd></div>)}
      </dl><button type="button" className="tl-action tl-action--utility" disabled={locked || state.busy} onClick={() => setStage('write')}>{t().editContent}</button></div>
      <PublicFileStep file={file} state={state} simulated={backend.simulated}/>
      {footer(state.verified ? {prepare: () => ({via: 'create', draft, uri: state.uri}), onDone: () => forget(CREATE_DRAFT)} : {plain: {label: state.label, busy: state.busy, run: () => void state.check()}})}</>;
  }
  return <>{!backend.simulated && <details className="bf-more"><summary>{t().prepareTitle}</summary><ul className="bf-list">
      <li>{t().prepareWallet}</li>
      <li>{t().preparePinata}</li>
      <li>{t().prepareReviewer}</li>
      <li>{t().prepareFees}</li></ul></details>}
    <ExampleButton backend={backend} disabled={locked} example={example} fill={examples => {example.fill({...draft, ...examples.draft()}); setErrors({});}} onRestore={() => setErrors({})}/>
    <Field label={t().titleLabel} error={errors.title?.()}>{props => <input {...props} value={draft.title} maxLength={120} placeholder={t().titleExample} onChange={event => edit({title: event.target.value})}/>}</Field>
    <Field label={t().descriptionLabel} hint={t().descriptionHint} error={errors.description?.()}>{props => <textarea {...props} rows={3} maxLength={4000} value={draft.description} onChange={event => edit({description: event.target.value})}/>}</Field>
    <Choices legend={t().fundingFor} value={draft.fundingDays} options={FUNDING_DAYS} disabled={locked} onChange={fundingDays => edit({fundingDays})}/>
    {draft.milestones.map((item, index) => <div key={index} className={many ? 'bf-milestone' : 'bf-plain'}>
      {many && <h3>{t().milestoneRemovable(index + 1, x => <button type="button" className="tl-action tl-action--utility" aria-label={t().removeMilestone(index + 1)} onClick={() => edit({milestones: draft.milestones.filter((_, i) => i !== index)})}>{x}</button>, <Trash2 aria-hidden="true"/>)}</h3>}
      <Field label={many ? t().milestoneAmount : t().totalAmount} error={errors[`amount-${index}`]?.()}>{props => <input {...props} inputMode="decimal" value={item.amount} placeholder="1000" onChange={event => {editMilestone(index, {amount: event.target.value}); setErrors(({[`amount-${index}`]: _, ...rest}) => rest);}}/>}</Field>
      <Field label={t().criteriaLabel} hint={t().criteriaHint} error={errors[`criteria-${index}`]?.()}>{props => <textarea {...props} rows={2} maxLength={4000} value={item.criteria} placeholder={t().criteriaExample} onChange={event => editMilestone(index, {criteria: event.target.value})}/>}</Field>
      <Choices legend={index === 0 ? t().firstWorkDays : t().nextWorkDays(index)} value={item.days} options={WORK_DAYS} disabled={locked} onChange={days => editMilestone(index, {days})}/>
    </div>)}
    {draft.milestones.length < MAX_MILESTONES && <button type="button" className="tl-action tl-action--utility" onClick={() => edit({milestones: [...draft.milestones, emptyMilestone()]})}><Plus aria-hidden="true"/>{t().splitMilestones}</button>}
    {many && valid && <p>{t().totalGoal(amountLabel(draftGoal(draft)))}</p>}
    {footer({plain: {label: t().reviewContinue, run: () => {const found = draftErrors(draft); setErrors(found); if (Object.keys(found).length) focusFirstError(); else setStage('file');}}})}</>;
}

/** Either words typed here or a text file from the computer: both end as exact bytes with one fingerprint. */
function TextOrFile({label, hint, value, onChange, error, disabled, rows = 4, placeholder}: {label: string; hint?: string; value: TextValue; onChange(value: TextValue): void; error?: string; disabled: boolean; rows?: number; placeholder?: string}) {
  const input = useRef<HTMLInputElement>(null), [unreadable, setUnreadable] = useState(false);
  return <Field label={label} hint={hint} error={unreadable ? t().textFilesOnly : error}>{props => <>
    <textarea {...props} rows={rows} value={value.text} placeholder={placeholder} disabled={disabled} onChange={event => {setUnreadable(false); onChange({text: event.target.value});}}/>
    <span className="bf-inline"><input ref={input} type="file" accept=".txt,.md,.markdown,text/plain,text/markdown" className="sr-only" tabIndex={-1} aria-label={t().textFile} disabled={disabled} onChange={async event => {
      const file = event.target.files?.[0]; event.target.value = '';
      if (!file) return;
      try {const text = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true}).decode(prepare(file.name, new Uint8Array(await file.arrayBuffer()))); setUnreadable(false); onChange({text, name: file.name});}
      catch {setUnreadable(true);}
    }}/><button type="button" className="tl-action tl-action--utility" disabled={disabled} onClick={() => input.current?.click()}><FileUp aria-hidden="true"/>{t().chooseTextFile}</button>
    {value.name && <small role="status">{t().takenFrom(value.name)}</small>}</span></>}</Field>;
}
export interface TextValue {text: string; name?: string}
const prepare = (name: string, bytes: Uint8Array) => {prepareEvidenceFile(name, bytes); return bytes;};

export function EvidenceForm({backend, footer, locked}: FormProps) {
  const {world} = backend, m = current(world), index = Number(world.project!.currentMilestoneId);
  const [value, setValue] = useSaved<TextValue>(`evidence:${world.info?.id}:${index}:${m?.rejectionCount}`, {text: ''}, !backend.simulated);
  const [stage, setStage] = useState<'write' | 'file'>('write'), [error, setError] = useState<Message>(), locale = useLocale();
  const file = useMemo<PublicFile | undefined>(() => {
    if (!value.text.trim()) return undefined;
    const bytes = textBytes(value.text); return {name: value.name ?? (m?.rejectionCount ? t().evidenceFileAgain(index + 1) : t().evidenceFile(index + 1)), bytes, hash: keccak256(bytes)};
  }, [value.text, value.name, index, m?.rejectionCount, locale]);
  const state = usePublicFile(file, backend), promise = world.info?.criteria[index], example = useExample(value, setValue, !value.text.trim());
  const refused = m?.state === 4 && lastReview(world) === 'rejected';
  return <>{promise && <blockquote className="bf-promise"><strong>{t().youPromised}</strong> {promise}</blockquote>}
    {refused && <blockquote className="bf-promise" data-kind="refusal">{world.refusal ? <><strong>{t().reviewerWrote}</strong> {world.refusal}</> : <>{t().whyRefused(<span title={world.review!.review.assignedReviewer}>{short(world.review!.review.assignedReviewer)}</span>)}</>}</blockquote>}
    {stage === 'write' || !file ? <><ExampleButton backend={backend} disabled={locked} example={example} fill={examples => {example.fill({text: examples.evidence(promise ?? '', retryOf(m?.rejectionCount ?? 0, world.refusal))}); setError(undefined);}} onRestore={() => setError(undefined)}/>
      <TextOrFile label={t().yourEvidence} hint={t().evidenceHint} rows={6} value={value} error={error?.()} disabled={locked} onChange={next => {setValue(next); setError(undefined);}} placeholder={t().evidenceExample}/>
      <details className="bf-more"><summary>{t().photoLinksTitle}</summary><p>{t().photoLinks}</p></details>
      {footer({plain: {label: t().continue, run: () => {
        if (!file) {setError(() => () => t().evidenceMissing); focusFirstError(); return;}
        try {prepare(file.name, file.bytes); setStage('file');} catch {setError(() => () => t().evidenceTooLong);}
      }}})}</>
      : <><div className="bf-summary"><h3>{t().willSubmit}</h3><pre>{value.text}</pre><button type="button" className="tl-action tl-action--utility" disabled={locked || state.busy} onClick={() => setStage('write')}>{t().edit}</button></div>
        <PublicFileStep file={file} state={state} simulated={backend.simulated}/>
        {footer(state.verified ? {prepare: () => ({via: 'escrow', action: {kind: 'submitEvidence', milestoneId: BigInt(index), evidenceHash: file.hash, evidenceURI: state.uri}})}
          : {plain: {label: state.label, busy: state.busy, run: () => void state.check()}})}</>}</>;
}

export function InviteForm({backend, footer, locked}: FormProps) {
  const {review} = backend.world;
  const [address, setAddress] = useState(''), [errors, setErrors] = useState<{address?: Message; sure?: Message}>({});
  // The contract refuses a reviewer without a free 100 mUSDC deposit, and time runs out while the invitation is open. So say it now.
  const [deposit, setDeposit] = useState<'none' | 'checking' | 'enough' | 'short' | 'unknown'>('none'), [sure, setSure] = useState(false), asked = useRef<Promise<typeof deposit>>(undefined), id = useId();
  const problem = (value: string): Message | undefined => !isAddress(value) ? () => t().addressFormat
    : [zeroAddress, review?.creator, review?.escrow].some(item => item && sameAddress(item, value)) ? () => t().notYourself
      : backend.reviewerReason?.(value) ? () => backend.reviewerReason?.(value) ?? '' : undefined;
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
    <Field label={t().reviewerAddress} hint={backend.simulated ? t().reviewerHintSim : t().reviewerHint} error={errors.address?.()}>
    {props => <input {...props} value={address} disabled={locked} autoComplete="off" spellCheck={false} placeholder="0x…" onChange={event => {setAddress(event.target.value.trim()); setErrors({});}}/>}</Field>
    {deposit === 'checking' && <p className="bf-note" role="status">{t().checkingStake}</p>}
    {deposit === 'enough' && <p className="bf-ok" role="status"><CheckCircle2 aria-hidden="true"/>{t().stakeEnough}</p>}
    {deposit === 'unknown' && <p className="bf-warn" role="status"><TriangleAlert aria-hidden="true"/>{t().stakeUnknown}</p>}
    {deposit === 'short' && <><p className="bf-warn" role="status"><TriangleAlert aria-hidden="true"/>{t().stakeShort}</p>
      <label className="bf-check"><input type="checkbox" checked={sure} disabled={locked} aria-invalid={!!errors.sure} aria-describedby={errors.sure ? `${id}-sure` : undefined} onChange={event => {setSure(event.target.checked); setErrors({});}}/><span>{t().inviteAnyway}</span></label>
      {errors.sure && <p id={`${id}-sure`} className="bf-problem" role="alert"><TriangleAlert aria-hidden="true"/>{errors.sure()}</p>}</>}
    {!backend.simulated && <details className="bf-more"><summary>{t().whoToInviteTitle}</summary><p>{t().whoToInvite}</p>
      <CopyButton label={t().copyReviewerLink} value={`${location.origin}${BEGINNER_PATH}/${FLOWS.reviewer.path}`}/></details>}
    {footer({prepare: async () => {
      const found = problem(address); setErrors({address: found}); if (found) {focusFirstError(); return undefined;}
      if (await asked.current === 'short' && !sure) {setDeposit('short'); setErrors({sure: () => t().tickOrChange}); focusFirstError(); return undefined;}
      return {via: 'review', action: {kind: 'proposeReview', projectId: review!.projectId, milestoneId: review!.currentMilestone, reviewer: getAddress(address),
        snapshot: {projectId: review!.projectId, milestoneId: review!.currentMilestone, attempt: review!.milestone.rejectionCount + 1, deadline: review!.milestone.reviewDeadline, evidenceHash: review!.milestone.evidenceHash, criteriaHash: review!.milestone.criteriaHash}}};
    }})}</>;
}

export function ProjectList({items, action, onPick, empty}: {items?: ProjectItem[]; action: string | ((item: ProjectItem) => string); onPick(id: ProjectItem['id']): void; empty: string}) {
  if (!items) return <p role="status">{t().findingProjects}</p>;
  if (!items.length) return <p>{empty}</p>;
  return <ul className="bf-projects">{items.map(item => {const {id, title, state} = item; return <li key={id}><button type="button" onClick={() => onPick(id)}>
    <strong>{title}</strong><span>{t().raisedOf(amountLabel(state.totalContributed), amountLabel(state.fundingGoal))}</span>
    <progress max={100} value={Number(state.totalContributed * 100n / (state.fundingGoal || 1n))} aria-label={t().raisedPercent(state.totalContributed * 100n / (state.fundingGoal || 1n))}/>
    {state.projectState === 0 && <small>{t().backBefore(formatChainTime(state.fundingDeadline))}</small>}<em>{typeof action === 'string' ? action : action(item)}</em></button></li>;})}</ul>;
}
export function ProjectFacts({backend}: {backend: Backend}) {
  const {info, project: s} = backend.world;
  if (!info || !s) return null;
  return <div className="bf-summary"><h3>{info.title ?? t().projectName(short(info.id))}</h3>{info.description && <p>{info.description}</p>}
    {!info.title && <p className="bf-warn"><TriangleAlert aria-hidden="true"/>{t().descriptionUnread}</p>}
    <dl>{info.criteria.map((criterion, index) => <div key={index}><dt>{info.criteria.length > 1 ? t().milestoneTerm(index + 1) : t().doneWhen}</dt><dd>{t().criterionDue(criterion, amountLabel(s.milestones[index].allocation), formatChainTime(s.milestones[index].submissionDeadline))}</dd></div>)}
      <div><dt>{t().creator}</dt><dd title={s.creator}>{short(s.creator)}</dd></div></dl></div>;
}

export function FundForm({backend, footer, locked, amount, onAmount}: FormProps & {amount: string; onAmount(value: string): void}) {
  const s = backend.world.project!, balance = backend.world.me?.balance ?? 0n, left = s.fundingGoal - s.totalContributed, [error, setError] = useState<Message>();
  const max = left < balance ? left : balance;
  const problem = (): Message | undefined => {
    if (amountError(amount)) return () => amount.trim() && amountError(amount) || t().typeAmount;
    const value = parseAmount(amount);
    return value > left ? () => t().onlyNeeds(amountLabel(left)) : value > balance ? () => t().onlyHave(amountLabel(balance)) : undefined;
  };
  return <><ProjectFacts backend={backend}/><Field label={t().howMuch} hint={t().needsAndHave(amountLabel(left), amountLabel(balance))} error={error?.()}>
    {props => <input {...props} inputMode="decimal" value={amount} disabled={locked} placeholder="100" onChange={event => {onAmount(event.target.value); setError(undefined);}}/>}</Field>
    <div className="bf-inline">{[100_000_000n, 500_000_000n].filter(value => value < max).map(value => <button type="button" key={`${value}`} className="tl-action tl-action--utility" disabled={locked} onClick={() => {onAmount(`${value / 1_000_000n}`); setError(undefined);}}>{`${value / 1_000_000n}`}</button>)}
      <button type="button" className="tl-action tl-action--utility" disabled={locked || max <= 0n} onClick={() => {onAmount(amountText(max)); setError(undefined);}}>{t().asMuchAsPossible}</button></div>
    {footer({prepare: () => {
      const found = problem(); setError(() => found); if (found) {focusFirstError(); return undefined;}
      const value = parseAmount(amount);
      return {via: 'escrow', action: {kind: s.accountAllowance >= value ? 'contribute' : 'approve', amount: value}};
    }})}</>;
}

/** A text that may be longer than its box says so, because a box cut in the middle of a line looks complete on a phone. */
function LongText({text, label}: {text: string; label: string}) {
  const box = useRef<HTMLPreElement>(null), [more, setMore] = useState(false);
  const look = () => {const item = box.current; if (item) setMore(item.scrollHeight - item.scrollTop - item.clientHeight > 8);};
  useEffect(() => {look(); window.addEventListener('resize', look); return () => window.removeEventListener('resize', look);}, [text]);
  return <><pre ref={box} tabIndex={0} aria-label={label} onScroll={look}>{text}</pre>{more && <p className="bf-note">{t().scrollForMore}</p>}</>;
}

export function DecideForm({backend, footer, locked}: FormProps) {
  const {world} = backend, review = world.review!, index = Number(review.review.snapshot.milestoneId), criterion = world.info?.criteria[index], m = world.project!.milestones[index];
  const [value, setValue] = useSaved<TextValue>(`reason:${review.reviewId}`, {text: ''}, !backend.simulated);
  const [approved, setApproved] = useState<boolean>(), [ack, setAck] = useState(false), [errors, setErrors] = useState<{text?: Message; choice?: Message; ack?: Message}>({});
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
  const chain = backend.simulated ? t().simulatedBlockchain : 'blockchain', readable = evidence.status === 'match' && !!criterion;
  return <><div className="bf-compare"><section><h3>{t().promise}</h3>{criterion ? <p>{criterion}</p> : <p className="bf-warn"><TriangleAlert aria-hidden="true"/>{t().promiseUnread(chain)}</p>}{!criterion && <button type="button" className="tl-action tl-action--utility" onClick={() => void backend.refresh()}>{t().reloadPromise}</button>}</section>
    <section><h3>{t().evidence}</h3>{evidence.status === 'loading' ? <p role="status">{t().loadingEvidence}</p> : evidence.status === 'match' ? <><LongText text={evidence.text ?? ''} label={t().evidenceContent}/><p className="bf-ok"><CheckCircle2 aria-hidden="true"/>{t().evidenceMatches(chain)}</p></>
      : <><p className="bf-problem" role="alert"><TriangleAlert aria-hidden="true"/>{evidence.status === 'missing' ? t().evidenceUnloaded : t().evidenceChanged(chain)}</p><button type="button" className="tl-action tl-action--utility" onClick={() => setAttempt(attempt + 1)}>{t().reloadEvidence}</button></>}</section></div>
    <ExampleButton backend={backend} disabled={locked} example={example} fill={examples => fillReason(examples, approved ?? true)} onRestore={() => setErrors(before => ({...before, text: undefined}))}/>
    <TextOrFile label={t().yourReason} hint={backend.simulated ? t().reasonHintSim : t().reasonHint} value={value} error={errors.text?.()} disabled={locked} onChange={next => {setValue(next); setErrors({...errors, text: undefined});}} rows={3} placeholder={t().reasonExample}/>
    <fieldset className="bf-decision" disabled={locked} aria-describedby={errors.choice ? `${id}-choice` : undefined}><legend>{t().yourDecision}</legend>
      <label><input type="radio" name={`${id}-decision`} checked={approved === true} disabled={!readable} aria-invalid={!!errors.choice} onChange={() => decide(true)}/><span>{t().passPay}</span></label>
      <label><input type="radio" name={`${id}-decision`} checked={approved === false} aria-invalid={!!errors.choice} onChange={() => decide(false)}/><span>{m.rejectionCount > 0 ? t().failStop : t().failAgain}</span></label>
      {errors.choice && <p id={`${id}-choice`} className="bf-problem" role="alert"><TriangleAlert aria-hidden="true"/>{errors.choice()}</p>}</fieldset>
    <label className="bf-check"><input type="checkbox" checked={ack} disabled={locked} aria-invalid={!!errors.ack} aria-describedby={errors.ack ? `${id}-ack` : undefined} onChange={event => {setAck(event.target.checked); setErrors({...errors, ack: undefined});}}/><span>{t().acknowledge}</span></label>
    {errors.ack && <p id={`${id}-ack`} className="bf-problem" role="alert"><TriangleAlert aria-hidden="true"/>{errors.ack()}</p>}
    {value.text.trim() && <button type="button" className="tl-action tl-action--utility" onClick={() => downloadFile({name: t().reasonFile, bytes: textBytes(rationale(value.text).text)})}><Download aria-hidden="true"/>{t().saveReason}</button>}
    {footer({label: approved === undefined ? undefined : approved ? t().sendPassed : t().sendNotPassed, detail: approved === undefined ? undefined : approved ? t().decisionPassed : t().decisionNotPassed, prepare: () => {
      const found = {text: value.text.trim() ? undefined : () => t().reasonMissing, choice: approved === undefined || approved && !readable ? () => t().choiceMissing : undefined, ack: ack ? undefined : () => t().ackMissing};
      setErrors(found); if (found.text || found.choice || found.ack) {focusFirstError(); return undefined;}
      backend.publish?.(textBytes(rationale(value.text).text));
      return {via: 'review', action: {kind: 'recordDecision', projectId: review.projectId, reviewId: review.reviewId, snapshot: review.review.snapshot, approved: approved!, rationaleHash: rationale(value.text).hash}};
    }})}</>;
}
