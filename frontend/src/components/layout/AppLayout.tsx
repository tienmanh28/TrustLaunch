import React, {useRef} from 'react';
import {isOwnerReview} from '../../app/presentation';
import './site-shell.css';
import {SectionTabs} from '../../features/publication/SectionTabs';
import {OwnerReviewNotice} from '../../features/publication/OwnerReviewNotice';
import {DemoPersistenceNotice} from '../../features/persistence/DemoPersistenceNotice';
import {ContextualNavigation} from '../../features/taskFlow/ContextualBack';
import {RouteTaskNavigation} from '../../features/taskFlow/TaskContext';
import {BEGINNER_PATH, isBeginnerPath} from '../../features/beginner/policy';
import {GuidedModeProvider, ModeToggle, Onboarding, useGuidedMode} from '../../features/guided/GuidedMode';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { Footer } from './Footer';
import { RouteScrollReset } from './RouteScrollReset';
import { RoutePageTitle } from './RoutePageTitle';

function Preference() {
  const {pathname, search} = useLocation(), navigate = useNavigate(), {advanced} = useGuidedMode();
  const flow = isBeginnerPath(pathname);
  // Coming back from the expert view returns to the same step, not to an expert page with beginner's words around it.
  const left = useRef<{from: string; to: string}>(undefined);
  // The published flow is a simulation with one level only, so there is nothing to choose there.
  if (flow && isOwnerReview()) return null;
  // The marketing page hosts onboarding: /about on the published site and for beginners, / for experts.
  const home = pathname === (isOwnerReview() || !advanced ? '/about' : '/'), project = new URLSearchParams(search).get('du-an');
  const beginner = () => {
    const back = left.current?.to === pathname ? left.current.from : (pathname === '/sepolia/create' ? `${BEGINNER_PATH}/tao-du-an` : pathname === '/sepolia/reviewer' ? `${BEGINNER_PATH}/tham-dinh` : undefined);
    left.current = undefined; if (back && !isOwnerReview()) navigate(back);
  };
  const expert = () => {
    if (!flow) return;
    const to = project ? `/sepolia/projects/${project}` : pathname.endsWith('/tham-dinh') ? '/sepolia/reviewer' : pathname.endsWith('/tao-du-an') ? '/sepolia/create' : '/';
    left.current = {from: pathname + search, to}; navigate(to);
  };
  return <div className={`workspace-preference mx-auto max-w-6xl px-4 pt-4 ${home ? 'home-preference' : ''}`}><ModeToggle onExpert={expert} onBeginner={beginner}/>{home && <Onboarding portalTarget="home-onboarding-slot"/>}</div>;
}

export const AppLayout: React.FC = () => {
  const {pathname} = useLocation();
  const demo = ['/explore', '/create', '/dashboard', '/activity'].includes(pathname)
    || pathname.startsWith('/projects/') || pathname.startsWith('/founder/projects/');
  return (
    <ContextualNavigation><GuidedModeProvider><div className="app-shell min-h-screen flex flex-col font-sans">
      <RouteScrollReset />
      <RoutePageTitle />
      <Sidebar />
      <Header />
      <main className="workspace flex-1">
        {/* A beginner flow is one task from start to end, so it shows no way sideways; the menu still leads back. */}
        {isOwnerReview() && !isBeginnerPath(pathname) && <SectionTabs/>}
        {/* The start page and the simulation say MÔ PHỎNG themselves, right where the visitor acts. */}
        {isOwnerReview() && pathname !== '/' && !isBeginnerPath(pathname) && <OwnerReviewNotice/>}
        {/* This notice is about the older demo's saved data, which the beginner flow does not use. */}
        {!isOwnerReview() && !isBeginnerPath(pathname) && <DemoPersistenceNotice/>}
        {demo && <p role="note" className="mx-auto max-w-6xl px-4 pt-4 text-sm text-slate-700">Demo / mô phỏng: số liệu và thao tác chỉ lưu trong trình duyệt, chưa được xác minh trên Sepolia. Không tạo giao dịch blockchain hoặc chuyển token thật.</p>}
        <Preference/><RouteTaskNavigation/><Outlet />
      </main>
      <Footer />
    </div></GuidedModeProvider></ContextualNavigation>
  );
};
