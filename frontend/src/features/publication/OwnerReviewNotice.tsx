import {useLocation} from 'react-router-dom';
export function OwnerReviewNotice() {
  const {pathname} = useLocation();
  const live = pathname === '/credentials' || pathname === '/sepolia' || pathname.startsWith('/sepolia/');
  const historical = pathname === '/phase5';
  return <aside role="note" aria-label="Chế độ trải nghiệm" className="mx-auto max-w-6xl space-y-2 px-4 pt-5 text-sm">
    <strong className="inline-block rounded-full bg-sky-100 px-3 py-1 text-sky-900 dark:bg-sky-900 dark:text-sky-100">{live ? 'TESTNET · READ-ONLY' : historical ? 'READ-ONLY · LỊCH SỬ SEPOLIA' : pathname === '/' ? 'TRẢI NGHIỆM CHỨC NĂNG' : 'DEMO / SIMULATION'}</strong>
    <p>{live ? 'Đọc dữ liệu Sepolia. Chỉ kết nối ví khi bạn bấm Kết nối; website không ký, gửi giao dịch hoặc mint.' : historical ? 'Bằng chứng tại block/ngày đã ghi, không phải số dư hoặc trạng thái mới nhất.' : 'Dữ liệu và thao tác Demo không phải giao dịch blockchain. Không chuyển token thật.'}</p>
    <a className="tl-link tl-link--navigation" href="/features">Chọn nhóm chức năng khác</a>
  </aside>;
}
