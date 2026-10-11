import {RawEvidenceLink} from './RawEvidenceLink';
import {Link, useInRouterContext} from 'react-router-dom';
import {ExternalLink, FileText} from 'lucide-react';
import {resolveIpfs} from '../../utils/ipfs';
import {resourceLink} from '../../utils/resourceLink';
import {evidenceViewerUrl, type EvidenceContext} from './evidenceViewer';
export function EvidenceAction({uri, hash, context, originalHref}: {uri: string; hash: string; context?: EvidenceContext; originalHref?: string}) {
  const inRouter = useInRouterContext();
  const href = resolveIpfs(uri) || uri.startsWith('ipfs://') ? resourceLink(uri) : resourceLink(originalHref ?? uri);
  if (!href) return null;
  const to = evidenceViewerUrl(uri, hash, context);
  const label = <><FileText size={15} aria-hidden="true"/> Xem bằng chứng</>;
  return <div className="evidence-viewer-actions">
    {inRouter ? <Link className="tl-action tl-action--secondary tl-link tl-link--action" to={to}>{label}</Link> : <a className="tl-action tl-action--secondary tl-link tl-link--action" href={to}>{label}</a>}
    <RawEvidenceLink uri={uri} className="tl-action tl-action--external tl-link tl-link--action tl-link--external tl-link--muted" href={href}>{evidenceCidLabel(uri)} <ExternalLink size={14} aria-hidden="true"/></RawEvidenceLink>
  </div>;
}
function evidenceCidLabel(uri: string) {return uri.startsWith('ipfs://') || /\/ipfs\/|\.ipfs\./.test(uri) ? 'Mở bản gốc trên IPFS' : 'Mở bản gốc bên ngoài';}
