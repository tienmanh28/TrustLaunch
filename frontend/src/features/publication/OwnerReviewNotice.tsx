import {Link, useLocation} from 'react-router-dom';

/** Per-page data-source label for the published website. Navigation only; never grants authority. */
export function siteNotice(pathname: string): {label: string; text: string} {
  if (pathname === '/sepolia/create') return {label: 'RESTRICTED', text: 'Chức năng ghi on-chain bị khóa trên website công khai. Muốn thực hành, dùng bản mô phỏng.'};
  if (pathname === '/credentials' || pathname === '/sepolia' || pathname.startsWith('/sepolia/'))
    return {label: 'SEPOLIA READ-ONLY', text: 'Dữ liệu thật trên mạng thử Sepolia, chỉ để xem. Bạn không cần ví. Trang chỉ kết nối ví khi bạn bấm Kết nối, và không ký, gửi giao dịch hoặc mint.'};
  if (pathname === '/phase5' || pathname === '/demo/journey')
    return {label: 'SEPOLIA READ-ONLY · LỊCH SỬ', text: 'Bằng chứng tại block/ngày đã ghi, không phải số dư hoặc trạng thái mới nhất.'};
  if (pathname === '/' || pathname === '/features') return {label: 'TRẢI NGHIỆM CHỨC NĂNG', text: 'Mỗi chức năng ghi rõ DEMO / SIMULATION, SEPOLIA READ-ONLY hoặc RESTRICTED.'};
  if (pathname === '/about' || pathname === '/docs') return {label: 'TÌM HIỂU TRUSTLAUNCH', text: 'Nội dung giới thiệu và tài liệu. Website không ký hoặc gửi giao dịch.'};
  return {label: 'DEMO / SIMULATION', text: 'Dữ liệu và thao tác Demo không phải giao dịch blockchain. Không chuyển token thật.'};
}

export function OwnerReviewNotice() {
  const {pathname} = useLocation();
  const {label, text} = siteNotice(pathname);
  return <aside role="note" aria-label="Chế độ trải nghiệm" className="mx-auto max-w-6xl space-y-2 px-4 pt-5 text-sm">
    <strong className="inline-block rounded-full border border-sky-300 bg-sky-100 px-3 py-1 text-sky-900 dark:border-sky-700 dark:bg-sky-900 dark:text-sky-100">{label}</strong>
    <p>{text}</p>
    {pathname !== '/' && <Link className="tl-action tl-action--inline tl-link tl-link--inline" to="/">Chọn nhóm chức năng khác</Link>}
  </aside>;
}
