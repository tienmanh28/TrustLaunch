import {Component, type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {isPortfolioPublic} from '../../app/presentation';
import {PORTFOLIO_LEGACY_PATH} from '../../app/portfolioPolicy';

const destinations = [['/', 'Trang chủ'], ['/research', 'Nghiên cứu'],
  ['/sepolia/projects', 'Dự án Sepolia']] as const;

function RecoveryContent({routed = false}: {routed?: boolean}) {
  return <>
    <h1 className="text-2xl font-bold">Không thể mở nội dung này</h1>
    <p className="mt-3">Kết nối có thể đang gián đoạn hoặc trang gặp lỗi. Bạn có thể chuyển sang trang khác hoặc tải lại khi sẵn sàng.</p>
    <nav aria-label="Đường phục hồi" className="mt-4 flex flex-wrap gap-3">
      {(isPortfolioPublic() ? [['/', 'Trang chủ'], ['/research', 'Nghiên cứu'], [PORTFOLIO_LEGACY_PATH, 'Sepolia chỉ đọc']] : destinations).map(([to, label]) => routed
        ? <Link key={to} to={to} className="tl-action tl-action--secondary">{label}</Link>
        : <a key={to} href={to} className="tl-action tl-action--secondary">{label}</a>)}
    </nav>
    <p id="recovery-reload-note" className="mt-4">Thay đổi chưa lưu trong bộ nhớ có thể mất khi tải lại hoặc mở tab mới. Thao tác này không xóa dữ liệu đã lưu.</p>
    <button className="tl-action tl-action--secondary mt-3" aria-describedby="recovery-reload-note"
      onClick={() => window.location.reload()}>Tải lại trang</button>
    <p className="mt-3">Nếu tải lại vẫn gặp lỗi, bạn có thể <a href={window.location.href} target="_blank" rel="noopener noreferrer"
      aria-describedby="recovery-reload-note" className="tl-action tl-action--secondary tl-link">Mở trang này trong tab mới</a>.</p>
  </>;
}

/** No failed-provider hooks, error payloads, retry timers or storage cleanup. */
export class AppErrorBoundary extends Component<{children: ReactNode}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() {return {failed: true};}
  render() {
    return this.state.failed
      ? <main className="mx-auto max-w-3xl p-6 text-slate-800 dark:text-slate-100"><RecoveryContent/></main>
      : this.props.children;
  }
}

/** Router owns recovery on navigation; a cached lazy rejection requires explicit reload. */
export function RouteErrorRecovery() {
  return <section aria-label="Phục hồi nội dung" className="mx-auto max-w-3xl p-6 text-slate-800 dark:text-slate-100">
    <RecoveryContent routed/>
  </section>;
}
