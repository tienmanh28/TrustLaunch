import {defaultRelease, registrySource, withRelease} from '../../features/release/releaseRoute';
import {resolveIpfs} from '../../utils/ipfs';
import {PORTFOLIO_LEGACY_PATH} from '../../app/portfolioPolicy';
import {journeyProject} from '../DemoJourneyPage/journey';
import {ContextualBack} from '../../features/taskFlow/ContextualBack';
import {RawEvidenceLink} from '../../features/evidence/RawEvidenceLink';
import {Breadcrumbs, ContextLink} from '../../features/taskFlow/TaskContext';
import {taskOrigin, taskOrigins, withTaskOrigin} from '../../features/taskFlow/navigation';
import {ActionIcon} from '../../components/ui/ActionIcon';
import {isAddress} from 'viem';
import {useEffect, useRef, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {ArrowLeft, ExternalLink, FileCheck2} from 'lucide-react';
import {chainLabel, explorerAddress} from '../../blockchain/config';
import {resourceLink} from '../../utils/resourceLink';
import {numberLocale} from '../../utils/format';
import {writeClipboard} from '../../utils/clipboard';
import {evidenceBackPath, evidenceCid, EvidenceRetrievalError, type GatewayAttempt, loadEvidencePreview, type EvidencePreview} from '../../features/evidence/evidenceViewer';
import './evidence-viewer.css';
import {Term} from '../../components/ui/Term';
import {messages} from '../../i18n';

const t = () => messages('sepolia').evidencePage;

function CopyMetadata({label, value}: {label: string; value?: string}) {
  const [message, setMessage] = useState('');
  useEffect(() => setMessage(''), [value]);
  return <div className="evidence-viewer-value"><span title={value}>{value ? value.length > 34 ? `${value.slice(0, 18)}…${value.slice(-12)}` : value : t().noData}</span>{value && <><button type="button" aria-label={t().copyLabel(label)} onClick={() => void writeClipboard(value).then(() => setMessage(t().copied(label))).catch(() => setMessage(t().copyFailed))} className="tl-action tl-action--utility tl-action--copy"><ActionIcon kind="copy"/>{t().copy}</button><details><summary className="tl-action tl-action--disclosure">{t().fullValue}</summary><span>{value}</span></details></>}<span role="status">{message}</span></div>;
}
export function EvidencePage({portfolio = false, publicReadOnly = false}: {portfolio?: boolean; publicReadOnly?: boolean} = {}) {
  const [params] = useSearchParams(), [retry, setRetry] = useState(0);
  const uri = params.get('uri') ?? '', expectedHash = params.get('hash') ?? '';
  const permitted = !publicReadOnly || !!resolveIpfs(uri);
  const defaultHref = permitted ? resourceLink(uri) : undefined, cid = evidenceCid(uri), back = portfolio ? PORTFOLIO_LEGACY_PATH : evidenceBackPath(params.get('back'));
  const [result, setResult] = useState<{key: string; preview?: EvidencePreview; error?: () => string; attempts?: GatewayAttempt[]; gatewayUrl?: string}>();
  const heading = useRef<HTMLHeadingElement>(null), key = `${uri}:${expectedHash}`;
  const current = result?.key === key ? result : undefined;
  const href = current?.preview?.gatewayUrl || current?.gatewayUrl || defaultHref;
  useEffect(() => {heading.current?.focus();}, []);
  useEffect(() => {
    let active = true; const controller = new AbortController();
    setResult(undefined);
    if (!permitted) {setResult({key, error: () => t().ipfsOnly}); return () => {active = false; controller.abort();};}
    void loadEvidencePreview(uri, controller.signal).then(preview => {if (active) setResult({key, preview});}).catch(error => {
      if (active && !controller.signal.aborted) setResult({key, error: error instanceof EvidenceRetrievalError ? error.text : () => error instanceof Error ? error.message : t().loadFailed,
        attempts: error instanceof EvidenceRetrievalError ? error.attempts : undefined,
        gatewayUrl: error instanceof EvidenceRetrievalError ? error.gatewayUrl : undefined});
    });
    return () => {active = false; controller.abort();};
  }, [uri, key, retry, permitted]);
  const validHash = /^0x[\da-fA-F]{64}$/.test(expectedHash);
  const matches = current?.preview && validHash ? current.preview.hash.toLowerCase() === expectedHash.toLowerCase() : undefined;
  const milestone = params.get('milestone'), chain = params.get('chain');
  const chainText = chain && /^\d+$/.test(chain) ? chainLabel(Number(chain)) : t().noData;
  const escrow = params.get('escrow');
  const explorer = chain === '11155111' && escrow && isAddress(escrow) ? explorerAddress(escrow) : undefined;
  const backQuery = new URLSearchParams(back.split('?')[1]?.split('#')[0]);
  const origin = taskOrigin(params.get('origin')) ?? taskOrigin(backQuery.get('from')) ?? 'projects';
  const registry = registrySource(backQuery), release = registry === 'v1' || registry === 'v2' ? registry : defaultRelease();
  const projectId = params.get('projectId') ?? (portfolio ? journeyProject.id : null);
  const projectPath = portfolio ? PORTFOLIO_LEGACY_PATH : projectId && /^0x[\da-fA-F]{64}$/.test(projectId) ? withRelease(withTaskOrigin(`/sepolia/projects/${projectId}`, origin), release) : undefined;
  return <section className="tl-page-surface evidence-viewer" aria-labelledby="evidence-title">
    <Breadcrumbs items={[{label: portfolio ? t().journey : taskOrigins[origin].label, to: portfolio ? '/demo/journey' : withRelease(taskOrigins[origin].to, release)}, ...(projectPath ? [{label: params.get('projectTitle') || t().projectNumber(projectId!.slice(2, 8)), to: projectPath}] : []), ...(milestone && /^\d+$/.test(milestone) ? [{label: `Milestone ${milestone}`}] : []), {label: t().breadcrumb}]}/>
    <ContextualBack fallback={back} label={back === '/sepolia/projects' ? t().projectList : t().projectPage}/>
    <header className="evidence-viewer-header"><span className="evidence-viewer-eyebrow">TRUSTLAUNCH · EVIDENCE VIEWER</span><h1 ref={heading} tabIndex={-1} id="evidence-title">{params.get('title') || (milestone && /^\d+$/.test(milestone) ? t().titleMilestone(milestone) : t().titleProject)}</h1>
      <span className={`evidence-viewer-badge ${matches === false ? 'is-mismatch' : ''}`} role="status"><FileCheck2 size={16} aria-hidden="true"/>{matches === true ? t().matches : matches === false ? t().mismatch : current?.preview ? t().loadedUnchecked : t().readOnly}</span>
      <p>{t().shownBy(cid ? t().sourceIpfs : t().sourceExternal)}</p>
      <p>{portfolio ? t().publicNote : t().fullNote}</p>
      <p className="evidence-viewer-context">{t().linkNote}</p>
      <ContextLink to={back} className="task-primary">{back === '/sepolia/projects' ? t().projectList : t().openProject}</ContextLink>
    </header>
    <details className="evidence-viewer-card"><summary className="tl-action tl-action--disclosure">{t().infoSummary}</summary><section aria-labelledby="evidence-metadata-title"><h2 id="evidence-metadata-title">{t().infoTitle}</h2><p className="evidence-viewer-context">{t().infoNote}</p>
      <dl className="evidence-viewer-metadata">
        <div><dt>{t().project}</dt><dd>{params.get('projectTitle') || t().noProjectName}<CopyMetadata label="Project ID" value={params.get('projectId') ?? undefined}/></dd></div>
        <div><dt>{t().milestone}</dt><dd>{milestone || t().noData}</dd></div>
        <div><dt>Chain</dt><dd>{chainText}</dd></div>
        <div><dt>Block snapshot</dt><dd>{params.get('block') || t().noData}</dd></div>
        <div><dt>CID</dt><dd><CopyMetadata label="CID" value={cid}/></dd></div>
        <div><dt>{t().referenceHash}</dt><dd><CopyMetadata label="hash" value={expectedHash}/></dd></div>
        <div><dt>{t().submittedAt}</dt><dd>{params.get('submittedAt') || t().noData}</dd></div>
        <div><dt>{params.get('source') === 'chain' ? t().escrowReviewer : t().assignedReviewer}</dt><dd><CopyMetadata label="reviewer" value={params.get('reviewer') ?? undefined}/></dd></div>
        <div><dt>{t().snapshotState}</dt><dd>{params.get('status') || t().noData}</dd></div>
        <div><dt>{t().dataSource}</dt><dd>{cid ? 'IPFS' : t().externalSource}<CopyMetadata label={t().sourceUri} value={uri}/></dd></div>
      </dl>
      {params.get('source') === 'review' && <p className="evidence-viewer-context">{t().reviewHashNote(x => <Term termKey="hash">{x}</Term>)}</p>}
      {params.get('source') === 'proposal' && <p className="evidence-viewer-context">{t().proposalHashNote}</p>}
      {params.get('source') === 'file' && <p className="evidence-viewer-context">{t().formNote}</p>}
      <div className="evidence-viewer-actions">{href && <RawEvidenceLink uri={uri} className="tl-action tl-action--external tl-link tl-link--action tl-link--external" href={href}>{cid ? t().openIpfs : t().openExternal} <ExternalLink size={15} aria-hidden="true"/></RawEvidenceLink>}{explorer && <a className="tl-action tl-action--external tl-link tl-link--action tl-link--external" href={explorer} target="_blank" rel="noopener noreferrer">{t().openEtherscan}<ExternalLink size={15} aria-hidden="true"/></a>}</div>
      {cid && href && <details><summary className="tl-action tl-action--disclosure">{t().gatewaySummary}</summary><p className="break-all">{t().origin(uri)}</p><p className="break-all">{t().gateway(href)}</p></details>}
    </section></details>
    <section className="evidence-viewer-card" aria-labelledby="evidence-content-title" aria-busy={!current}><h2 id="evidence-content-title">{t().contentTitle}</h2>
      {!current && <p role="status">{t().loading}</p>}
      {current?.error && <div className="evidence-viewer-error" role="alert"><p>{current.error()}</p><button type="button" onClick={() => setRetry(v => v + 1)} className="tl-action tl-action--utility tl-action--refresh"><ActionIcon kind="refresh"/>{t().retry}</button></div>}
      {current?.preview?.attempts && current.preview.attempts.length > 1 && <p role="status">{t().fallbackUsed}</p>}
      {import.meta.env.DEV && (current?.attempts || current?.preview?.attempts) && <details><summary className="tl-action tl-action--disclosure">{t().loadDetails}</summary><ul>{(current.attempts || current.preview?.attempts)?.map((attempt, index) => <li key={index} className="break-all">{attempt.url} · {attempt.status ?? t().noStatus} · {attempt.kind} · {attempt.duration} ms</li>)}</ul></details>}
      {current?.preview && <><p className="evidence-viewer-context">{t().fileInfo(current.preview.mime, current.preview.bytes.toLocaleString(numberLocale()))}</p>{matches === false && <p role="alert" className="evidence-viewer-error">{t().mismatchWarning}</p>}<pre className="evidence-viewer-content">{current.preview.text}</pre></>}
    </section>
  </section>;
}
