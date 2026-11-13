import {lazy, Suspense, type ReactNode} from 'react';
import {Navigate, type RouteObject} from 'react-router-dom';
import {FeatureHub} from '../features/publication/FeatureHub';

const Explore = lazy(() => import('../pages/ExplorePage/ExplorePage').then(m => ({default: m.ExplorePage})));
const Project = lazy(() => import('../pages/ProjectDetailPage/ProjectDetailPage').then(m => ({default: m.ProjectDetailPage})));
const Create = lazy(() => import('../pages/CreateProjectPage/CreateProjectPage').then(m => ({default: m.CreateProjectPage})));
const Dashboard = lazy(() => import('../pages/DashboardPage/DashboardPage').then(m => ({default: m.DashboardPage})));
const Founder = lazy(() => import('../pages/FounderDashboardPage/FounderDashboardPage').then(m => ({default: m.FounderDashboardPage})));
const Activity = lazy(() => import('../pages/ActivityPage/ActivityPage').then(m => ({default: m.ActivityPage})));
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
const NotFound = lazy(() => import('../pages/NotFoundPage/NotFoundPage').then(m => ({default: m.NotFoundPage})));
const page = (child: ReactNode) => <Suspense fallback={<p role="status" className="p-5">Đang tải chức năng…</p>}>{child}</Suspense>;

// Explicit allowlist: no deploy/admin/local server entry point is imported.
export const presentationRoutes: RouteObject[] = [
  {index: true, element: <FeatureHub/>}, {path: 'features', element: <FeatureHub/>},
  {path: 'explore', element: page(<Explore/>)}, {path: 'projects/:projectId', element: page(<Project/>)},
  {path: 'create', element: page(<Create/>)}, {path: 'dashboard', element: page(<Dashboard/>)},
  {path: 'founder/projects/:projectId', element: page(<Founder/>)}, {path: 'activity', element: page(<Activity/>)},
  {path: 'demo/journey', element: page(<Journey/>)}, {path: 'sepolia', element: page(<Escrow/>)},
  {path: 'sepolia/projects', element: page(<ChainProjects/>)}, {path: 'sepolia/projects/:projectId', element: page(<ChainProject/>)},
  {path: 'sepolia/dashboard', element: page(<ChainDashboard/>)}, {path: 'sepolia/reviewer', element: page(<Reviewer/>)},
  {path: 'sepolia/create', element: <section className="mx-auto max-w-4xl space-y-3 p-6"><h1 className="text-2xl font-bold">Tạo dự án: thực hành trong Demo</h1><p>Đăng ký on-chain tạo contract và cần giao dịch cùng cấu hình metadata/pinning. Trải nghiệm production hiện chỉ đọc; không tự mở quyền này.</p><a className="tl-action tl-action--primary" href="/owner/create">Mở form tạo dự án Demo</a></section>},
  {path: 'sepolia/evidence', element: page(<Evidence publicReadOnly/>)}, {path: 'credentials', element: page(<Credential/>)},
  {path: 'vesting', element: page(<Vesting/>)}, {path: 'governance', element: page(<Governance/>)},
  {path: 'governance/proposals', element: page(<Governance/>)}, {path: 'governance/proposals/:governor/:proposalId', element: page(<Governance/>)},
  {path: 'phase5', element: page(<Phase5/>)}, {path: 'challenges', element: page(<Challenge/>)},
  {path: 'lab', element: page(<Lab/>)}, {path: 'research', element: page(<Research/>)},
  {path: 'research/:caseId', element: page(<ResearchDetail/>)}, {path: '404', element: page(<NotFound/>)},
  {path: '*', element: <Navigate to="/404" replace/>},
];
