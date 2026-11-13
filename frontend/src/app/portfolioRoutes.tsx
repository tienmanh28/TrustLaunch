import {lazy, Suspense, type ReactNode} from 'react';
import type {RouteObject} from 'react-router-dom';
import {HomePage} from '../pages/HomePage/HomePage';
import {PortfolioBlockedPage, PortfolioRoute} from './PortfolioPresentation';
import {isPortfolioLocation} from './portfolioPolicy';

const Explore = lazy(() => import('../pages/ExplorePage/ExplorePage').then(m => ({default: m.ExplorePage})));
const Journey = lazy(() => import('../pages/DemoJourneyPage/DemoJourneyPage').then(m => ({default: m.DemoJourneyPage})));
const Project = lazy(() => import('./PortfolioProjectPage').then(m => ({default: m.PortfolioProjectPage})));
const Legacy = lazy(() => import('../pages/SepoliaProjectPage/LegacyRegistryView').then(m => ({default: m.LegacyRegistryView})));
const Research = lazy(() => import('../features/intelligence/ResearchPages').then(m => ({default: m.ResearchPage})));
const ResearchDetail = lazy(() => import('../features/intelligence/ResearchPages').then(m => ({default: m.ResearchDetailPage})));
const Lab = lazy(() => import('../features/lab/LabPage').then(m => ({default: m.LabPage})));
const Evidence = lazy(() => import('../pages/EvidencePage/EvidencePage').then(m => ({default: m.EvidencePage})));
const Features = lazy(() => import('../features/publication/FeatureHub').then(m => ({default: m.FeatureHub})));
function page(children: ReactNode) {
  return <PortfolioRoute allowed={isPortfolioLocation}><Suspense fallback={<p role="status">Đang tải…</p>}>{children}</Suspense></PortfolioRoute>;
}
// Full DApp route modules are not imported into this production route graph.
export const presentationRoutes: RouteObject[] = [
  {index: true, element: page(<HomePage/>)}, {path: 'explore', element: page(<Explore/>)},
  {path: 'demo/journey', element: page(<Journey/>)}, {path: 'projects/:projectId', element: page(<Project/>)},
  {path: 'research', element: page(<Research/>)}, {path: 'research/:caseId', element: page(<ResearchDetail/>)},
  {path: 'lab', element: page(<Lab/>)},
  {path: 'features', element: page(<Features/>)},
  {path: 'sepolia/projects/:projectId', element: page(<PortfolioLegacy/>)},
  {path: 'sepolia/evidence', element: page(<Evidence portfolio/>)},
  {path: '*', element: <PortfolioBlockedPage/>},
];
function PortfolioLegacy() {
  // The route boundary verifies the exact approved project ID before this component is mounted.
  return <Legacy projectId="0xb99ca97d29de9f6bcff8096d4022536d88f58c47b9e503f5c1bd862e28977435"/>;
}
