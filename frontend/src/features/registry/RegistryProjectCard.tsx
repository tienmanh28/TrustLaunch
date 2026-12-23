import {activationOverdue} from '../../blockchain/actionAvailability';
import {reviewerWarning, type ReleaseInfo} from '../../blockchain/releases';
import {useReleasePath} from '../release/ReleaseContext';
import {getProjectDisplayMetadata} from './projectDisplayMetadata';
import {DescriptionContent} from '../../components/ui/DescriptionContent';
import {PROJECT_LABELS} from '../escrow/projectLabels';
import {formatTokenAmount} from '../../blockchain/tokenAmount';
import type {OnchainSnapshot} from '../../blockchain/types';
import type {ProjectMetadata} from '../../blockchain/registry';
import {useGuidedMode} from '../guided/GuidedMode';
import {CopyButton} from '../../components/ui/TechnicalValue';
import {Link} from 'react-router-dom';
import {ArrowRight, ChevronDown, ExternalLink, Circle, CircleCheck, CircleAlert} from 'lucide-react';
import type {RegistryProject} from '../../blockchain/registryGateway';
import {resourceLink as evidenceLink} from '../../utils/resourceLink';
import {registryProjectHref} from './registryProjectHref';
import {ProjectVisual} from '../../components/ui/ProjectVisual';
import './registry-project-card.css';

export function shortenValue(value: string, start = 6, end = 4) {
  return value.length > start + end + 3 ? `${value.slice(0, start)}...${value.slice(-end)}` : value;
}

export {CopyButton} from '../../components/ui/TechnicalValue';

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
      <code title={value} aria-label={value}>{display ? shortenValue(display, ipfs ? 7 : start, end) : 'Chưa có'}</code>
      {value && <div className="registry-value-actions"><CopyButton value={value} label={metadata ? 'metadata URI' : label === 'Project ID' ? 'project ID' : `${label} address`}/>
        {href && <a className="tl-action tl-action--external tl-link tl-link--action tl-link--external registry-copy" href={href} target="_blank" rel="noopener noreferrer" aria-label="Mở metadata trong thẻ mới" title="Mở metadata"><ExternalLink size={16}/></a>}
      </div>}
    </div>
  </div>;
}

