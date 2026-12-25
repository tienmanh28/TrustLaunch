import {useEffect, useMemo, useRef, useState} from 'react';
import {Check, Copy, Pickaxe, RotateCcw} from 'lucide-react';
import {Button} from '../../components/ui/Button';
import {writeClipboard} from '../../utils/clipboard';
import {POW_DOMAIN, POW_UINT64_MAX, POW_UINT256_MAX, verifyPowProof} from './powModel';
import {createPowForm, createPowTamper, flipPowHash, powInputError, powPreset, preparePowForm, verifyPowTamper, type PowForm, type PowTamperForm} from './powLabUi';
import {labErrorText} from './labErrorText';
import {usePowSimulation} from './usePowSimulation';
import './signature-lab.css';
import './pow-lab.css';
import {messages} from '../../i18n';

const t = () => messages('lab').powLabPage;

function CopyValue({label, value, testId}: {label: string; value: string; testId?: string}) {
  const [notice, setNotice] = useState<'' | 'copied' | 'failed'>(''), active = useRef(true), latest = useRef(value); latest.current = value;
  useEffect(() => {active.current = true; setNotice(''); return () => {active.current = false;};}, [value]);
  return <div className="sig-value"><div><strong>{label}</strong><button type="button" className="tl-action tl-action--secondary" aria-label={t().copyLabel(label)}
    onClick={async () => {const captured = value; try {await writeClipboard(captured); if (active.current && latest.current === captured) setNotice('copied');}
      catch {if (active.current && latest.current === captured) setNotice('failed');}}}>
    {notice === 'copied' ? <Check size={14} aria-hidden="true"/> : <Copy size={14} aria-hidden="true"/>}{t().copy}</button></div><code data-testid={testId}>{value}</code>
    {notice && <p role="status">{notice === 'copied' ? t().copied : t().copyFailed}</p>}</div>;
}
const explains = {
  get IDLE() {return t().idle;}, get RUNNING() {return t().running;},
  get PAUSED() {return t().paused;}, get FOUND() {return t().found;},
  get EXHAUSTED() {return t().exhausted;}, get CANCELLED() {return t().cancelled;},
  get 'INPUT ERROR'() {return t().inputError;}, get 'WORKER ERROR'() {return t().workerError;},
};
export function PowLabPage() {
  const [form, setForm] = useState<PowForm>(createPowForm), simulation = usePowSimulation(), {run, pending} = simulation;
  const [tamper, setTamper] = useState<PowTamperForm | null>(null), [tamperResult, setTamperResult] = useState<ReturnType<typeof verifyPowTamper> | null>(null);
  const [tamperError, setTamperError] = useState<{path: string; message: string} | null>(null), [reverified, setReverified] = useState<boolean | null>(null);
  const preview = useMemo(() => {try {return {prepared: preparePowForm(form), error: null};} catch (error) {return {prepared: null, error: powInputError(error)};}}, [form]);
  const prepared = preview.prepared, state = preview.error ? 'INPUT ERROR' : run.state, progress = run.progress;
  const busy = run.state === 'RUNNING' || run.state === 'PAUSED', solution = run.state === 'FOUND' ? progress?.solution : null;
  const original = run.prepared, error = preview.error ?? run.error;
  function forgetProof() {setTamper(null); setTamperResult(null); setTamperError(null); setReverified(null);}
  function edit(change: Partial<PowForm>) {simulation.invalidate(); forgetProof(); setForm(previous => ({...previous, ...change}));}
  function preset(name: Parameters<typeof powPreset>[0]) {simulation.invalidate(); forgetProof(); setForm(powPreset(name));}
  function reset() {simulation.invalidate(); forgetProof(); setForm(createPowForm());}
  function tamperEdit(change: Partial<PowTamperForm>) {
    if (!original || !solution) return;
    setTamper(previous => ({...(previous ?? createPowTamper(original.template, solution)), ...change})); setTamperResult(null); setTamperError(null);
  }
  const tamperForm = original && solution ? tamper ?? createPowTamper(original.template, solution) : null;
  function field(key: Exclude<keyof PowForm, 'payload' | 'difficultyBits'>, label: string, help: string) {
    const invalid = !!error && (error.path === key || error.path === 'header.' + key || error.path === 'search.range' && ['startNonce', 'maxAttempts'].includes(key));
    return <label className="sig-field">{label}<input aria-label={label} value={form[key]} maxLength={key === 'previousHash' ? 67 : 79}
      inputMode={key === 'previousHash' ? undefined : 'numeric'} spellCheck={false} autoComplete="off" aria-invalid={invalid}
      aria-describedby={'pow-help-' + key + (invalid ? ' pow-input-error' : '')} onChange={e => edit({[key]: e.target.value})}/>
      <span className="sig-help pow-help" id={'pow-help-' + key}>{help}</span></label>;
  }
  return <div className="signature-lab pow-lab">
    <header className="sig-intro"><span className="sig-eyebrow"><Pickaxe size={17} aria-hidden="true"/>{t().eyebrow}</span>
      <h1>Proof of Work Lab</h1><p>{t().intro}</p>
      <div className="sig-badges"><span>Educational simulation</span><span>{t().badgeHash}</span><span>{t().badgeOffline}</span></div></header>
    <div className="sig-panel pow-presets"><div><h2>{t().presetsTitle}</h2><p>{t().presetsHint}</p></div>
      <div className="pow-actions"><Button variant="outline" size="sm" onClick={() => preset('reference')}>{t().presetReference}</Button>
        <Button variant="outline" size="sm" onClick={() => preset('exhausted')}>{t().presetExhausted}</Button>
        <Button variant="outline" size="sm" onClick={() => preset('controls')}>{t().presetControls}</Button>
        <Button variant="outline" size="sm" onClick={reset} leftIcon={<RotateCcw size={15}/>}>{t().resetSample}</Button></div></div>
    <div className="pow-workspace">
      <section className="sig-panel" aria-labelledby="pow-header-title"><h2 id="pow-header-title">01 · Block Header Explorer</h2>
        <p className="sig-help">{t().headerHint}</p>
        <label className="sig-field">Payload UTF-8<textarea aria-label="Payload UTF-8" value={form.payload} rows={3} maxLength={1025} spellCheck={false}
          aria-invalid={error?.path === 'payload'} aria-describedby={'pow-payload-help' + (error?.path === 'payload' ? ' pow-input-error' : '')} onChange={e => edit({payload: e.target.value})}/>
          <span className="sig-help pow-help" id="pow-payload-help">{t().payloadHelp}</span></label>
        {field('previousHash', 'Previous hash', t().previousHashHelp)}
        <div className="sig-fields">{field('height', 'Block height', t().heightHelp)}
          {field('startNonce', 'Start nonce', t().startNonceHelp)}</div>
        <div className="sig-fields"><label className="sig-field">Difficulty bits<select aria-label="Difficulty bits" value={form.difficultyBits} onChange={e => edit({difficultyBits: e.target.value})}>
          {Array.from({length: 20}, (_, i) => <option key={i + 1} value={i + 1}>{t().difficultyBits(i + 1)}</option>)}</select></label>
          {field('maxAttempts', 'Attempt budget', t().maxAttemptsHelp)}</div>
        {error && <div role="alert" id="pow-input-error" className="sig-state sig-input-error" data-testid="pow-input-error"><strong>INPUT ERROR</strong><p>{labErrorText('powLabUi', error.message)}</p><code>{error.path}</code></div>}
        {prepared && <div data-testid="pow-header-preview"><dl className="pow-data-grid"><div><dt>Domain / version · 19 bytes</dt><dd><code>{POW_DOMAIN.slice(0, -1)} + 00</code></dd></div>
          <div><dt>{t().currentDifficulty}</dt><dd data-testid="pow-difficulty">{t().difficultyBits(prepared.difficultyBits)}</dd></div>
          <div><dt>{t().previewNonce}</dt><dd>{prepared.startNonce.toString()}</dd></div></dl>
          <CopyValue label="Payload hash" value={prepared.template.payloadHash} testId="pow-payload-hash"/>
          <CopyValue label="Target · uint256 hex" value={prepared.targetHex} testId="pow-target"/>
          <p className="sig-help" data-testid="pow-probability">{t().probability(prepared.probabilityDenominator.toString())}</p>
          <p className="sig-help">{t().targetHelp}</p>
          <details><summary>{t().serialization}</summary><p className="sig-help">{t().serializationHelp}</p>
            <pre data-testid="pow-header-bytes">{prepared.headerHex}</pre><CopyValue label={t().previewHash} value={prepared.initialHash} testId="pow-preview-hash"/></details></div>}
      </section>
      <section className="sig-panel" aria-labelledby="pow-search-title"><h2 id="pow-search-title">02 · Nonce Search</h2>
        <p className="sig-help">{t().searchHint}</p>
        <div className="pow-actions"><Button size="sm" disabled={busy || !prepared} onClick={() => {forgetProof(); simulation.start(form);}}>{t().start}</Button>
          <Button variant="outline" size="sm" disabled={run.state !== 'RUNNING' || !!pending} onClick={simulation.pause}>Pause</Button>
          <Button variant="outline" size="sm" disabled={run.state !== 'PAUSED' || !!pending} onClick={simulation.resume}>Resume</Button>
          <Button variant="outline" size="sm" disabled={!busy || pending === 'cancel'} onClick={simulation.cancel}>Cancel</Button></div>
        <div className={'sig-state pow-state ' + (state === 'FOUND' ? 'sig-good' : state.includes('ERROR') ? 'sig-bad' : 'pow-neutral')}>
          <strong role="status" data-testid="pow-state">{state}</strong><p>{explains[state]}</p>
          {pending && <p data-testid="pow-pending">{pending === 'start' ? t().pendingStart : pending === 'pause' ? t().pendingPause : pending === 'resume' ? t().pendingResume : t().pendingCancel}</p>}
          {run.reason === 'time-budget' && <p>{t().timeBudget}</p>}
          {run.lastReportOnly && <p id="pow-counter-certainty" data-testid="pow-counter-certainty">{t().lastReportOnly}</p>}
          {run.state === 'CANCELLED' && !run.lastReportOnly && <p data-testid="pow-counter-certainty">{t().stopConfirmed}</p>}</div>
        {progress ? <div data-testid="pow-progress"><label className="pow-progress-label" htmlFor="pow-progress-bar">{run.lastReportOnly ? t().attemptsReported : t().attemptsTried}<strong data-testid="pow-attempts">{progress.attempts}</strong> / {run.prepared?.maxAttempts}</label>
          <progress id="pow-progress-bar" aria-label={run.lastReportOnly ? t().progressReported : t().progress}
            aria-describedby={run.lastReportOnly ? 'pow-counter-certainty' : undefined} max={run.prepared?.maxAttempts} value={progress.attempts}/>
          <dl className="pow-data-grid"><div><dt>{run.lastReportOnly ? t().budgetReported : t().budgetLeft}</dt><dd data-testid="pow-remaining">{progress.remainingAttempts}</dd></div>
            <div><dt>{run.lastReportOnly ? t().nextNonceReported : t().nextNonce}</dt><dd data-testid="pow-next-nonce">{progress.nextNonce?.toString() ?? t().nonceSpaceEnd}</dd></div></dl>
          {progress.lastAttempt ? <><CopyValue label={run.lastReportOnly ? t().lastNonceReported : t().lastNonce} value={progress.lastAttempt.nonce.toString()} testId="pow-current-nonce"/>
            <CopyValue label={run.lastReportOnly ? t().lastHashReported : t().lastHash} value={progress.lastAttempt.hash} testId="pow-current-hash"/></> : <p className="sig-help">{t().noCandidate}</p>}
          {progress.exhaustionReason === 'nonce-space' && <p className="sig-help">{t().nonceSpace}</p>}</div> : <p className="sig-help">{t().noProgress}</p>}
        {solution && original && <div data-testid="pow-found"><h3>{t().solutionTitle}</h3><CopyValue label="Solution nonce" value={solution.nonce.toString()} testId="pow-solution-nonce"/>
          <CopyValue label="Solution hash" value={solution.hash} testId="pow-solution-hash"/>
          <p className="sig-help">{t().solutionNote(progress!.attempts)}</p>
          <Button variant="outline" size="sm" onClick={() => setReverified(verifyPowProof(original.template, solution))}>{t().verifyOriginal}</Button>
          {reverified !== null && <p role="status" data-testid="pow-reverified">{reverified ? t().originalValid : t().originalInvalid}</p>}</div>}
      </section>
    </div>
    {tamperForm && original && solution && <section className="sig-panel pow-tamper" aria-labelledby="pow-tamper-title"><h2 id="pow-tamper-title">{t().tamperTitle}</h2>
      <p className="sig-help">{t().tamperHint}</p>
      <div className="sig-fields">{(['nonce', 'previousHash', 'payloadHash', 'target'] as const).map(key => <label className="sig-field" key={key}>
        {{nonce: t().tamperNonce, previousHash: t().tamperPreviousHash, payloadHash: t().tamperPayloadHash, target: t().tamperTarget}[key]}
        <input aria-label={{nonce: t().tamperNonce, previousHash: t().tamperPreviousHash, payloadHash: t().tamperPayloadHash, target: t().tamperTarget}[key]} value={tamperForm[key]} maxLength={key.includes('Hash') ? 67 : 79}
          spellCheck={false} aria-invalid={!!tamperError && (tamperError.path.endsWith(key) || tamperError.path === key || key === 'nonce' && tamperError.path === 'startNonce')}
          aria-describedby={tamperError ? 'pow-tamper-error' : undefined} onChange={e => tamperEdit({[key]: e.target.value})}/></label>)}</div>
      <p className="sig-help">{t().tamperTargetHelp}</p>
      <div className="sig-tamper"><button type="button" onClick={() => tamperEdit({nonce: (solution.nonce === POW_UINT64_MAX ? solution.nonce - 1n : solution.nonce + 1n).toString()})}>{t().changeNonce}</button>
        <button type="button" onClick={() => tamperEdit({previousHash: flipPowHash(original.template.previousHash)})}>{t().changePreviousHash}</button>
        <button type="button" onClick={() => tamperEdit({payloadHash: flipPowHash(original.template.payloadHash)})}>{t().changePayloadHash}</button>
        <button type="button" onClick={() => tamperEdit({target: POW_UINT256_MAX.toString()})}>{t().maxTarget}</button></div>
      <div className="pow-actions"><Button size="sm" onClick={() => {try {setTamperResult(verifyPowTamper(original.template, solution, tamperForm)); setTamperError(null);} catch (error) {setTamperResult(null); setTamperError(powInputError(error));}}}>{t().verifyTampered}</Button>
        <Button variant="outline" size="sm" onClick={() => {setTamper(null); setTamperResult(null); setTamperError(null);}}>{t().restoreProof}</Button></div>
      {tamperError && <p role="alert" id="pow-tamper-error" data-testid="pow-tamper-error">INPUT ERROR · {labErrorText('powLabUi', tamperError.message)}</p>}
      {tamperResult && <div data-testid="pow-tamper-result"><p className="sig-state pow-neutral" data-testid="pow-original-match">{t().claimCompared(tamperResult.originalMatches ? 'ORIGINAL PROOF MATCH' : 'ORIGINAL PROOF MISMATCH')}</p>
        <p className={'sig-state ' + (tamperResult.valid ? 'sig-good' : 'pow-neutral')} data-testid="pow-recomputed-valid">{t().hashCompared(tamperResult.valid ? 'RECOMPUTED POW VALID' : 'RECOMPUTED POW INVALID')}</p>
        <CopyValue label="Recomputed hash" value={tamperResult.hash}/><CopyValue label={t().checkedTarget} value={tamperResult.targetHex}/>
        <details><summary>{t().candidateBytes}</summary><pre>{tamperResult.headerHex}</pre><p className="sig-help">Hash integer: {tamperResult.hashValue.toString()}. Target integer: {tamperResult.target.toString()}.</p></details></div>}
    </section>}
    <section className="pow-learning" aria-labelledby="pow-learning-title"><h2 id="pow-learning-title">{t().learnTitle}</h2><div>
      {[
        [t().learnPow, t().learnPowText],
        [t().learnNonce, t().learnNonceText],
        [t().learnTarget, t().learnTargetText],
        [t().learnDifficulty, t().learnDifficultyText],
        [t().learnVerify, t().learnVerifyText],
        [t().learnBudget, t().learnBudgetText],
        [t().learnPos, t().learnPosText],
      ].map(([title, text]) => <article key={title}><h3>{title}</h3><p>{text}</p></article>)}</div>
      <aside className="sig-panel"><p>{t().footer}</p>
        <a href="https://ethereum.org/developers/docs/consensus-mechanisms/pos/" target="_blank" rel="noreferrer">{t().ethereumPos}</a></aside>
    </section>
  </div>;
}
