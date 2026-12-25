import type {OnchainSnapshot} from '../../blockchain/types';
import type {ProjectReviewSnapshot} from '../../blockchain/reviewModel';
import {projectRole} from '../guided/model';
import {ContextualBack} from './ContextualBack';
import {Breadcrumbs, ContextLink} from './TaskContext';
import {projectCrumbs, taskOrigins, type TaskOrigin} from './navigation';
import {useReleasePath} from '../release/ReleaseContext';
import {MILESTONE_LABELS as milestoneLabels, PROJECT_LABELS as projectLabels} from '../escrow/projectLabels';
import {messages} from '../../i18n';

const t = () => messages('sepolia').projectContextHeader;

export function observedProgress(snapshot: OnchainSnapshot) {
  const milestone = snapshot.milestones[Number(snapshot.currentMilestoneId)];
  return [
    {label: t().project, value: projectLabels[snapshot.projectState] ?? t().unknown},
    {label: t().currentMilestone, value: milestone ? milestoneLabels[milestone.state] ?? t().unknown : t().noCurrentMilestone},
    {label: t().rejections, value: milestone ? String(milestone.rejectionCount) : t().noData},
  ];
}
export function ObservedProgress({snapshot}: {snapshot: OnchainSnapshot}) {
  return <section className="task-observed-progress" aria-label={t().progressLabel}><p>{t().progressNote}</p><ol>{observedProgress(snapshot).map(step => <li key={step.label}><small>{step.label}</small><strong>{step.value}</strong></li>)}</ol></section>;
}
export function ProjectContextHeader({title, origin = 'projects', network, snapshot, verified, review}: {title: string; origin?: TaskOrigin; network: string; snapshot?: OnchainSnapshot; verified: boolean; review?: ProjectReviewSnapshot}) {
  const releasePath = useReleasePath();
  const milestone = snapshot?.milestones[Number(snapshot.currentMilestoneId)];
  const knownWithoutReview = snapshot && (!snapshot.account || snapshot.account.toLowerCase() === snapshot.creator.toLowerCase() || snapshot.account.toLowerCase() === snapshot.reviewer.toLowerCase());
  const role = verified && snapshot && (review || knownWithoutReview) ? projectRole(snapshot, snapshot.account, review) : undefined;
  return <header className="task-project-context" aria-label={t().contextLabel}><Breadcrumbs items={projectCrumbs(title, origin).map(crumb => crumb.to ? {...crumb, to: releasePath(crumb.to)} : crumb)}/><div className="task-context-heading"><strong title={title}>{title}</strong><span>{network} · {verified ? t().verified : t().verifying}</span></div><dl className="task-context-facts">
    <div><dt>{t().project}</dt><dd>{snapshot ? projectLabels[snapshot.projectState] ?? t().unknown : t().loadingState}</dd></div>
    <div><dt>Milestone</dt><dd>{snapshot ? milestone ? `${Number(snapshot.currentMilestoneId) + 1} (ID ${snapshot.currentMilestoneId}) · ${milestoneLabels[milestone.state] ?? t().unknown}` : t().noCurrentMilestone : t().loading}</dd></div>
    <div><dt>{t().walletRole}</dt><dd>{role === 'Viewer' ? t().visitor : role ?? t().verifyingRole}</dd></div>
    {snapshot?.account && <div className="task-context-wallet"><dt>{t().viewingWallet}</dt><dd title={snapshot.account}>{snapshot.account.slice(0, 6)}…{snapshot.account.slice(-4)}</dd></div>}
  </dl><div className="task-context-links"><ContextualBack fallback={releasePath(taskOrigins[origin].to)} label={taskOrigins[origin].label} fallbackInBreadcrumb/><a className="tl-action tl-action--secondary tl-link" href="#current-task">{t().currentTask}</a><a className="tl-action tl-action--secondary tl-link" href="#project-history">{t().history}</a></div></header>;
}
