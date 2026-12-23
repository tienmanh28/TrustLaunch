import type {OnchainSnapshot} from '../../blockchain/types';
import type {ProjectReviewSnapshot} from '../../blockchain/reviewModel';
import {projectRole} from '../guided/model';
import {ContextualBack} from './ContextualBack';
import {Breadcrumbs, ContextLink} from './TaskContext';
import {projectCrumbs, taskOrigins, type TaskOrigin} from './navigation';
import {useReleasePath} from '../release/ReleaseContext';
import {MILESTONE_LABELS as milestoneLabels, PROJECT_LABELS as projectLabels} from '../escrow/projectLabels';

export function observedProgress(snapshot: OnchainSnapshot) {
  const milestone = snapshot.milestones[Number(snapshot.currentMilestoneId)];
  return [
    {label: 'Dự án', value: projectLabels[snapshot.projectState] ?? 'Chưa xác định'},
    {label: 'Milestone hiện tại', value: milestone ? milestoneLabels[milestone.state] ?? 'Chưa xác định' : 'Không có milestone hiện tại'},
    {label: 'Lần từ chối đã ghi nhận', value: milestone ? String(milestone.rejectionCount) : 'Chưa có dữ liệu'},
  ];
}
export function ObservedProgress({snapshot}: {snapshot: OnchainSnapshot}) {
  return <section className="task-observed-progress" aria-label="Tiến độ theo trạng thái đã đọc"><p>Tiến độ theo trạng thái đã đọc · không phải các bước tự động</p><ol>{observedProgress(snapshot).map(step => <li key={step.label}><small>{step.label}</small><strong>{step.value}</strong></li>)}</ol></section>;
}
export function ProjectContextHeader({title, origin = 'projects', network, snapshot, verified, review}: {title: string; origin?: TaskOrigin; network: string; snapshot?: OnchainSnapshot; verified: boolean; review?: ProjectReviewSnapshot}) {
  const releasePath = useReleasePath();
  const milestone = snapshot?.milestones[Number(snapshot.currentMilestoneId)];
  const knownWithoutReview = snapshot && (!snapshot.account || snapshot.account.toLowerCase() === snapshot.creator.toLowerCase() || snapshot.account.toLowerCase() === snapshot.reviewer.toLowerCase());
  const role = verified && snapshot && (review || knownWithoutReview) ? projectRole(snapshot, snapshot.account, review) : undefined;
  return <header className="task-project-context" aria-label="Ngữ cảnh dự án hiện tại"><Breadcrumbs items={projectCrumbs(title, origin).map(crumb => crumb.to ? {...crumb, to: releasePath(crumb.to)} : crumb)}/><div className="task-context-heading"><strong title={title}>{title}</strong><span>{network} · {verified ? 'Đã đọc mới' : 'Đang xác minh · chỉ đọc ngữ cảnh'}</span></div><dl className="task-context-facts">
    <div><dt>Dự án</dt><dd>{snapshot ? projectLabels[snapshot.projectState] ?? 'Chưa xác định' : 'Đang tải trạng thái'}</dd></div>
    <div><dt>Milestone</dt><dd>{snapshot ? milestone ? `${Number(snapshot.currentMilestoneId) + 1} (ID ${snapshot.currentMilestoneId}) · ${milestoneLabels[milestone.state] ?? 'Chưa xác định'}` : 'Không có milestone hiện tại' : 'Đang tải'}</dd></div>
    <div><dt>Vai trò của ví</dt><dd>{role === 'Viewer' ? 'Khách xem' : role ?? 'Đang xác minh'}</dd></div>
    {snapshot?.account && <div className="task-context-wallet"><dt>Ví đang xem</dt><dd title={snapshot.account}>{snapshot.account.slice(0, 6)}…{snapshot.account.slice(-4)}</dd></div>}
  </dl><div className="task-context-links"><ContextualBack fallback={releasePath(taskOrigins[origin].to)} label={taskOrigins[origin].label} fallbackInBreadcrumb/><a className="tl-action tl-action--secondary tl-link" href="#current-task">Việc hiện tại</a><a className="tl-action tl-action--secondary tl-link" href="#project-history">Lịch sử</a></div></header>;
}
