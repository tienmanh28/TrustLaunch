import React from 'react';
import {isPortfolioPublic, isOwnerReview} from '../../app/presentation';
import {OwnerReviewNotice} from '../../features/publication/OwnerReviewNotice';
import {DemoPersistenceNotice} from '../../features/persistence/DemoPersistenceNotice';
import {ContextualNavigation} from '../../features/taskFlow/ContextualBack';
import {RouteTaskNavigation} from '../../features/taskFlow/TaskContext';
import {GuidedModeProvider, ModeToggle, Onboarding} from '../../features/guided/GuidedMode';
import { Outlet, useLocation } from 'react-router-dom';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { Footer } from './Footer';
import { RouteScrollReset } from './RouteScrollReset';
import { RoutePageTitle } from './RoutePageTitle';

export const AppLayout: React.FC = () => {
  const {pathname} = useLocation();
  const portfolio = isPortfolioPublic();
  const demo = ['/explore', '/create', '/dashboard', '/activity'].includes(pathname)
    || pathname.startsWith('/projects/') || pathname.startsWith('/founder/projects/');
  return (
    <ContextualNavigation><GuidedModeProvider><div className="app-shell min-h-screen flex flex-col font-sans">
      <RouteScrollReset />
      <RoutePageTitle />
      <Sidebar />
      <Header />
      <main className="workspace flex-1">
        {isOwnerReview() && <OwnerReviewNotice/>}
        <DemoPersistenceNotice/>
        {demo && <p role="note" className="mx-auto max-w-6xl px-4 pt-4 text-sm text-slate-700">Demo / mô phỏng: số liệu và thao tác chỉ lưu trong trình duyệt, chưa được xác minh trên Sepolia. Không tạo giao dịch blockchain hoặc chuyển token thật.</p>}
        <div className={`workspace-preference mx-auto max-w-6xl px-4 pt-4 ${pathname === '/' ? 'home-preference' : ''}`}><ModeToggle/>{pathname === '/' && <Onboarding portalTarget="home-onboarding-slot"/>}</div>{!portfolio && <RouteTaskNavigation/>}{portfolio && <p role="note" className="mx-auto max-w-6xl px-4 py-2 text-sm">Portfolio Public · Không dùng ví, không gửi giao dịch. Phase 3/4 PARTIAL.</p>}<Outlet />
      </main>
      <Footer />
    </div></GuidedModeProvider></ContextualNavigation>
  );
};
