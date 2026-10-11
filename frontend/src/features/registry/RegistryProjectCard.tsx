import {formatUnits} from 'viem';
import type {OnchainSnapshot} from '../../blockchain/types';
import type {ProjectMetadata} from '../../blockchain/registry';
import {useGuidedMode} from '../guided/GuidedMode';
import {writeClipboard} from '../../utils/clipboard';
import {useEffect, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight, Check, ChevronDown, Copy, ExternalLink} from 'lucide-react';
import type {RegistryProject} from '../../blockchain/registryGateway';
import {resourceLink as evidenceLink} from '../../utils/resourceLink';
import {registryProjectHref} from './registryProjectHref';
import {ProjectVisual} from '../../components/ui/ProjectVisual';
import './registry-project-card.css';

export function shortenValue(value: string, start = 6, end = 4) {
  return value.length > start + end + 3 ? `${value.slice(0, start)}...${value.slice(-end)}` : value;
}

export function CopyButton({value, label}: {value: string; label: string}) {
  const [status, setStatus] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    try {
      await writeClipboard(value);
      setStatus('Copied');
    } catch { setStatus('Copy unavailable. Use the full value in Thông tin kỹ thuật.'); }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus(''), 2500);
  }
  return <><button className="registry-copy" type="button" aria-label={`Copy ${label}`} title={`Copy ${label}`} onClick={() => void copy()}>
    {status === 'Copied' ? <Check size={16}/> : <Copy size={16}/>}
  </button><span className="registry-copy-status" role="status">{status}</span></>;
}

export function BlockchainValue({value, label, start = 6, end = 4, metadata = false}: {
  value?: string; label: string; start?: number; end?: number; metadata?: boolean;
}) {
  const ipfs = metadata && value?.startsWith('ipfs://');
  const display = ipfs ? value!.slice(7) : value;
  const href = metadata && value ? evidenceLink(value) : undefined;
  return <div className="registry-value-block">
    <span className="registry-value-label">{label}</span>
    {ipfs && <span className="registry-metadata-kind">IPFS</span>}
    <div className="registry-value-row">
      <code title={value} aria-label={value}>{display ? shortenValue(display, ipfs ? 7 : start, end) : 'Not available'}</code>
      {value && <div className="registry-value-actions"><CopyButton value={value} label={metadata ? 'metadata URI' : label === 'Project ID' ? 'project ID' : `${label} address`}/>
        {href && <a className="registry-copy" href={href} target="_blank" rel="noopener noreferrer" aria-label="Open metadata in a new tab" title="Open metadata"><ExternalLink size={16}/></a>}
      </div>}
    </div>
  </div>;
}

type CardProject = Pick<RegistryProject, 'projectId'> & Partial<RegistryProject>;
export function RegistryProjectCard({project, legacy = false, historical = false, network, summary, artwork = false}: {
  project: CardProject; legacy?: boolean; historical?: boolean; network?: string; artwork?: boolean; summary?: {state?: OnchainSnapshot; metadata?: ProjectMetadata};
}) {
  const {advanced} = useGuidedMode();
  const href = registryProjectHref(project.projectId, legacy);
  const title = historical ? 'Historical / Superseded · old D' : legacy ? 'Legacy Phase 2 Project' : `Dự án #${project.projectId.slice(2, 8)}`;
  return <article className="registry-card">
    {artwork && <div className="registry-card-art"><ProjectVisual id={project.projectId}/></div>}
    <div className="registry-card-badges"><span>{historical ? 'Historical / Superseded' : legacy ? 'Legacy Phase 2' : '✓ On-chain'}</span>{network && <span className="registry-network-badge">{network}</span>}</div>
    <header><h3>{summary?.metadata?.title || title}</h3><p>{legacy ? 'Legacy Registry · read-only' : summary?.metadata?.description || 'Vốn được quản lý trong escrow. Mở dự án để xem tiến độ đã xác minh.'}</p></header>
    {summary?.state ? <section className="project-card-summary"><p className="font-semibold">{['Đang gọi vốn', 'Đang thực hiện', 'Đã mở hoàn tiền', 'Đã hoàn tất'][summary.state.projectState]}</p><p>{formatUnits(summary.state.totalContributed, 6)} / {formatUnits(summary.state.fundingGoal, 6)} mUSDC đã gọi</p><p>{summary.state.milestones.filter(m => m.state === 5).length} / {summary.state.milestones.length} milestone hoàn thành</p><p>{summary.state.milestones.some(m => m.state === 2) ? 'Reviewer đang xác minh bằng chứng' : summary.state.projectState === 3 ? 'Các milestone đã được hoàn tất on-chain' : 'Xem bằng chứng và trạng thái reviewer trong dự án'}</p></section> : <p className="text-sm">Chưa có tiến độ đã xác minh ở danh sách này. Xem dự án để kiểm tra trạng thái.</p>}
    <div hidden={!advanced}><BlockchainValue label="Project ID" value={project.projectId} end={5}/>
    <div className="registry-card-fields">
      <BlockchainValue label="Creator" value={project.creator}/>
      <BlockchainValue label="Escrow" value={project.escrow}/>
      <BlockchainValue label="Metadata" value={project.metadataURI} metadata/>
    </div>
    </div><div className="registry-card-footer">{href && <Link className="registry-view-project" to={href}>Xem dự án <ArrowRight size={16}/></Link>}</div>
    <details className="registry-technical">
      <summary>Thông tin kỹ thuật <ChevronDown size={16}/></summary>
      <div className="registry-technical-panel"><h4>Thông tin kỹ thuật</h4><dl>
        {Object.entries({'Project ID': project.projectId, Creator: project.creator, Escrow: project.escrow, 'Metadata URI': project.metadataURI}).map(([label, value]) => {
          return <div key={label}><dt>{label}</dt><dd><code>{value || 'Not available'}</code>{value && <CopyButton value={value} label={label}/>}</dd></div>;
        })}
      </dl></div>
    </details>
  </article>;
}

export function RegistryEmptyState() {
  return <div className="registry-empty"><h3>No registry projects found.</h3><p>Existing projects will appear here when discovered from the current registry/indexer.</p></div>;
}
