import {Link, Navigate, useParams, useSearchParams, type RouteObject} from 'react-router-dom';
import {FeatureHub, TryPage} from '../features/publication/FeatureHub';
import {StartPage} from '../features/publication/StartPage';
import {lazyPage, LocaleBoundary} from '../i18n/LocaleBoundary';
import {messages} from '../i18n';

const t = () => messages('core').ownerRoutes;

const About = lazyPage(['sepolia'], () => import('../pages/HomePage/HomePage').then(m => m.HomePage));
const TechnicalDocs = lazyPage(['sepolia'], () => import('../features/publication/TechnicalDocsPage').then(m => m.TechnicalDocsPage));

const Journey = lazyPage(['sepolia'], () => import('../pages/DemoJourneyPage/DemoJourneyPage').then(m => m.DemoJourneyPage));
const Escrow = lazyPage(['sepolia'], () => import('../pages/SepoliaEscrowPage/SepoliaEscrowPage').then(m => m.SepoliaEscrowPage));
const ChainProject = lazyPage(['sepolia'], () => import('../pages/SepoliaProjectPage/SepoliaProjectPage').then(m => m.SepoliaProjectPage));
const ChainProjects = lazyPage(['sepolia'], () => import('../pages/SepoliaProjectsPage/SepoliaProjectsPage').then(m => m.SepoliaProjectsPage));
const ChainDashboard = lazyPage(['sepolia'], () => import('../pages/SepoliaDashboardPage/SepoliaDashboardPage').then(m => m.SepoliaDashboardPage));
const Reviewer = lazyPage(['sepolia'], () => import('../pages/SepoliaReviewerPage/SepoliaReviewerPage').then(m => m.SepoliaReviewerPage));
const Evidence = lazyPage<{publicReadOnly?: boolean}>(['sepolia'], () => import('../pages/EvidencePage/EvidencePage').then(m => m.EvidencePage));
const Credential = lazyPage(['sepolia'], () => import('../features/publication/ReadOnlyCredentialPage').then(m => m.ReadOnlyCredentialPage));
const Vesting = lazyPage(['sepolia'], () => import('../features/publication/Phase5Preview').then(m => m.VestingPreview));
const Governance = lazyPage(['sepolia'], () => import('../features/publication/Phase5Preview').then(m => m.GovernancePreview));
const Phase5 = lazyPage(['sepolia'], () => import('../features/publication/Phase5Evidence').then(m => m.Phase5Evidence));
const Challenge = lazyPage(['sepolia'], () => import('../features/phase4/Phase4Workbench').then(m => m.Phase4Workbench));
const Lab = lazyPage(['lab'], () => import('../features/lab/LabPage').then(m => m.LabPage));
const Research = lazyPage(['research'], () => import('../features/intelligence/ResearchPages').then(m => m.ResearchPage));
const ResearchDetail = lazyPage(['research'], () => import('../features/intelligence/ResearchPages').then(m => m.ResearchDetailPage));
const Economics = lazyPage(['research'], () => import('../features/intelligence/EconomicsPage').then(m => m.EconomicsPage));
const NotFound = lazyPage(['sepolia'], () => import('../pages/NotFoundPage/NotFoundPage').then(m => m.NotFoundPage));
const SimBeginner = lazyPage([], () => import('../features/beginner/SimBeginnerPage').then(m => m.SimBeginnerPage));

function RestrictedOnchainCreate() {
  return <section className="mx-auto max-w-6xl space-y-3 px-4 py-6"><h1 className="text-2xl font-bold">{t().createTitle}</h1>
    <p>{t().createText}</p>
    <Link className="tl-action tl-action--primary tl-solid" to="/bat-dau/tao-du-an">{t().createTry}</Link></section>;
}
/** Older demo project links: the economics tab is study material and has its own page; the rest is the contributor flow. */
function OldDemoProject() {
  const {projectId} = useParams(), [query] = useSearchParams();
  return <Navigate replace to={query.get('tab') === 'economics' ? `/research/mo-hinh/${encodeURIComponent(projectId ?? '')}` : '/bat-dau/gop-von'}/>;
}
const moved = (to: string) => <Navigate to={to} replace/>;

// Explicit allowlist: no deploy/admin/local server entry point is imported.
export const presentationRoutes: RouteObject[] = [
  {index: true, element: <LocaleBoundary>{() => <StartPage/>}</LocaleBoundary>}, {path: 'features', element: <LocaleBoundary>{() => <FeatureHub/>}</LocaleBoundary>}, {path: 'dung-thu', element: <LocaleBoundary>{() => <TryPage/>}</LocaleBoundary>},
  {path: 'bat-dau', element: moved('/')}, {path: 'bat-dau/:flow', element: <SimBeginner/>},
  {path: 'about', element: <About/>}, {path: 'docs', element: <TechnicalDocs/>},
  // The older browser-only demo was merged into the beginner simulation. Its links keep working.
  {path: 'explore', element: moved('/bat-dau/gop-von')}, {path: 'projects/:projectId', element: <OldDemoProject/>},
  {path: 'create', element: moved('/bat-dau/tao-du-an')}, {path: 'dashboard', element: moved('/bat-dau/gop-von')},
  {path: 'founder/projects/:projectId', element: moved('/bat-dau/tao-du-an')}, {path: 'activity', element: moved('/')},
  {path: 'demo/journey', element: <Journey/>}, {path: 'sepolia', element: <Escrow/>},
  {path: 'sepolia/projects', element: <ChainProjects/>}, {path: 'sepolia/projects/:projectId', element: <ChainProject/>},
  {path: 'sepolia/dashboard', element: <ChainDashboard/>}, {path: 'sepolia/reviewer', element: <Reviewer/>},
  {path: 'sepolia/create', element: <LocaleBoundary>{() => <RestrictedOnchainCreate/>}</LocaleBoundary>},
  {path: 'sepolia/evidence', element: <Evidence publicReadOnly/>}, {path: 'credentials', element: <Credential/>},
  {path: 'vesting', element: <Vesting/>}, {path: 'governance', element: <Governance/>},
  {path: 'governance/proposals', element: <Governance/>}, {path: 'governance/proposals/:governor/:proposalId', element: <Governance/>},
  {path: 'phase5', element: <Phase5/>}, {path: 'challenges', element: <Challenge/>},
  {path: 'lab', element: <Lab/>}, {path: 'research', element: <Research/>},
  {path: 'research/:caseId', element: <ResearchDetail/>}, {path: 'research/mo-hinh/:projectId', element: <Economics/>}, {path: '404', element: <NotFound/>},
  {path: '*', element: <Navigate to="/404" replace/>},
];
