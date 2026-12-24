import React, { lazy, Suspense } from 'react';
import {Navigate, type RouteObject} from 'react-router-dom';

const EvidencePage = lazy(() => import('../pages/EvidencePage/EvidencePage').then(module => ({default: module.EvidencePage})));

const ResearchPage = lazy(() => import('../features/intelligence/ResearchPages').then(module => ({ default: module.ResearchPage })));
const LabPage = lazy(() => import('../features/lab/LabPage').then(module => ({ default: module.LabPage })));
const ResearchDetailPage = lazy(() => import('../features/intelligence/ResearchPages').then(module => ({ default: module.ResearchDetailPage })));

// The entry route starts in the initial module graph, avoiding a second cold-load waterfall.
import {HomePage} from '../pages/HomePage/HomePage';
import {BeginnerHome} from '../features/beginner/BeginnerHome';
import {useGuidedMode} from '../features/guided/GuidedMode';
const LiveBeginnerPage = lazy(() => import('../features/beginner/LiveBeginnerPage').then(module => ({default: module.LiveBeginnerPage})));
const ExplorePage = lazy(() => import('../pages/ExplorePage/ExplorePage').then(module => ({ default: module.ExplorePage })));
const ProjectDetailPage = lazy(() => import('../pages/ProjectDetailPage/ProjectDetailPage').then(module => ({ default: module.ProjectDetailPage })));
const CreateProjectPage = lazy(() => import('../pages/CreateProjectPage/CreateProjectPage').then(module => ({ default: module.CreateProjectPage })));
const DashboardPage = lazy(() => import('../pages/DashboardPage/DashboardPage').then(module => ({ default: module.DashboardPage })));
const FounderDashboardPage = lazy(() => import('../pages/FounderDashboardPage/FounderDashboardPage').then(module => ({ default: module.FounderDashboardPage })));
const DemoJourneyPage = lazy(() => import('../pages/DemoJourneyPage/DemoJourneyPage').then(module => ({default: module.DemoJourneyPage})));
const ActivityPage = lazy(() => import('../pages/ActivityPage/ActivityPage').then(module => ({ default: module.ActivityPage })));
const NotFoundPage = lazy(() => import('../pages/NotFoundPage/NotFoundPage').then(module => ({ default: module.NotFoundPage })));
const SepoliaEscrowPage = lazy(() => import('../pages/SepoliaEscrowPage/SepoliaEscrowPage').then(module => ({ default: module.SepoliaEscrowPage })));
const SepoliaProjectPage = lazy(() => import('../pages/SepoliaProjectPage/SepoliaProjectPage').then(module => ({ default: module.SepoliaProjectPage })));
const SepoliaProjectsPage = lazy(() => import('../pages/SepoliaProjectsPage/SepoliaProjectsPage').then(module => ({ default: module.SepoliaProjectsPage })));
const SepoliaCreateProjectPage = lazy(() => import('../pages/SepoliaCreateProjectPage/SepoliaCreateProjectPage').then(module => ({ default: module.SepoliaCreateProjectPage })));

const SepoliaDashboardPage = lazy(() => import('../pages/SepoliaDashboardPage/SepoliaDashboardPage').then(module => ({ default: module.SepoliaDashboardPage })));

const SepoliaReviewerPage = lazy(() => import('../pages/SepoliaReviewerPage/SepoliaReviewerPage').then(module => ({ default: module.SepoliaReviewerPage })));

const withPageLoader = (page: React.ReactNode) => (
  <Suspense fallback={<div role="status" className="page-loading-shell min-h-[100svh] flex items-center justify-center text-sm text-slate-500">Đang tải trang...</div>}>
    {page}
  </Suspense>
);

/** Beginners start with one question. The expert view keeps the former home page. */
function Start() {return useGuidedMode().advanced ? <HomePage/> : <BeginnerHome/>;}

const localVestingRoutes: RouteObject[] = import.meta.env.DEV ? (() => {
  const VestingPage = lazy(() => import('../features/vesting/VestingPage').then(module => ({default: module.VestingPage})));
  return [{path: 'sepolia/vesting', element: withPageLoader(<VestingPage/>)}];
})() : [];
const localGovernanceRoutes: RouteObject[] = import.meta.env.DEV ? (() => {
  const GovernancePage = lazy(() => import('../features/governance/GovernancePage').then(module => ({default: module.GovernancePage})));
  return ['governance', 'governance/proposals', 'governance/proposals/:governor/:proposalId'].map(path => ({path, element: withPageLoader(<GovernancePage/>)}));
})() : [];

export const presentationRoutes: RouteObject[] = [
      { index: true, element: withPageLoader(<Start />) },
      { path: 'about', element: withPageLoader(<HomePage />) },
      { path: 'bat-dau', element: <BeginnerHome /> },
      { path: 'bat-dau/:flow', element: withPageLoader(<LiveBeginnerPage />) },
      { path: 'research', element: withPageLoader(<ResearchPage />) },
      { path: 'lab', element: withPageLoader(<LabPage />) },
      { path: 'research/:caseId', element: withPageLoader(<ResearchDetailPage />) },
      { path: 'explore', element: withPageLoader(<ExplorePage />) },
      { path: 'projects/:projectId', element: withPageLoader(<ProjectDetailPage />) },
      { path: 'create', element: withPageLoader(<CreateProjectPage />) },
      { path: 'dashboard', element: withPageLoader(<DashboardPage />) },
      { path: 'founder/projects/:projectId', element: withPageLoader(<FounderDashboardPage />) },
      { path: 'demo/journey', element: withPageLoader(<DemoJourneyPage />) },
      { path: 'activity', element: withPageLoader(<ActivityPage />) },
      { path: 'sepolia', element: withPageLoader(<SepoliaEscrowPage />) },
      ...localVestingRoutes,
      ...localGovernanceRoutes,
      { path: 'sepolia/projects/:projectId', element: withPageLoader(<SepoliaProjectPage />) },
      { path: 'sepolia/projects', element: withPageLoader(<SepoliaProjectsPage />) },
      { path: 'sepolia/reviewer', element: withPageLoader(<SepoliaReviewerPage />) },
      { path: 'sepolia/dashboard', element: withPageLoader(<SepoliaDashboardPage />) },
      { path: 'sepolia/create', element: withPageLoader(<SepoliaCreateProjectPage />) },
      { path: 'sepolia/evidence', element: withPageLoader(<EvidencePage />) },
      { path: '404', element: withPageLoader(<NotFoundPage />) },
      { path: '*', element: <Navigate to="/404" replace /> }
];
