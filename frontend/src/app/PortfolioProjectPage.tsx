import {Link, useParams} from 'react-router-dom';
import {useProjects} from '../features/projects/ProjectContext';
import {ProjectVisual} from '../components/ui/ProjectVisual';
import {DescriptionContent} from '../components/ui/DescriptionContent';
import {formatUSDC} from '../utils/format';

/** Display-only projection of the existing Demo data; no contribution/voting/wallet components. */
export function PortfolioProjectPage() {
  const {projectId} = useParams(), {getProjectById} = useProjects();
  const project = getProjectById(projectId ?? '');
  if (!project) return <section className="p-8"><h1>Không tìm thấy dự án demo</h1><Link to="/explore">Khám phá demo</Link></section>;
  return <article className="tl-page-surface mx-auto max-w-5xl space-y-5 px-4 py-8">
    <Link className="tl-action tl-action--secondary" to="/explore">Khám phá demo</Link>
    <h1 className="text-2xl font-bold">{project.title}</h1>
    <p role="note">Dự án mô phỏng · chỉ xem thông tin. Số liệu và bằng chứng minh họa không phải dữ liệu Sepolia đã xác minh.</p>
    <div className="max-h-72 overflow-hidden"><ProjectVisual id={project.id}/></div>
    <p>{project.tagline}</p><DescriptionContent text={project.description}/>
    <dl><dt>Mục tiêu minh họa</dt><dd>{formatUSDC(project.fundingGoalUSDC)} MockUSDC</dd><dt>Đã huy động mô phỏng</dt><dd>{formatUSDC(project.totalRaisedUSDC)} MockUSDC</dd></dl>
    <h2>Cột mốc minh họa</h2><ol>{project.milestones.map(m => <li key={m.id}>{m.title} · {m.status}</li>)}</ol>
    <Link className="tl-action tl-action--secondary" to="/demo/journey">Xem lịch sử Project B có receipt Sepolia</Link>
  </article>;
}
