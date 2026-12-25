import {useEffect, useMemo, useRef, useState} from 'react';
import {ArrowDown, Check, Copy, Fingerprint, RotateCcw, ShieldCheck} from 'lucide-react';
import {Button} from '../../components/ui/Button';
import {writeClipboard} from '../../utils/clipboard';
import {createSignatureForm, MAX_SIGNATURE_JSON_CHARS, SIGNATURE_FIXTURES, signatureFixture,
  type SignatureFixtureId, type SignatureForm} from './signatureFixtures';
import {labErrorText, type TextKey} from './labErrorText';
import type {SignatureJob, SignatureReply} from './signatureLabUi';
import './signature-lab.css';
import {messages} from '../../i18n';

const t = () => messages('lab').signatureLabPage;
type Text = TextKey<ReturnType<typeof t>>;

type Result = Extract<SignatureReply, {kind: 'result'}>;
const STATUS = {valid: 'VALID', 'signer-mismatch': 'SIGNER MISMATCH', 'invalid-signature': 'INVALID SIGNATURE'};
function CopyValue({label, value, testId}: {label: string; value: string; testId?: string}) {
  const [copied, setCopied] = useState(false), [error, setError] = useState(false);
  const active = useRef(true), latest = useRef(value); latest.current = value;
  useEffect(() => {active.current = true; setCopied(false); setError(false); return () => {active.current = false;};}, [value]);
  return <div className="sig-value"><div><strong>{label}</strong><button type="button" className="tl-action tl-action--secondary" aria-label={t().copyLabel(label)}
    onClick={async () => {const captured = value; try {await writeClipboard(captured); if (active.current && latest.current === captured) {setCopied(true); setError(false);}}
      catch {if (active.current && latest.current === captured) setError(true);}}}>{copied ? <Check size={14} aria-hidden="true"/> : <Copy size={14} aria-hidden="true"/>}{copied ? t().copied : t().copy}</button></div>
    <code data-testid={testId}>{value}</code>{error && <p role="alert">{t().copyFailed}</p>}</div>;
}

