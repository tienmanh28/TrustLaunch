import {lazy, Suspense, type ReactNode} from 'react';
import {Link, Navigate, useParams, useSearchParams, type RouteObject} from 'react-router-dom';
import {FeatureHub, TryPage} from '../features/publication/FeatureHub';
import {StartPage} from '../features/publication/StartPage';
import {RouteLoading} from '../components/feedback/RouteLoading';

const About = lazy(() => import('../pages/HomePage/HomePage').then(m => ({default: m.HomePage})));
const TechnicalDocs = lazy(() => import('../features/publication/TechnicalDocsPage').then(m => ({default: m.TechnicalDocsPage})));

const Journey = lazy(() => import('../pages/DemoJourneyPage/DemoJourneyPage').then(m => ({default: m.DemoJourneyPage})));
const Escrow = lazy(() => import('../pages/SepoliaEscrowPage/SepoliaEscrowPage').then(m => ({default: m.SepoliaEscrowPage})));
const ChainProject = lazy(() => import('../pages/SepoliaProjectPage/SepoliaProjectPage').then(m => ({default: m.SepoliaProjectPage})));
const ChainProjects = lazy(() => import('../pages/SepoliaProjectsPage/SepoliaProjectsPage').then(m => ({default: m.SepoliaProjectsPage})));
const ChainDashboard = lazy(() => import('../pages/SepoliaDashboardPage/SepoliaDashboardPage').then(m => ({default: m.SepoliaDashboardPage})));
const Reviewer = lazy(() => import('../pages/SepoliaReviewerPage/SepoliaReviewerPage').then(m => ({default: m.SepoliaReviewerPage})));
const Evidence = lazy(() => import('../pages/EvidencePage/EvidencePage').then(m => ({default: m.EvidencePage})));
const Credential = lazy(() => import('../features/publication/ReadOnlyCredentialPage').then(m => ({default: m.ReadOnlyCredentialPage})));
const Vesting = lazy(() => import('../features/publication/Phase5Preview').then(m => ({default: m.VestingPreview})));
const Governance = lazy(() => import('../features/publication/Phase5Preview').then(m => ({default: m.GovernancePreview})));
const Phase5 = lazy(() => import('../features/publication/Phase5Evidence').then(m => ({default: m.Phase5Evidence})));
const Challenge = lazy(() => import('../features/phase4/Phase4Workbench').then(m => ({default: m.Phase4Workbench})));
const Lab = lazy(() => import('../features/lab/LabPage').then(m => ({default: m.LabPage})));
const Research = lazy(() => import('../features/intelligence/ResearchPages').then(m => ({default: m.ResearchPage})));
const ResearchDetail = lazy(() => import('../features/intelligence/ResearchPages').then(m => ({default: m.ResearchDetailPage})));
const Economics = lazy(() => import('../features/intelligence/EconomicsPage').then(m => ({default: m.EconomicsPage})));
const NotFound = lazy(() => import('../pages/NotFoundPage/NotFoundPage').then(m => ({default: m.NotFoundPage})));
const SimBeginner = lazy(() => import('../features/beginner/SimBeginnerPage').then(m => ({default: m.SimBeginnerPage})));
const page = (child: ReactNode) => <Suspense fallback={<RouteLoading/>}>{child}</Suspense>;

function RestrictedOnchainCreate() {
  return <section className="mx-auto max-w-6xl space-y-3 px-4 py-6"><h1 className="text-2xl font-bold">Tạo dự án on-chain: RESTRICTED</h1>
    <p>Đăng ký on-chain tạo contract và cần giao dịch cùng cấu hình metadata/pinning. Website công khai chỉ đọc nên chức năng này bị khóa; không tự mở quyền này.</p>
    <Link className="tl-action tl-action--primary tl-solid" to="/bat-dau/tao-du-an">Thử tạo dự án, bản mô phỏng</Link></section>;
}
/** Older demo project links: the economics tab is study material and has its own page; the rest is the contributor flow. */
function OldDemoProject() {
  const {projectId} = useParams(), [query] = useSearchParams();
  return <Navigate replace to={query.get('tab') === 'economics' ? `/research/mo-hinh/${encodeURIComponent(projectId ?? '')}` : '/bat-dau/gop-von'}/>;
}
const moved = (to: string) => <Navigate to={to} replace/>;

// Explicit allowlist: no deploy/admin/local server entry point is imported.
export const presentationRoutes: RouteObject[] = [
  {index: true, element: <StartPage/>}, {path: 'features', element: <FeatureHub/>}, {path: 'dung-thu', element: <TryPage/>},
  {path: 'bat-dau', element: moved('/')}, {path: 'bat-dau/:flow', element: page(<SimBeginner/>)},
  {path: 'about', element: page(<About/>)}, {path: 'docs', element: page(<TechnicalDocs/>)},
  // The older browser-only demo was merged into the beginner simulation. Its links keep working.
  {path: 'explore', element: moved('/bat-dau/gop-von')}, {path: 'projects/:projectId', element: <OldDemoProject/>},
  {path: 'create', element: moved('/bat-dau/tao-du-an')}, {path: 'dashboard', element: moved('/bat-dau/gop-von')},
  {path: 'founder/projects/:projectId', element: moved('/bat-dau/tao-du-an')}, {path: 'activity', element: moved('/')},
  {path: 'demo/journey', element: page(<Journey/>)}, {path: 'sepolia', element: page(<Escrow/>)},
  {path: 'sepolia/projects', element: page(<ChainProjects/>)}, {path: 'sepolia/projects/:projectId', element: page(<ChainProject/>)},
  {path: 'sepolia/dashboard', element: page(<ChainDashboard/>)}, {path: 'sepolia/reviewer', element: page(<Reviewer/>)},
  {path: 'sepolia/create', element: <RestrictedOnchainCreate/>},
  {path: 'sepolia/evidence', element: page(<Evidence publicReadOnly/>)}, {path: 'credentials', element: page(<Credential/>)},
  {path: 'vesting', element: page(<Vesting/>)}, {path: 'governance', element: page(<Governance/>)},
  {path: 'governance/proposals', element: page(<Governance/>)}, {path: 'governance/proposals/:governor/:proposalId', element: page(<Governance/>)},
  {path: 'phase5', element: page(<Phase5/>)}, {path: 'challenges', element: page(<Challenge/>)},
  {path: 'lab', element: page(<Lab/>)}, {path: 'research', element: page(<Research/>)},
  {path: 'research/:caseId', element: page(<ResearchDetail/>)}, {path: 'research/mo-hinh/:projectId', element: page(<Economics/>)}, {path: '404', element: page(<NotFound/>)},
  {path: '*', element: <Navigate to="/404" replace/>},
];
