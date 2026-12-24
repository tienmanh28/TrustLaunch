import {Link, useParams} from 'react-router-dom';
import {MOCK_PROJECTS} from '../../mocks/projects';
import {DemoEconomics} from './DemoEconomics';

/** Teaching material only: the economic model of one sample project, read next to the research cases. */
export function EconomicsPage() {
  const {projectId} = useParams(), project = MOCK_PROJECTS.find(item => item.id === projectId);
  return <div className="tl-page-surface mx-auto max-w-6xl space-y-5 px-4 py-10">
    <h1 className="text-2xl font-bold">{project ? `Mô hình kinh tế: ${project.title}` : 'Không có mô hình này'}</h1>
    {project ? <DemoEconomics project={project}/> : <p>Đường dẫn không khớp dự án minh họa nào.</p>}
    <p><Link className="tl-link tl-link--inline" to="/research">Về trang Nghiên cứu</Link></p>
  </div>;
}