export function SignatureLabPage() {
  const [form, setForm] = useState<SignatureForm>(() => createSignatureForm()), [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false), [systemError, setSystemError] = useState<Text | ''>(''), [notice, setNotice] = useState<Text>('noticeStart');
  const worker = useRef<Worker | null>(null), epoch = useRef(0);
  const fixture = signatureFixture(form.fixtureId), errors = result?.errors ?? {};
  function cancel() {epoch.current++; worker.current?.terminate(); worker.current = null;}
  useEffect(() => () => cancel(), []);
  function invalidate() {cancel(); setBusy(false); setResult(null); setSystemError('');}
  function edit(change: Partial<SignatureForm>) {
    invalidate(); setForm(previous => ({...previous, ...change})); setNotice('noticeChanged');
  }
  function reset(id: SignatureFixtureId = form.fixtureId) {
    invalidate(); setForm(createSignatureForm(id)); setNotice('noticeRestored');
  }
  const message = useMemo(() => {
    if (form.messageJson.length > MAX_SIGNATURE_JSON_CHARS) return null;
    try {const value = JSON.parse(form.messageJson); return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : null;}
    catch {return null;}
  }, [form.messageJson]);
  function signedField(field: string, value: string) {if (message) edit({messageJson: JSON.stringify({...message, [field]: value}, null, 2)});}
  function run() {
    invalidate(); const id = epoch.current; setBusy(true); setNotice('noticeRunning');
    try {
      const instance = new Worker(new URL('./signatureLab.worker.ts', import.meta.url), {type: 'module'}); worker.current = instance;
      function fail() {
        if (worker.current !== instance || epoch.current !== id) return;
        cancel(); setBusy(false); setSystemError('errorWorker'); setNotice('noticeStopped');
      }
      instance.onerror = event => {event.preventDefault(); fail();}; instance.onmessageerror = fail;
      instance.onmessage = (event: MessageEvent<SignatureReply>) => {
        if (worker.current !== instance || epoch.current !== id || event.data.id !== id) return;
        instance.terminate(); worker.current = null; setBusy(false);
        if (event.data.kind === 'result') {setResult(event.data); setNotice('noticeDone');}
        else {setSystemError('errorCompute'); setNotice('noticeStopped');}
      };
      instance.postMessage({id, form} satisfies SignatureJob);
    } catch {cancel(); setBusy(false); setSystemError('errorStart'); setNotice('noticeNeedWorker');}
  }
  function field(key: keyof SignatureForm, label: string, maxLength = 1025, numeric = false) {
    return <label className="sig-field">{label}<input aria-label={label} value={form[key]} maxLength={maxLength} spellCheck={false}
      autoComplete="off" inputMode={numeric ? 'numeric' : undefined} aria-invalid={!!errors[key]} aria-describedby={errors[key] ? 'sig-error-' + key : undefined}
      onChange={event => edit({[key]: event.target.value})}/>{errors[key] && <span id={'sig-error-' + key} className="sig-error">{labErrorText('signatureLabUi', errors[key])}</span>}</label>;
  }
  const verification = result?.verification, policy = result?.policy;
  const policyStatus = policy ? [!policy.nonceValid && (policy.reasons.includes('nonce-used') ? 'NONCE USED' : 'UNEXPECTED NONCE'),
    !policy.deadlineValid && 'DEADLINE EXPIRED'].filter(Boolean).join(' · ') || 'ACCEPTED' : '';
  return <div className="signature-lab">
    <header className="sig-intro"><span className="sig-eyebrow"><Fingerprint size={17} aria-hidden="true"/>{t().eyebrow}</span>
      <h1>Signature / EIP-712 Lab</h1><p>{t().intro}</p>
      <div className="sig-badges"><span>EOA · EIP-712</span><span>{t().badgeLocal}</span><span>{t().badgeNoSigning}</span></div></header>
    <section className="sig-panel sig-fixture" aria-labelledby="sig-fixture-title"><div><h2 id="sig-fixture-title">{t().fixtureTitle}</h2>
      <p>{t().fixtureHint}</p></div>
      <label className="sig-field">Fixture<select aria-label="Fixture" value={form.fixtureId} onChange={event => reset(event.target.value as SignatureFixtureId)}>
        {SIGNATURE_FIXTURES.map(sample => <option key={sample.id} value={sample.id}>{sample.title}</option>)}</select></label>
      <button type="button" className="tl-action tl-action--secondary" onClick={() => reset()}><RotateCcw size={15} aria-hidden="true"/>{t().restoreFixture}</button>
    </section>
    <div className="sig-grid">
      <section className="sig-panel" aria-labelledby="sig-data-title"><h2 id="sig-data-title">{t().dataTitle}</h2>
        <p className="sig-help">{t().dataHint}</p>
        <details className="sig-schema"><summary>Schema · {fixture.document.primaryType}</summary><pre>{JSON.stringify(fixture.document.types, null, 2)}</pre></details>
        <h3>EIP-712 domain</h3><div className="sig-fields">{field('name', 'Domain name')}{field('version', 'Domain version')}
          {field('chainId', 'Chain ID', 79, true)}{field('verifyingContract', 'Verifying contract', 100)}</div>
        <label className="sig-field sig-message">Message JSON<textarea aria-label="Message JSON" rows={9} maxLength={MAX_SIGNATURE_JSON_CHARS + 1} spellCheck={false}
          value={form.messageJson} aria-invalid={!!errors.messageJson} aria-describedby={'sig-json-help' + (errors.messageJson ? ' sig-error-messageJson' : '')} onChange={event => edit({messageJson: event.target.value})}/></label>
        <p id="sig-json-help" className="sig-help">{t().jsonHelp}</p>
        {errors.messageJson && <p id="sig-error-messageJson" className="sig-error">{labErrorText('signatureLabUi', errors.messageJson)}</p>}
        <div className="sig-tamper" aria-label={t().tamperLabel}><button type="button" disabled={!message} onClick={() => signedField(form.fixtureId === 'mail' ? 'contents' : 'action', t().editedContent)}>{t().changeMessage}</button>
          <button type="button" onClick={() => edit({chainId: '2'})}>{t().wrongChainId}</button><button type="button" onClick={() => edit({expectedSigner: '0x1111111111111111111111111111111111111111'})}>{t().wrongSigner}</button>
          <button type="button" onClick={() => edit({signature: '0x' + '00'.repeat(64) + '1b'})}>{t().invalidSignature}</button></div>
        {field('signature', t().signatureField, 512)}{field('expectedSigner', 'Expected signer', 100)}
        <details className="sig-original"><summary>{t().originalKept}</summary>
          <CopyValue label={t().originalSignature} value={fixture.signature} testId="sig-original-signature"/>
          <CopyValue label={t().originalSigner} value={fixture.expectedSigner}/>
          <p>{t().originalNote}</p></details>
      </section>
      <section className="sig-panel sig-analysis" aria-labelledby="sig-analysis-title" aria-busy={busy}><h2 id="sig-analysis-title">{t().analysisTitle}</h2>
        <div className="sig-formula"><span>0x1901</span><span>domainSeparator</span><span>messageHash</span><ArrowDown size={18} aria-hidden="true"/><strong>Keccak-256 → signingDigest</strong></div>
        <p className="sig-help sig-formula-text">Keccak256(0x1901 || domainSeparator || messageHash)</p>
        <p className="sig-help">{t().digestNote}</p>
        <Button size="sm" leftIcon={<ShieldCheck size={16}/>} disabled={busy || form.messageJson.length > MAX_SIGNATURE_JSON_CHARS} onClick={run}>{t().analyze}</Button>
        <div role="status" className="sig-notice" aria-live="polite">{busy && <span className="sig-spinner" aria-hidden="true"/>}{t()[notice]}</div>
        {busy && <button type="button" className="tl-action tl-action--secondary" onClick={() => {invalidate(); setNotice('noticeCancelled');}}>{t().stop}</button>}
        {systemError && <p role="alert" className="sig-error">{t()[systemError]}</p>}
        {form.messageJson.length > MAX_SIGNATURE_JSON_CHARS && <p role="alert" className="sig-error">{t().jsonTooLong}</p>}
        {!result?.hashes && !busy && <div className="sig-empty"><Fingerprint size={32} aria-hidden="true"/><h3>{t().emptyTitle}</h3><p>{t().emptyText}</p></div>}
        {result?.hashes && <div className="sig-hashes"><CopyValue label="Domain separator" value={result.hashes.domainSeparator} testId="sig-domain-hash"/>
          <CopyValue label="Message struct hash" value={result.hashes.messageHash} testId="sig-message-hash"/>
          <CopyValue label="Signing digest" value={result.hashes.signingDigest} testId="sig-digest"/></div>}
        {verification && <div className={'sig-crypto sig-state ' + (verification.cryptographicallyValid ? 'sig-good' : 'sig-bad')} role="status" data-testid="sig-crypto-result">
          <h3>Cryptographic verification</h3><strong>{STATUS[verification.status]}</strong><p>{verification.cryptographicallyValid ? t().cryptoValid
            : verification.recoveredSigner ? t().cryptoMismatch : t().cryptoUnrecoverable}</p>
          <CopyValue label={t().checkedSigner} value={verification.expectedSigner}/>
          {verification.recoveredSigner ? <CopyValue label="Recovered signer" value={verification.recoveredSigner} testId="sig-recovered"/> : <p>{t().noRecoveredSigner}</p>}</div>}
        {!!Object.keys(errors).length && <div role="alert" className="sig-state sig-input-error" data-testid="sig-input-error"><strong>INPUT ERROR</strong><p>{t().noConclusion}</p>
          <ul>{Object.entries(errors).map(([key, code]) => <li key={key}>{labErrorText('signatureLabUi', code)}</li>)}</ul></div>}
      </section>
    </div>
    <section className="sig-panel sig-policy" aria-labelledby="sig-policy-title"><h2 id="sig-policy-title">{t().policyTitle}</h2>
      {form.fixtureId === 'mail' ? <p>{t().mailNoPolicy}</p> : <>
        <p className="sig-help">{t().policyHint}</p>
        <div className="sig-policy-fields">{field('expectedNonce', 'Expected nonce', 79, true)}{field('now', 'Now · Unix seconds', 79, true)}
          {['nonce', 'deadline'].map(key => {
            const unsafeNumber = typeof message?.[key] === 'number' && !Number.isSafeInteger(message[key]);
            return <label className="sig-field" key={key}>{key === 'nonce' ? t().messageNonce : t().messageDeadline}<input
            aria-label={key === 'nonce' ? t().messageNonce : t().messageDeadline} inputMode="numeric" maxLength={79} disabled={!message}
            value={unsafeNumber ? '' : message ? String(message[key] ?? '') : ''} aria-invalid={unsafeNumber}
            placeholder={unsafeNumber ? t().useDecimalString : undefined} onChange={event => signedField(key, event.target.value)}/>
            {unsafeNumber && <span className="sig-error">{t().unsafeNumber}</span>}</label>;
          })}</div>
        <p className="sig-help">{t().policyAfterChange}</p>
        {policy ? <div className={'sig-state ' + (policy.policyAccepted && policy.cryptographicallyValid ? 'sig-good' : 'sig-bad')} role="status" data-testid="sig-policy-result">
          <h3>{t().overall}</h3><strong>{policy.policyAccepted && policy.cryptographicallyValid ? 'ACCEPTED' : 'REJECTED'}</strong>
          <dl><div><dt>Cryptographic verification</dt><dd>{policy.cryptographicallyValid ? 'VALID' : 'INVALID'}</dd></div>
            <div><dt>Application policy · nonce/deadline</dt><dd data-testid="sig-application-policy">{policyStatus}</dd></div>
            <div><dt>Nonce policy</dt><dd>{policy.nonceValid ? 'NONCE VALID' : policy.reasons.includes('nonce-used') ? 'NONCE USED' : 'UNEXPECTED NONCE'}</dd></div>
            <div><dt>Deadline policy</dt><dd>{policy.deadlineValid ? 'DEADLINE VALID' : 'DEADLINE EXPIRED'}</dd></div></dl>
          <p>{policy.cryptographicallyValid && !policy.policyAccepted ? t().policyRejected : policy.policyAccepted ? t().allAccepted : t().signatureRejected}</p></div>
          : <p className="sig-help">{t().noPolicyYet}</p>}
      </>}
      <p className="sig-policy-limit">{t().policyLimit}</p>
    </section>
    <section className="sig-learning" aria-labelledby="sig-learning-title"><h2 id="sig-learning-title">{t().learnTitle}</h2><div>
      <article><h3>EIP-712 & typed data</h3><p>{t().learnTypedData}</p></article>
      <article><h3>Domain & signing digest</h3><p>{t().learnDomain}</p></article>
      <article><h3>{t().learnRecoveryTitle}</h3><p>{t().learnRecovery}</p></article>
      <article><h3>Nonce & deadline</h3><p>{t().learnNonce}</p></article></div>
      <aside><h3>{t().limitsTitle}</h3><p>{t().limits}</p>
        <a href="https://eips.ethereum.org/EIPS/eip-712" target="_blank" rel="noreferrer">{t().readStandard}</a></aside>
    </section>
  </div>;
}