type CardProject = Pick<RegistryProject, 'projectId'> & Partial<RegistryProject>;
export function RegistryProjectCard({project, legacy = false, historical = false, network, summary, artwork = false, release}: {
  project: CardProject; legacy?: boolean; historical?: boolean; network?: string; artwork?: boolean; release?: ReleaseInfo; summary?: {state?: OnchainSnapshot; metadata?: ProjectMetadata};
}) {
  const {advanced} = useGuidedMode();
  const releasePath = useReleasePath();
  const path = registryProjectHref(project.projectId, legacy), href = path && releasePath(path);
  const title = historical ? 'Dự án D cũ · đã được thay thế' : legacy ? 'Dự án đời đầu' : `Dự án #${project.projectId.slice(2, 8)}`;
  const state = summary?.state;
  const warning = state && release ? reviewerWarning(state, release) : undefined;
  const completedMilestones = state?.milestones.filter(m => m.state === 5).length ?? 0;
  const fundingProgress = state && state.fundingGoal > 0n ? Math.min(100, Number(state.totalContributed * 10000n / state.fundingGoal) / 100) : 0;
  const description = summary?.metadata?.description;
  // Only choose a concise display excerpt; keep the original metadata verbatim below.
  const simpleDescription = description?.split(/(?<=[.!?])\s+|\n+/).find(sentence => !/0x[0-9a-f]{8,}|\b(registry|reviewcoordinator|reviewerstaking|coordinator|projectId|escrow|creator|reviewer)\b/i.test(sentence));
  const display = getProjectDisplayMetadata(project.projectId, {title: summary?.metadata?.title || title, description: simpleDescription});
  const StatusIcon = state?.projectState === 3 ? CircleCheck : state?.projectState === 2 ? CircleAlert : Circle;
  return <article className="registry-card">
    {artwork && <div className="registry-card-art"><ProjectVisual id={project.projectId}/></div>}
    <div className="registry-card-badges"><span>{historical ? 'Lịch sử · đã được thay thế' : legacy ? 'Dự án đời đầu' : '✓ On-chain'}</span>{network && <span className="registry-network-badge">{network}</span>}{release?.superseded && <span className="registry-superseded-badge">v1 · đã được thay thế</span>}</div>
    <header><h3>{display.displayTitle}</h3><p className="registry-card-description">{legacy ? 'Registry cũ · chỉ đọc' : display.displayDescription || 'Khám phá mục tiêu, tiến độ và bằng chứng của dự án.'}</p></header>
    {warning && <p className="registry-card-warning" role="note">{warning}</p>}
    {state ? <section className="project-card-summary" aria-label="Tiến độ dự án">
      <div className="project-card-status" data-state={state.projectState}><StatusIcon size={18} aria-hidden="true"/><strong>{PROJECT_LABELS[state.projectState] ?? 'Chưa xác định'}</strong></div>
      <div className="project-card-progress">
        <div><span className="project-card-section-label">Vốn huy động</span><p>{!advanced && state.fundingGoal > 0n && state.totalContributed >= state.fundingGoal ? 'Đã gọi đủ vốn' : `${formatTokenAmount(state.totalContributed)} / ${formatTokenAmount(state.fundingGoal)} mUSDC`}</p>
          <progress aria-label="Tiến độ gọi vốn" max={100} value={fundingProgress}/>
        </div>
        <div><span className="project-card-section-label">Milestone</span><p>{completedMilestones} / {state.milestones.length} hoàn thành</p>
          <progress aria-label="Tiến độ milestone" max={Math.max(1, state.milestones.length)} value={completedMilestones}/>
        </div>
      </div>
      <p className="project-card-current-step">{state.milestones.some(m => m.state === 2) ? 'Reviewer đang xác minh bằng chứng' : state.projectState === 3 ? 'Tất cả milestone đã hoàn tất' : state.projectState === 0 ? activationOverdue(state) ? 'Đã quá hạn kích hoạt · có thể mở hoàn tiền' : 'Đang gọi vốn' : state.projectState === 2 ? 'Có thể yêu cầu hoàn vốn' : 'Xem bằng chứng và trạng thái reviewer trong dự án'}</p>
    </section> : <p className="project-card-current-step">Chưa có tiến độ đã xác minh ở danh sách này. Xem dự án để kiểm tra trạng thái.</p>}
    <div className="registry-card-footer">{href && <Link className="tl-action tl-action--primary tl-link tl-link--cta registry-view-project" to={href}>Xem dự án <ArrowRight size={16}/></Link>}</div>
    <details className="registry-technical">
      <summary className="tl-action tl-action--disclosure">Thông tin kỹ thuật <ChevronDown size={16}/></summary>
      <div className="registry-technical-panel"><h4>Thông tin kỹ thuật</h4>
          <div className="registry-technical-values"><BlockchainValue label="Project ID" value={project.projectId} end={5}/>
    <div className="registry-card-fields">
      <BlockchainValue label="Creator" value={project.creator}/>
      <BlockchainValue label="Escrow" value={project.escrow}/>
      <BlockchainValue label="Metadata" value={project.metadataURI} metadata/>
    </div></div>
      {description && <div className="registry-full-description"><h4>Mô tả đầy đủ</h4><DescriptionContent text={description} heading="h5"/></div>}
      {state && <dl className="registry-exact-values">
        {Object.entries({'Vốn huy động (mUSDC)': formatTokenAmount(state.totalContributed), 'Mục tiêu (mUSDC)': formatTokenAmount(state.fundingGoal), 'Vốn huy động (số gốc)': state.totalContributed.toString(), 'Mục tiêu (số gốc)': state.fundingGoal.toString(), 'Milestone hoàn thành': `${completedMilestones} / ${state.milestones.length}`, 'Mã trạng thái dự án': state.projectState.toString(), Reviewer: state.reviewer, 'Token góp vốn': state.fundingToken}).map(([label, value]) => <div key={label}><dt>{label}</dt><dd><code>{value}</code></dd></div>)}
      </dl>}
      <dl>
        {display.technicalFixtureLabel && <><div><dt>Dữ liệu kiểm thử</dt><dd>{display.technicalFixtureLabel}</dd></div>{summary?.metadata?.title && <div><dt>Tên trong metadata gốc</dt><dd>{summary.metadata.title}</dd></div>}</>}
        {Object.entries({'Project ID': project.projectId, Creator: project.creator, Escrow: project.escrow, 'Metadata URI': project.metadataURI}).map(([label, value]) => {
          return <div key={label}><dt>{label}</dt><dd><code>{value || 'Chưa có'}</code>{value && <CopyButton value={value} label={label}/>}</dd></div>;
        })}
      </dl></div>
    </details>
  </article>;
}

export function RegistryEmptyState() {
  return <div className="registry-empty"><h3>Chưa có dự án nào.</h3><p>Dự án sẽ hiện ở đây khi hệ thống tìm thấy.</p></div>;
}
