import {Navigate, type RouteObject} from 'react-router-dom';

const EvidencePage = lazyPage(['sepolia', 'full'], () => import('../pages/EvidencePage/EvidencePage').then(module => module.EvidencePage));

const ResearchPage = lazyPage(['sepolia', 'full', 'research'], () => import('../features/intelligence/ResearchPages').then(module => module.ResearchPage));
const LabPage = lazyPage(['lab'], () => import('../features/lab/LabPage').then(module => module.LabPage));
const ResearchDetailPage = lazyPage(['sepolia', 'full', 'research'], () => import('../features/intelligence/ResearchPages').then(module => module.ResearchDetailPage));

// The entry route starts in the initial module graph, avoiding a second cold-load waterfall.
import {HomePage as Home} from '../pages/HomePage/HomePage';
import {lazyPage, LocaleBoundary} from '../i18n/LocaleBoundary';
import {BeginnerHome} from '../features/beginner/BeginnerHome';
import {useGuidedMode} from '../features/guided/GuidedMode';
const HomePage = lazyPage(['sepolia', 'full'], async () => Home);
const LiveBeginnerPage = lazyPage(['sepolia', 'full'], () => import('../features/beginner/LiveBeginnerPage').then(module => module.LiveBeginnerPage));
const ExplorePage = lazyPage(['sepolia', 'full'], () => import('../pages/ExplorePage/ExplorePage').then(module => module.ExplorePage));
const ProjectDetailPage = lazyPage(['sepolia', 'full', 'research'], () => import('../pages/ProjectDetailPage/ProjectDetailPage').then(module => module.ProjectDetailPage));
const CreateProjectPage = lazyPage(['sepolia', 'full'], () => import('../pages/CreateProjectPage/CreateProjectPage').then(module => module.CreateProjectPage));
const DashboardPage = lazyPage(['sepolia', 'full'], () => import('../pages/DashboardPage/DashboardPage').then(module => module.DashboardPage));
const FounderDashboardPage = lazyPage(['sepolia', 'full'], () => import('../pages/FounderDashboardPage/FounderDashboardPage').then(module => module.FounderDashboardPage));
const DemoJourneyPage = lazyPage(['sepolia', 'full'], () => import('../pages/DemoJourneyPage/DemoJourneyPage').then(module => module.DemoJourneyPage));
const ActivityPage = lazyPage(['sepolia', 'full'], () => import('../pages/ActivityPage/ActivityPage').then(module => module.ActivityPage));
const NotFoundPage = lazyPage(['sepolia', 'full'], () => import('../pages/NotFoundPage/NotFoundPage').then(module => module.NotFoundPage));
const SepoliaEscrowPage = lazyPage(['sepolia', 'full'], () => import('../pages/SepoliaEscrowPage/SepoliaEscrowPage').then(module => module.SepoliaEscrowPage));
const SepoliaProjectPage = lazyPage(['sepolia', 'full'], () => import('../pages/SepoliaProjectPage/SepoliaProjectPage').then(module => module.SepoliaProjectPage));
const SepoliaProjectsPage = lazyPage(['sepolia', 'full'], () => import('../pages/SepoliaProjectsPage/SepoliaProjectsPage').then(module => module.SepoliaProjectsPage));
const SepoliaCreateProjectPage = lazyPage(['sepolia', 'full'], () => import('../pages/SepoliaCreateProjectPage/SepoliaCreateProjectPage').then(module => module.SepoliaCreateProjectPage));

const SepoliaDashboardPage = lazyPage(['sepolia', 'full'], () => import('../pages/SepoliaDashboardPage/SepoliaDashboardPage').then(module => module.SepoliaDashboardPage));

const SepoliaReviewerPage = lazyPage(['sepolia', 'full'], () => import('../pages/SepoliaReviewerPage/SepoliaReviewerPage').then(module => module.SepoliaReviewerPage));


/** Beginners start with one question. The expert view keeps the former home page. */
function Start() {return useGuidedMode().advanced ? <HomePage/> : <BeginnerHome/>;}

const localVestingRoutes: RouteObject[] = import.meta.env.DEV ? (() => {
  const VestingPage = lazyPage(['sepolia', 'full'], () => import('../features/vesting/VestingPage').then(module => module.VestingPage));
  return [{path: 'sepolia/vesting', element: <VestingPage/>}];
})() : [];
const localGovernanceRoutes: RouteObject[] = import.meta.env.DEV ? (() => {
  const GovernancePage = lazyPage(['sepolia', 'full'], () => import('../features/governance/GovernancePage').then(module => module.GovernancePage));
  return ['governance', 'governance/proposals', 'governance/proposals/:governor/:proposalId'].map(path => ({path, element: <GovernancePage/>}));
})() : [];

export const presentationRoutes: RouteObject[] = [
      { index: true, element: <LocaleBoundary>{() => <Start />}</LocaleBoundary> },
      { path: 'about', element: <HomePage /> },
      { path: 'bat-dau', element: <LocaleBoundary>{() => <BeginnerHome />}</LocaleBoundary> },
      { path: 'bat-dau/:flow', element: <LiveBeginnerPage /> },
      { path: 'research', element: <ResearchPage /> },
      { path: 'lab', element: <LabPage /> },
      { path: 'research/:caseId', element: <ResearchDetailPage /> },
      { path: 'explore', element: <ExplorePage /> },
      { path: 'projects/:projectId', element: <ProjectDetailPage /> },
      { path: 'create', element: <CreateProjectPage /> },
      { path: 'dashboard', element: <DashboardPage /> },
      { path: 'founder/projects/:projectId', element: <FounderDashboardPage /> },
      { path: 'demo/journey', element: <DemoJourneyPage /> },
      { path: 'activity', element: <ActivityPage /> },
      { path: 'sepolia', element: <SepoliaEscrowPage /> },
      ...localVestingRoutes,
      ...localGovernanceRoutes,
      { path: 'sepolia/projects/:projectId', element: <SepoliaProjectPage /> },
      { path: 'sepolia/projects', element: <SepoliaProjectsPage /> },
      { path: 'sepolia/reviewer', element: <SepoliaReviewerPage /> },
      { path: 'sepolia/dashboard', element: <SepoliaDashboardPage /> },
      { path: 'sepolia/create', element: <SepoliaCreateProjectPage /> },
      { path: 'sepolia/evidence', element: <EvidencePage /> },
      { path: '404', element: <NotFoundPage /> },
      { path: '*', element: <Navigate to="/404" replace /> }
];
