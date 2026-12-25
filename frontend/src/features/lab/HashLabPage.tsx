import {useMemo, useState, type ChangeEvent, type ReactNode} from 'react';
import {avalancheDemo, evidenceCommitment, keccak256Hex, KNOWN, sha256Hex, verifyKnownCommitment, type CommitmentCheck} from './hashLab';
import {Term} from '../../components/ui/Term';
import {messages, useLocale} from '../../i18n';

const t = () => messages('lab').hashLabPage;

const ETHERSCAN = 'https://sepolia.etherscan.io';
const MAX_FILE_BYTES = 5 * 1024 * 1024; // keep hashing instant in the page; evidence itself is limited to 1 MB

function Digest({label, value}: {label: ReactNode; value: string}) {
  return <div className="min-w-0"><dt className="text-xs font-semibold text-slate-500">{label}</dt><dd className="break-all font-mono text-sm">{value}</dd></div>;
}

function External({href, children}: {href: string; children: string}) {
  return <a className="tl-action tl-action--inline tl-link tl-link--inline tl-link--external break-all" href={href} target="_blank" rel="noreferrer">{children}</a>;
}

function Check({title, check, links}: {title: string; check: CommitmentCheck; links: {href: string; label: string}[]}) {
  return <section aria-label={title} className="space-y-2 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
    <h3 className="font-semibold">{title}</h3>
    <p className="font-mono text-xs">{check.formula}</p>
    <dl className="grid gap-2 text-sm">{Object.entries(check.inputs).map(([k, v]) => <Digest key={k} label={k} value={v}/>)}</dl>
    <dl className="grid gap-2 sm:grid-cols-2"><Digest label={t().recomputed} value={check.computed}/><Digest label={t().recorded} value={check.expected}/></dl>
    <p role="status" className={check.matches ? 'font-semibold text-emerald-700 dark:text-emerald-300' : 'font-semibold text-rose-700'}>
      {check.matches ? t().match : t().noMatch}</p>
    <p className="text-xs">{t().checkYourself}{links.map((l, i) => <span key={l.href}>{i ? ' · ' : ''}<External href={l.href}>{l.label}</External></span>)}</p>
  </section>;
}

export function HashLabPage() {
  const [text, setText] = useState('TrustLaunch milestone evidence');
  const [file, setFile] = useState<{name: string; bytes: Uint8Array} | undefined>();
  const [fileTooLarge, setFileTooLarge] = useState(false);
  const [showAvalanche, setShowAvalanche] = useState(false);
  const locale = useLocale();
  const input = file?.bytes ?? text;
  const digests = useMemo(() => ({keccak: keccak256Hex(input), sha: sha256Hex(input)}), [input]);
  const avalanche = useMemo(() => avalancheDemo(text), [text]);
  const evidence = useMemo(() => {
    if (!file) return undefined;
    try {return {ok: true as const, value: evidenceCommitment(file.name, file.bytes)};} catch (e) {return {ok: false as const, error: (e as Error).message};}
  }, [file, locale]); // the error is written in the current language
  const checks = useMemo(() => ({projectId: verifyKnownCommitment('projectId'), tokenId: verifyKnownCommitment('credentialTokenId')}), []);

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    setFileTooLarge(false);
    const chosen = event.target.files?.[0];
    if (!chosen) {setFile(undefined); return;}
    if (chosen.size > MAX_FILE_BYTES) {setFile(undefined); setFileTooLarge(true); return;}
    setFile({name: chosen.name, bytes: new Uint8Array(await chosen.arrayBuffer())});
  };

  return <div className="tl-page-surface mx-auto max-w-4xl space-y-6 px-4 py-10">
    <header className="space-y-2">
      <div className="section-eyebrow">{t().eyebrow}</div>
      <h1 className="text-2xl font-bold">{t().title}</h1>
      <p className="text-sm">{t().intro(<Term termKey="rpc"/>)}</p>
      <p className="text-sm">{t().usage(<Term termKey="hash"/>, <Term termKey="commitment"/>, <Term termKey="project-id"/>, <Term termKey="token-id"/>)}</p>
    </header>

    <section aria-label={t().computeLabel} className="space-y-3 rounded-2xl border border-slate-200 p-5 dark:border-slate-800">
      <h2 className="text-lg font-semibold">{t().computeTitle}</h2>
      <label className="block text-sm font-medium" htmlFor="lab-text">{t().text}</label>
      <textarea id="lab-text" className="w-full rounded-lg border p-2 font-mono text-sm" rows={3} value={text} disabled={!!file} onChange={e => setText(e.target.value)}/>
      <label className="block text-sm font-medium" htmlFor="lab-file">{t().chooseFile}</label>
      <input id="lab-file" type="file" onChange={event => void onFile(event)}/>
      {file && <button type="button" className="tl-action tl-action--utility text-sm" onClick={() => setFile(undefined)}>{t().removeFile}</button>}
      {fileTooLarge && <p role="alert" className="text-sm text-rose-700">{t().fileTooLarge}</p>}
      <dl className="grid gap-3"><Digest label={<><Term termKey="keccak-256"/>{t().keccakNote}</>} value={digests.keccak}/><Digest label={<>{t().shaLabel(x => <Term explain={t().shaExplain}>{x}</Term>)}</>} value={digests.sha}/></dl>
      {file && evidence && (evidence.ok
        ? <p className="text-xs">{t().fileCommitment(evidence.value.hash, evidence.value.byteLength)}</p>
        : <p className="text-xs">{t().fileNotAllowed(evidence.error)}</p>)}
    </section>

    <section aria-label={t().avalancheLabel} className="space-y-3 rounded-2xl border border-slate-200 p-5 dark:border-slate-800">
      <h2 className="text-lg font-semibold">{t().avalancheTitle}</h2>
      <button type="button" className="tl-action tl-action--secondary" aria-expanded={showAvalanche} onClick={() => setShowAvalanche(v => !v)}>
        {showAvalanche ? t().hideComparison : t().flipBit}</button>
      {showAvalanche && <div className="space-y-2">
        <dl className="grid gap-3 sm:grid-cols-2"><Digest label={t().originalText} value={avalanche.original}/><Digest label={t().flippedText} value={avalanche.flipped}/>
          <Digest label={t().originalHash} value={avalanche.hashOriginal}/><Digest label={t().flippedHash} value={avalanche.hashFlipped}/></dl>
        <p role="status" className="text-sm">{t().bitsChanged(avalanche.changedBits, avalanche.totalBits)}</p>
      </div>}
    </section>

    <section aria-label={t().realLabel} className="space-y-3 rounded-2xl border border-slate-200 p-5 dark:border-slate-800">
      <h2 className="text-lg font-semibold">{t().realTitle}</h2>
      <p className="text-sm">{t().realIntro(<Term termKey="tx"/>, <Term termKey="event"/>)}</p>
      <Check title={t().projectIdTitle} check={checks.projectId} links={[
        {href: `${ETHERSCAN}/address/${KNOWN.registry}`, label: 'ProjectRegistry'}, {href: `${ETHERSCAN}/tx/${KNOWN.d2CreateTx}`, label: t().createTx}]}/>
      <Check title={t().tokenIdTitle} check={checks.tokenId} links={[
        {href: `${ETHERSCAN}/address/${KNOWN.credentialNFT}`, label: 'CredentialNFT'}, {href: `${ETHERSCAN}/tx/${KNOWN.credentialMintTx}`, label: t().mintTx}]}/>
    </section>
  </div>;
}
