import {useReleasePath} from '../release/ReleaseContext';
import type {ReactNode} from 'react';
import {RawEvidenceLink} from './RawEvidenceLink';
import {Link, useInRouterContext, useLocation} from 'react-router-dom';
import {routeOrigin, taskOrigin, withTaskOrigin} from '../taskFlow/navigation';
import {ExternalLink, FileText} from 'lucide-react';
import {resolveIpfs} from '../../utils/ipfs';
import {resourceLink} from '../../utils/resourceLink';
import {evidenceViewerUrl, type EvidenceContext} from './evidenceViewer';
import {messages} from '../../i18n';

const t = () => messages('sepolia').evidenceAction;
export function EvidenceAction({uri, hash, context, originalHref}: {uri: string; hash: string; context?: EvidenceContext; originalHref?: string}) {
  const inRouter = useInRouterContext();
  const href = resolveIpfs(uri) || uri.startsWith('ipfs://') ? resourceLink(uri) : resourceLink(originalHref ?? uri);
  if (!href) return null;
  const to = evidenceViewerUrl(uri, hash, context);
  const label = <><FileText size={15} aria-hidden="true"/>{t().view}</>;
  return <div className="evidence-viewer-actions">
    {inRouter ? <ContextualEvidenceLink uri={uri} hash={hash} context={context}>{label}</ContextualEvidenceLink> : <a className="tl-action tl-action--secondary tl-link tl-link--action" href={to}>{label}</a>}
    <RawEvidenceLink uri={uri} className="tl-action tl-action--external tl-link tl-link--action tl-link--external tl-link--muted" href={href}>{evidenceCidLabel(uri)} <ExternalLink size={14} aria-hidden="true"/></RawEvidenceLink>
  </div>;
}
function ContextualEvidenceLink({uri, hash, context, children}: {uri: string; hash: string; context?: EvidenceContext; children: ReactNode}) {
  const location = useLocation(), releasePath = useReleasePath();
  const origin = routeOrigin(location.pathname, location.search) ?? taskOrigin(context?.origin);
  const contextual = {...context, origin, back: context?.back ? releasePath(withTaskOrigin(context.back, origin)) : undefined};
  return <Link className="tl-action tl-action--secondary tl-link tl-link--action" to={evidenceViewerUrl(uri, hash, contextual)}>{children}</Link>;
}
function evidenceCidLabel(uri: string) {return uri.startsWith('ipfs://') || /\/ipfs\/|\.ipfs\./.test(uri) ? t().openIpfs : t().openExternal;}
