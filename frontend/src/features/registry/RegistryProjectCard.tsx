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
import {messages} from '../../i18n';

const t = () => messages('sepolia').registryProjectCard;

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
      <code title={value} aria-label={value}>{display ? shortenValue(display, ipfs ? 7 : start, end) : t().none}</code>
      {value && <div className="registry-value-actions"><CopyButton value={value} label={metadata ? 'metadata URI' : label === 'Project ID' ? 'project ID' : `${label} address`}/>
        {href && <a className="tl-action tl-action--external tl-link tl-link--action tl-link--external registry-copy" href={href} target="_blank" rel="noopener noreferrer" aria-label={t().openMetadataNewTab} title={t().openMetadata}><ExternalLink size={16}/></a>}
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
  const title = historical ? t().historicalTitle : legacy ? t().legacyTitle : t().projectNumber(project.projectId.slice(2, 8));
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
    <div className="registry-card-badges"><span>{historical ? t().historicalBadge : legacy ? t().legacyTitle : '✓ On-chain'}</span>{network && <span className="registry-network-badge">{network}</span>}{release?.superseded && <span className="registry-superseded-badge">{t().supersededBadge}</span>}</div>
    <header><h3>{display.displayTitle}</h3><p className="registry-card-description">{legacy ? t().legacyDescription : display.displayDescription || t().defaultDescription}</p></header>
    {warning && <p className="registry-card-warning" role="note">{warning}</p>}
    {state ? <section className="project-card-summary" aria-label={t().progressLabel}>
      <div className="project-card-status" data-state={state.projectState}><StatusIcon size={18} aria-hidden="true"/><strong>{PROJECT_LABELS[state.projectState] ?? t().unknown}</strong></div>
      <div className="project-card-progress">
        <div><span className="project-card-section-label">{t().raised}</span><p>{!advanced && state.fundingGoal > 0n && state.totalContributed >= state.fundingGoal ? t().fullyFunded : `${formatTokenAmount(state.totalContributed)} / ${formatTokenAmount(state.fundingGoal)} mUSDC`}</p>
          <progress aria-label={t().fundingProgress} max={100} value={fundingProgress}/>
        </div>
        <div><span className="project-card-section-label">Milestone</span><p>{t().milestonesDone(completedMilestones, state.milestones.length)}</p>
          <progress aria-label={t().milestoneProgress} max={Math.max(1, state.milestones.length)} value={completedMilestones}/>
        </div>
      </div>
      <p className="project-card-current-step">{state.milestones.some(m => m.state === 2) ? t().stepReviewing : state.projectState === 3 ? t().stepCompleted : state.projectState === 0 ? activationOverdue(state) ? t().stepOverdue : t().stepFunding : state.projectState === 2 ? t().stepRefund : t().stepSeeProject}</p>
    </section> : <p className="project-card-current-step">{t().noVerifiedProgress}</p>}
    <div className="registry-card-footer">{href && <Link className="tl-action tl-action--primary tl-link tl-link--cta registry-view-project" to={href}>{t().viewProject}<ArrowRight size={16}/></Link>}</div>
    <details className="registry-technical">
      <summary className="tl-action tl-action--disclosure">{t().technicalToggle}<ChevronDown size={16}/></summary>
      <div className="registry-technical-panel"><h4>{t().technicalHeading}</h4>
          <div className="registry-technical-values"><BlockchainValue label="Project ID" value={project.projectId} end={5}/>
    <div className="registry-card-fields">
      <BlockchainValue label="Creator" value={project.creator}/>
      <BlockchainValue label="Escrow" value={project.escrow}/>
      <BlockchainValue label="Metadata" value={project.metadataURI} metadata/>
    </div></div>
      {description && <div className="registry-full-description"><h4>{t().fullDescription}</h4><DescriptionContent text={description} heading="h5"/></div>}
      {state && <dl className="registry-exact-values">
        {([[t().raisedAmount, formatTokenAmount(state.totalContributed)], [t().goalAmount, formatTokenAmount(state.fundingGoal)], [t().raisedRaw, state.totalContributed.toString()], [t().goalRaw, state.fundingGoal.toString()], [t().completedMilestones, `${completedMilestones} / ${state.milestones.length}`], [t().stateCode, state.projectState.toString()], ['Reviewer', state.reviewer], [t().fundingToken, state.fundingToken]] satisfies [string, string][]).map(([label, value]) => <div key={label}><dt>{label}</dt><dd><code>{value}</code></dd></div>)}
      </dl>}
      <dl>
        {display.technicalFixtureLabel && <><div><dt>{t().testData}</dt><dd>{display.technicalFixtureLabel}</dd></div>{summary?.metadata?.title && <div><dt>{t().originalTitle}</dt><dd>{summary.metadata.title}</dd></div>}</>}
        {Object.entries({'Project ID': project.projectId, Creator: project.creator, Escrow: project.escrow, 'Metadata URI': project.metadataURI}).map(([label, value]) => {
          return <div key={label}><dt>{label}</dt><dd><code>{value || t().none}</code>{value && <CopyButton value={value} label={label}/>}</dd></div>;
        })}
      </dl></div>
    </details>
  </article>;
}

export function RegistryEmptyState() {
  return <div className="registry-empty"><h3>{t().emptyTitle}</h3><p>{t().emptyText}</p></div>;
}
