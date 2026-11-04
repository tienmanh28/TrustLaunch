import type {ReactNode} from 'react';
import {Link, useLocation} from 'react-router-dom';
import {ThemeToggle} from '../features/theme/ThemeToggle';
import {presentationMode} from './presentation';
import {portfolioNavigation} from './portfolioPolicy';

export function PortfolioHeader() {
  return <header className="app-topbar sticky top-0 z-40 border-b bg-white/95 dark:bg-slate-900/95">
    <div className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-3 px-4 py-2">
      <Link to="/" className="tl-action tl-action--navigation font-semibold">TrustLaunch · Portfolio</Link>
      <span className="text-xs">Public · không dùng ví</span><ThemeToggle/>
    </div>
  </header>;
}
export function PortfolioFooter() {
  return <footer className="border-t p-4 text-sm space-y-3">
    <nav aria-label="Portfolio">{portfolioNavigation.map(x => <Link className="tl-action tl-action--navigation inline-flex mr-3" key={x.to} to={x.to}>{x.label}</Link>)}</nav>
    <p>Demo mô phỏng và Sepolia chỉ đọc · MockUSDC không có giá trị tiền thật.</p>
    <p>Phase 3/4 PARTIAL. PROD-REPUTATION-001 OPEN: cảnh báo MetaMask chưa được xác minh xử lý. Không kết nối ví hoặc bỏ qua bảo vệ ví.</p>
  </footer>;
}
export function PortfolioBlockedPage() {
  return <section className="tl-page-surface mx-auto max-w-4xl space-y-4 px-4 py-12">
    <h1>Trang này không thuộc Portfolio Public</h1><p>Chỉ mở Demo, thông tin dự án và Sepolia legacy chỉ đọc. Không có thao tác ví hoặc giao dịch ở đây.</p>
    <Link className="tl-action tl-action--secondary" to="/explore">Khám phá demo</Link>
  </section>;
}
export function PresentationGate({children}: {children: ReactNode}) {
  const mode = presentationMode();
  if (mode === 'blocked') return <main><h1>Cấu hình presentation không hợp lệ</h1><p>Ứng dụng đã dừng; không truy cập ví hoặc giao dịch.</p></main>;
  return children;
}
export function PortfolioRoute({children, allowed}: {children: ReactNode; allowed: (pathname: string, search: string) => boolean}) {
  const location = useLocation();
  return allowed(location.pathname, location.search) ? children : <PortfolioBlockedPage/>;
}
