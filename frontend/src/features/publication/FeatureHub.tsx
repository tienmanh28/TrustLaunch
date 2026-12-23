import {Link} from 'react-router-dom';
import './publication.css';
import {ArrowRight, Lock} from 'lucide-react';
import {discoveryFeatures, featureGroups, restrictedCapabilities, type FeatureKind} from './featureCatalog';

const legend: readonly {kind: FeatureKind; text: string}[] = [
  {kind: 'DEMO / SIMULATION', text: 'Mô phỏng trong trình duyệt. MockUSDC Demo không phải token thật; số dư Demo không phải số dư on-chain.'},
  {kind: 'SEPOLIA READ-ONLY', text: 'Đọc dữ liệu thật từ Sepolia testnet hoặc snapshot lịch sử có ghi rõ block/ngày.'},
  {kind: 'LIVE ON-CHAIN', text: 'Không có trên website này. Giao dịch thật chỉ chạy trong bản Full DApp local khi Owner tự ký.'},
  {kind: 'RESTRICTED', text: 'Có trong hệ thống nhưng bị khóa trên website công khai (xem danh sách bên dưới).'},
];

export function KindBadge({kind}: {kind: FeatureKind}) {
  return <span className={`feature-kind feature-kind--${kind === 'DEMO / SIMULATION' ? 'demo' : kind === 'SEPOLIA READ-ONLY' ? 'readonly' : kind === 'RESTRICTED' ? 'restricted' : 'live'}`}>{kind}</span>;
}

export function FeatureHub() {
  return <section className="tl-page-surface feature-hub mx-auto max-w-6xl space-y-8 px-4 py-10">
    <header className="space-y-3"><p className="section-eyebrow">TRUSTLAUNCH · GỌI VỐN THEO MILESTONE</p>
      <h1 className="text-3xl font-bold">Khám phá và thử các tính năng</h1>
      <p className="max-w-3xl">TrustLaunch giữ vốn trong smart contract escrow và chỉ giải ngân từng milestone khi bằng chứng được reviewer duyệt; nếu dự án thất bại, người ủng hộ được hoàn phần vốn chưa giải ngân. Chọn một nhóm để thử ngay, không cần ví.</p>
      <div className="feature-hub-actions flex flex-wrap items-center gap-3">
        <Link className="tl-action tl-action--primary ui-button ui-button-primary tl-link tl-link--cta inline-flex items-center gap-2 px-5 font-semibold text-white" to="/explore">Thử Demo gọi vốn <ArrowRight size={16} aria-hidden="true"/></Link>
        <Link className="tl-action tl-action--secondary tl-link tl-link--action" to="/about">Giới thiệu TrustLaunch</Link>
        <Link className="tl-action tl-action--secondary tl-link tl-link--action" to="/sepolia/projects">Xem dữ liệu Sepolia</Link>
      </div>
      <p className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm dark:border-sky-800 dark:bg-sky-950">Demo chỉ lưu trong trình duyệt. Khu vực Sepolia trên website này chỉ đọc: kết nối ví là tùy chọn và không cấp quyền ký, gửi giao dịch hoặc mint CredentialNFT.</p>
    </header>
    <section aria-label="Phân loại chức năng" className="feature-legend grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {legend.map(x => <div key={x.kind} className="rounded-xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-700 dark:bg-slate-900"><KindBadge kind={x.kind}/><p className="mt-2 text-slate-600 dark:text-slate-300">{x.text}</p></div>)}
    </section>
    {featureGroups.map(({group, summary}) => <section key={group} aria-label={group} className="space-y-3">
      <div><h2 className="text-xl font-semibold">{group}</h2><p className="text-sm text-slate-600 dark:text-slate-300">{summary}</p></div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{discoveryFeatures.filter(f => f.group === group).map(({id, title, kind, description, href, icon: Icon}) => <article key={id} className="feature-card flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-2"><span className="feature-card-icon" aria-hidden="true"><Icon size={20}/></span>{kind ? <KindBadge kind={kind}/> : <span className="feature-kind feature-kind--info">TÌM HIỂU</span>}</div>
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="flex-1 text-sm text-slate-600 dark:text-slate-300">{description}</p>
        <Link className="tl-action tl-action--secondary tl-link tl-link--action" to={href}>Mở {title}</Link>
      </article>)}</div>
    </section>)}
    <aside aria-label="Giới hạn công bố" className="space-y-3 rounded-xl border border-[color:var(--tl-border)] p-4 text-sm"><h2 className="flex items-center gap-2 font-semibold"><Lock size={16} className="shrink-0" aria-hidden="true"/>RESTRICTED: những phần không mở trên website</h2>
      <ul className="grid gap-2 sm:grid-cols-2">{restrictedCapabilities.map(x => <li key={x.title}><KindBadge kind="RESTRICTED"/> <strong>{x.title}.</strong> {x.detail}</li>)}</ul>
      <p>Theo hồ sơ nghiệm thu: Phase 3 phạm vi gốc PARTIAL (G1/G7 BLOCKED), Phase 4 PARTIAL; các LIVE scenario Phase 4 còn deferred không được chuyển thành PASS. Smart contract chưa được audit độc lập. PROD-REPUTATION-001 OPEN: cảnh báo MetaMask cho domain này chưa được xác minh xử lý; kết nối ví luôn là tùy chọn và không cần để xem bất kỳ trang nào.</p>
      <p>Khi RPC không phản hồi, trang đọc dữ liệu báo lỗi hoặc ghi rõ snapshot lịch sử; không thay số liệu on-chain bằng dữ liệu Demo.</p>
      <Link className="tl-action tl-action--inline tl-link tl-link--inline" to="/docs">Đọc kiến trúc, bảo mật và giới hạn</Link>
    </aside>
  </section>;
}
