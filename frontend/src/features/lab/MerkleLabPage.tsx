import {useEffect, useMemo, useRef, useState} from 'react';
import {ArrowDown, Check, Copy, GitBranch, Layers, Plus, RotateCcw, ShieldCheck, Trash2, TriangleAlert} from 'lucide-react';
import {MAX_MERKLE_LEAF_BYTES, MAX_MERKLE_LEAVES} from './merkleLab';
import {changedHash, changedLeaf, describeProof, originalTrial, utf8Size,
  type MerkleJob, type MerkleReply, type MerkleSnapshot, type MerkleTrial} from './merkleLabUi';
import {labErrorText, type TextKey} from './labErrorText';
import {writeClipboard} from '../../utils/clipboard';
import {Button} from '../../components/ui/Button';
import './merkle-lab.css';
import {messages} from '../../i18n';

const t = () => messages('lab').merkleLabPage;
type Text = TextKey<ReturnType<typeof t>>;

const SAMPLE = ['a', 'b', 'c'], PAGE_SIZE = 8;
type Payload = Omit<Extract<MerkleJob, {kind: 'build'}>, 'id'> | Omit<Extract<MerkleJob, {kind: 'verify'}>, 'id'>;

export function MerkleLabPage() {
  const [leaves, setLeaves] = useState<string[]>([...SAMPLE]), [index, setIndex] = useState(0), [page, setPage] = useState(0);
  const [snapshot, setSnapshot] = useState<MerkleSnapshot | null>(null), [trial, setTrial] = useState<MerkleTrial | null>(null);
  const [busy, setBusy] = useState<'build' | 'verify' | null>(null), [valid, setValid] = useState<boolean | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({}), [systemError, setSystemError] = useState<Text | ''>('');
  const [notice, setNotice] = useState<Text>('noticeStart');
  const [copied, setCopied] = useState(false), [copyBusy, setCopyBusy] = useState(false), [focusIndex, setFocusIndex] = useState<number | null>(null);
  const worker = useRef<Worker | null>(null), epoch = useRef(0), mounted = useRef(true), latestSnapshot = useRef(snapshot);
  const leafFields = useRef(new Map<number, HTMLTextAreaElement>());
  latestSnapshot.current = snapshot;

  function dispose() {epoch.current++; worker.current?.terminate(); worker.current = null;}
  useEffect(() => {mounted.current = true; return () => {mounted.current = false; dispose();};}, []);
  useEffect(() => {
    if (focusIndex !== null) {leafFields.current.get(focusIndex)?.focus(); setFocusIndex(null);}
  }, [focusIndex]);

  const sizes = useMemo(() => leaves.map(utf8Size), [leaves]);
  const sourceIssue = !leaves.length ? t().needLeaf
    : sizes.some(size => size > MAX_MERKLE_LEAF_BYTES) ? t().leafOverLimit : '';
  const pageCount = Math.max(1, Math.ceil(leaves.length / PAGE_SIZE)), currentPage = Math.min(page, pageCount - 1);
  const path = useMemo(() => snapshot ? describeProof(snapshot.proof) : [], [snapshot]);

  function invalidateTree() {
    dispose(); setBusy(null); setSnapshot(null); setTrial(null); setValid(null);
    setErrors({}); setSystemError(''); setCopied(false);
    setNotice('noticeInputChanged');
  }
  function editTrial(change: Partial<MerkleTrial>) {
    dispose(); setBusy(null); setValid(null); setErrors({}); setSystemError('');
    setTrial(previous => previous ? {...previous, ...change} : null);
    setNotice('noticeTrialChanged');
  }
  function run(payload: Payload) {
    dispose(); const id = epoch.current;
    setValid(null); setErrors({}); setSystemError(''); setBusy(payload.kind);
    setNotice(payload.kind === 'build' ? 'noticeBuilding' : 'noticeVerifying');
    try {
      const instance = new Worker(new URL('./merkleLab.worker.ts', import.meta.url), {type: 'module'});
      worker.current = instance;
      const fail = () => {
        if (worker.current !== instance || epoch.current !== id) return;
        dispose(); setBusy(null); setSystemError('errorWorker');
        setNotice('noticeWorkerStopped');
      };
      instance.onerror = event => {event.preventDefault(); fail();};
      instance.onmessageerror = fail;
      instance.onmessage = (event: MessageEvent<MerkleReply>) => {
        if (worker.current !== instance || epoch.current !== id || event.data.id !== id) return;
        instance.terminate(); worker.current = null; setBusy(null);
        const reply = event.data;
        if (reply.kind === 'built') {
          setSnapshot(reply.snapshot); setTrial(originalTrial(reply.snapshot)); setCopied(false);
          setNotice('noticeBuilt');
        } else if (reply.kind === 'verified') {
          setValid(reply.valid); setNotice(reply.valid ? 'noticeValid' : 'noticeInvalid');
        } else if (reply.kind === 'input-error') {
          setErrors(reply.errors); setNotice('noticeFormat');
        } else {
          setSystemError('errorCompute');
          setNotice('noticeComputeStopped');
        }
      };
      instance.postMessage({...payload, id} satisfies MerkleJob);
    } catch {
      dispose(); setBusy(null); setSystemError('errorStart');
      setNotice('noticeNotStarted');
    }
  }
  function reset() {
    invalidateTree(); setLeaves([...SAMPLE]); setIndex(0); setPage(0); setFocusIndex(0);
    setNotice('noticeReset');
  }
  async function copyRoot() {
    if (!snapshot) return;
    const root = snapshot.root;
    setCopyBusy(true); setCopied(false);
    try {
      await writeClipboard(root);
      if (mounted.current && latestSnapshot.current?.root === root) setCopied(true);
    } catch {
      if (mounted.current && latestSnapshot.current?.root === root) setSystemError('errorCopy');
    } finally {if (mounted.current) setCopyBusy(false);}
  }

  return <div className="merkle-lab">
    <header className="mk-intro">
      <div className="mk-eyebrow"><GitBranch size={17} aria-hidden="true"/>{t().eyebrow}</div>
      <h1>Merkle Tree Lab</h1>
      <p>{t().intro}</p>
      <div className="mk-badges"><span>Keccak-256</span><span>{t().badgeLocal}</span><span>{t().badgeNoUpload}</span></div>
    </header>

    <div className="mk-workspace" aria-busy={busy !== null}>
      <section className="mk-panel" aria-labelledby="mk-input-title">
        <div className="mk-panel-heading"><span className="mk-step">01</span><div><h2 id="mk-input-title">{t().inputTitle}</h2><p>{t().inputHint}</p></div><span className="mk-count">{t().leafCount(leaves.length)}</span></div>
        <div className="mk-leaves">
          {leaves.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE).map((leaf, offset) => {
            const item = currentPage * PAGE_SIZE + offset, tooLarge = sizes[item] > MAX_MERKLE_LEAF_BYTES;
            return <div className={'mk-leaf' + (item === index ? ' mk-leaf-selected' : '')} key={item}>
              <div className="mk-leaf-heading"><label htmlFor={'mk-leaf-' + item}>Leaf #{item}</label><span>{t().leafSize(sizes[item])}</span>
                <button type="button" aria-label={t().removeLeaf(item)} onClick={() => {
                  invalidateTree(); const next = leaves.filter((_, i) => i !== item);
                  const selected = item < index ? index - 1 : Math.min(index, next.length - 1);
                  setLeaves(next); setIndex(Math.max(0, selected)); setPage(Math.floor(Math.max(0, item - 1) / PAGE_SIZE));
                  if (next.length) setFocusIndex(Math.max(0, Math.min(item, next.length - 1)));
                }}><Trash2 size={15} aria-hidden="true"/></button></div>
              <textarea id={'mk-leaf-' + item} ref={node => {if (node) leafFields.current.set(item, node); else leafFields.current.delete(item);}}
                rows={2} value={leaf} maxLength={MAX_MERKLE_LEAF_BYTES + 1} spellCheck={false} aria-invalid={tooLarge}
                aria-describedby={tooLarge ? 'mk-leaf-error-' + item : undefined}
                onChange={event => {invalidateTree(); setLeaves(leaves.map((value, i) => i === item ? event.target.value : value));}}/>
              {tooLarge && <p id={'mk-leaf-error-' + item} className="mk-field-error">{t().leafTooLarge}</p>}
            </div>;
          })}
        </div>
        {pageCount > 1 && <nav className="mk-pagination" aria-label={t().leafPages}>
          <button type="button" disabled={!currentPage} onClick={() => setPage(currentPage - 1)}>{t().previousPage}</button>
          <span>{t().pageOf(currentPage + 1, pageCount)}</span><button type="button" disabled={currentPage + 1 === pageCount} onClick={() => setPage(currentPage + 1)}>{t().nextPage}</button>
        </nav>}
        <button type="button" className="tl-action tl-action--secondary mk-add" disabled={leaves.length >= MAX_MERKLE_LEAVES}
          onClick={() => {invalidateTree(); const next = leaves.length; setLeaves([...leaves, '']); setPage(Math.floor(next / PAGE_SIZE)); setFocusIndex(next);}}>
          <Plus size={16} aria-hidden="true"/>{t().addLeaf}</button>
        <p className="mk-help">{t().limits}</p>
        <label className="mk-select-label" htmlFor="mk-selected-index">{t().selectedLeaf}</label>
        <select id="mk-selected-index" value={index} disabled={!leaves.length} onChange={event => {
          invalidateTree(); const next = Number(event.target.value); setIndex(next); setPage(Math.floor(next / PAGE_SIZE));
        }}>{leaves.map((_, i) => <option value={i} key={i}>Leaf #{i}</option>)}</select>
        {(sourceIssue || errors.source) && <p role="alert" className="mk-field-error">{sourceIssue || labErrorText('merkleLabUi', errors.source)}</p>}
        <div className="mk-actions">
          <Button size="sm" leftIcon={<GitBranch size={17}/>} disabled={!!sourceIssue || busy !== null}
            onClick={() => run({kind: 'build', leaves, index})}>{t().build}</Button>
          <button type="button" className="tl-action tl-action--secondary" onClick={reset}><RotateCcw size={15} aria-hidden="true"/>{t().reset}</button>
        </div>
      </section>

      <section className="mk-panel mk-output" aria-labelledby="mk-root-title">
        <div className="mk-panel-heading"><span className="mk-step">02</span><div><h2 id="mk-root-title">{t().rootTitle}</h2><p>{t().rootHint}</p></div></div>
        {!snapshot ? <div className="mk-empty">
          <div className="mk-empty-tree" aria-hidden="true"><span>a</span><span>b</span><span>c</span><ArrowDown/><strong>Merkle Root</strong></div>
          <h3>{busy === 'build' ? t().creating : t().startTitle}</h3>
          <p>{t().startHint}</p>
        </div> : <>
          <div className="mk-root-box"><div><span className="mk-eyebrow">{t().committedRoot}</span><button type="button" className="tl-action tl-action--secondary" disabled={copyBusy} onClick={copyRoot}>
            {copied ? <Check size={15} aria-hidden="true"/> : <Copy size={15} aria-hidden="true"/>}{copied ? t().copied : t().copyRoot}</button></div>
            <code data-testid="merkle-committed-root">{snapshot.root}</code>
            <p>{t().summary(snapshot.proof.leafCount, snapshot.proof.leafIndex, path.length, path.length === 1 ? '' : 's')}</p>
          </div>
          <div className="mk-path-title"><Layers size={17} aria-hidden="true"/><h3>{t().pathTitle}</h3></div>
          <div className="mk-path-leaf"><span>Leaf #{snapshot.proof.leafIndex}</span><code>{snapshot.leaf === '' ? t().emptyString : snapshot.leaf}</code></div>
          {!path.length && <p className="mk-note">{t().singleLeaf}</p>}
          <ol className="mk-path" data-testid="merkle-proof-path">{path.map(row => <li key={row.level}>
            <div className="mk-path-meta"><span>{t().pathLevel(row.level, row.width)}</span><strong>{row.position === 'left' ? t().siblingLeft : t().siblingRight}</strong></div>
            <code>{row.hash}</code>{row.duplicate && <span className="mk-duplicate">{t().duplicateLast}</span>}
          </li>)}</ol>
          <p className="mk-note">{t().pathNote}</p>
        </>}
      </section>
    </div>

    <div className="mk-live" role="status" aria-live="polite">{busy && <span className="mk-spinner" aria-hidden="true"/>}{t()[notice]}
      {busy && <button type="button" className="tl-action tl-action--secondary" onClick={() => {dispose(); setBusy(null); setNotice('noticeStopped');}}>{t().stop}</button>}
    </div>
    {systemError && <p role="alert" className="mk-system-error">{t()[systemError]}</p>}

    {snapshot && trial && <section className="mk-panel mk-verify" aria-labelledby="mk-verify-title">
      <div className="mk-panel-heading"><span className="mk-step">03</span><div><h2 id="mk-verify-title">{t().verifyTitle}</h2><p>{t().verifyHint}</p></div><ShieldCheck aria-hidden="true"/></div>
      <div className="mk-tamper" aria-label={t().tamperLabel}>
        <button type="button" onClick={() => editTrial({leaf: changedLeaf(trial.leaf)})}>{t().tamperLeaf}</button>
        <button type="button" disabled={!trial.siblingHashes.length} onClick={() => editTrial({siblingHashes: trial.siblingHashes.map((value, i) => i === 0 ? changedHash(snapshot.proof.siblings[0].hash) : value)})}>{t().tamperSibling}</button>
        <button type="button" onClick={() => editTrial({root: changedHash(snapshot.root)})}>{t().tamperRoot}</button>
        <button type="button" onClick={() => editTrial({index: String(snapshot.proof.leafCount === 1 ? 1 : (snapshot.proof.leafIndex + 1) % snapshot.proof.leafCount)})}>{t().tamperIndex}</button>
      </div>
      <div className="mk-trial-grid">
        <label>{t().trialLeaf}<textarea aria-label={t().trialLeaf} rows={2} spellCheck={false} maxLength={MAX_MERKLE_LEAF_BYTES + 1} value={trial.leaf}
          aria-invalid={!!errors.leaf} onChange={event => editTrial({leaf: event.target.value})}/></label>
        <label>Expected root<textarea aria-label="Expected root" rows={2} spellCheck={false} maxLength={130} value={trial.root}
          aria-invalid={!!errors.root} onChange={event => editTrial({root: event.target.value})}/></label>
        <label>{t().trialIndex}<input aria-label={t().trialIndex} inputMode="numeric" maxLength={16} value={trial.index}
          aria-invalid={!!errors.index} onChange={event => editTrial({index: event.target.value})}/></label>
      </div>
      {trial.root !== snapshot.root && <p className="mk-note">{t().otherRoot}</p>}
      <details className="mk-proof-editor" open><summary>{t().editableSiblings(trial.siblingHashes.length)}</summary>
        {!trial.siblingHashes.length && <p>{t().noSiblings}</p>}
        {trial.siblingHashes.map((hash, level) => <label key={level}>{t().siblingSide(level, snapshot.proof.siblings[level].position === 'left' ? t().left : t().right)}
          <input aria-label={t().siblingAtLevel(level)} spellCheck={false} maxLength={130} value={hash} aria-invalid={!!errors['sibling-' + level]}
            onChange={event => editTrial({siblingHashes: trial.siblingHashes.map((value, i) => i === level ? event.target.value : value)})}/></label>)}
      </details>
      <div className="mk-actions"><Button size="sm" leftIcon={<ShieldCheck size={17}/>} disabled={busy !== null} onClick={() => run({kind: 'verify', snapshot, trial})}>
        {t().verify}</Button>
        <button type="button" className="tl-action tl-action--secondary" onClick={() => {editTrial(originalTrial(snapshot)); setNotice('noticeRestored');}}>{t().restore}</button>
      </div>
      {Object.keys(errors).some(key => key !== 'source') && <div role="alert" className="mk-result mk-result-format" data-testid="merkle-result">
        <strong>{t().formatTitle}</strong><p>{t().formatHint}</p><ul>{Object.entries(errors).map(([key, message]) => <li key={key}>{labErrorText('merkleLabUi', message)}</li>)}</ul>
      </div>}
      {valid !== null && <div role="status" className={'mk-result ' + (valid ? 'mk-result-valid' : 'mk-result-invalid')} data-testid="merkle-result">
        {valid ? <Check size={22} aria-hidden="true"/> : <TriangleAlert size={22} aria-hidden="true"/>}
        <div><strong>{valid ? 'VALID' : 'INVALID'}</strong><p>{valid ? t().validText
          : t().invalidText}</p></div>
      </div>}
    </section>}

    <section className="mk-learning" aria-labelledby="mk-learn-title">
      <h2 id="mk-learn-title">{t().learnTitle}</h2>
      <div className="mk-learning-grid">
        <article><h3>{t().learnTree}</h3><p>{t().learnTreeText}</p></article>
        <article><h3>{t().learnConvention}</h3><p>{t().learnConventionText}</p></article>
        <article><h3>{t().learnUse}</h3><p>{t().learnUseText}</p></article>
      </div>
      <div className="mk-caution"><TriangleAlert size={21} aria-hidden="true"/><div><h3>{t().cautionTitle}</h3>
        <p>{t().cautionDuplicate}</p>
        <p>{t().cautionIndex}</p>
        <p>{t().cautionCompatibility}</p>
      </div></div>
    </section>
  </div>;
}
