import {EvidenceAction} from '../../features/evidence/EvidenceAction';
import type {EvidenceContext} from '../../features/evidence/evidenceViewer';
import {resourceLink} from '../../utils/resourceLink';
import {numberLocale} from '../../utils/format';
import {FileCheck2, Fingerprint, Link2, Clock3, Radio, Eye} from 'lucide-react';
import {HashDisplay} from './HashDisplay';
import {messages} from '../../i18n';

const t = () => messages('sepolia').evidenceIntegrityCard;
export function EvidenceIntegrityCard({fileName, bytes, hash, uri, source, state, deadline, children, context}: {
  context?: EvidenceContext; fileName?: string; bytes?: number; hash: string; uri?: string; source: 'file' | 'chain'; state?: string; deadline?: string; children?: React.ReactNode;
}) {
  const href = uri ? resourceLink(uri) : undefined;
  return <div className="evidence-integrity evidence-card">
    <div className="evidence-card-heading"><span className="evidence-icon"><FileCheck2 size={22}/></span><div><small>{t().heading}</small><h3>{source === 'file' ? t().original : t().inEscrow}</h3></div><span className="evidence-source"><Radio size={12}/>{source === 'file' ? t().sourceFile : t().sourceChain}</span></div>
    {fileName && <div className="evidence-file"><strong>File: {fileName}</strong><span>{bytes?.toLocaleString(numberLocale()) ?? '—'} byte</span></div>}
    <div className="evidence-technical"><div className="evidence-label"><Fingerprint size={15}/><strong>Keccak-256</strong></div><HashDisplay value={hash}/>{uri && <><div className="evidence-label"><Link2 size={15}/><strong>{t().path}</strong></div><HashDisplay value={uri}/>{href && <EvidenceAction uri={uri} hash={hash} originalHref={href} context={{...context, title: context?.title ?? fileName, source}}/>}</>}</div>
    <div className="evidence-meta">{state && <span><Radio size={14}/>Milestone: <strong>{state}</strong></span>}{deadline && <span><Clock3 size={14}/>{t().deadline(deadline)}</span>}<span><Eye size={14}/>{t().publicCopy}</span></div>
    {children}
  </div>;
}
