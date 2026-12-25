import {Link} from 'react-router-dom';
import './publication.css';
import {ArrowRight, Lock} from 'lucide-react';
import {discoveryFeatures, featureGroups, restrictedCapabilities, type FeatureGroup, type FeatureKind} from './featureCatalog';

const legend: readonly {kind: FeatureKind; text: string}[] = [
  {kind: 'DEMO / SIMULATION', text: 'Mô phỏng trong trình duyệt. MockUSDC Demo không phải token thật; số dư Demo không phải số dư on-chain.'},
  {kind: 'SEPOLIA READ-ONLY', text: 'Đọc dữ liệu thật từ Sepolia testnet hoặc snapshot lịch sử có ghi rõ block/ngày.'},
  {kind: 'LIVE ON-CHAIN', text: 'Không có trên website này. Giao dịch thật chỉ chạy trong bản Full DApp local khi Owner tự ký.'},
  {kind: 'RESTRICTED', text: 'Có trong hệ thống nhưng bị khóa trên website công khai (xem danh sách bên dưới).'},
];

export function KindBadge({kind}: {kind: FeatureKind}) {
  return <span className={`feature-kind feature-kind--${kind === 'DEMO / SIMULATION' ? 'demo' : kind === 'SEPOLIA READ-ONLY' ? 'readonly' : kind === 'RESTRICTED' ? 'restricted' : 'live'}`}>{kind}</span>;
}

function FeatureCards({group, heading: Heading = 'h3'}: {group: FeatureGroup; heading?: 'h2' | 'h3'}) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{discoveryFeatures.filter(f => f.group === group).map(({id, title, kind, description, href, icon: Icon}) => <article key={id} className="feature-card flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2"><span className="feature-card-icon" aria-hidden="true"><Icon size={20}/></span>{kind ? <KindBadge kind={kind}/> : <span className="feature-kind feature-kind--info">TÌM HIỂU</span>}</div>
      <Heading className="text-lg font-semibold">{title}</Heading>
      <p className="flex-1 text-sm text-slate-600 dark:text-slate-300">{description}</p>
      <Link className="tl-action tl-action--secondary tl-link tl-link--action" to={href}>Mở {title}</Link>
    </article>)}</div>;
}

/** Everything a visitor can try without a wallet: the three beginner flows first, then the smaller demos. */
export function TryPage() {
  return <section className="tl-page-surface feature-hub mx-auto max-w-6xl space-y-6 px-4 py-10">
    <header className="space-y-2"><h1 className="text-3xl font-bold">Dùng thử</h1><p className="max-w-3xl">Mọi thứ ở đây chạy mô phỏng trong trình duyệt. Không cần ví, không có giao dịch hay token thật.</p></header>
    <FeatureCards group="try" heading="h2"/>
  </section>;
}

/** Legend, every published feature by group, and what this website deliberately leaves out. */
export function FeatureCatalogue() {
  return <>
    <section aria-label="Phân loại chức năng" className="feature-legend grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {legend.map(x => <div key={x.kind} className="rounded-xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-700 dark:bg-slate-900"><KindBadge kind={x.kind}/><p className="mt-2 text-slate-600 dark:text-slate-300">{x.text}</p></div>)}
    </section>
    {featureGroups.map(({group, title, summary}) => <section key={group} aria-label={title} className="space-y-3">
      <div><h2 className="text-xl font-semibold">{title}</h2><p className="text-sm text-slate-600 dark:text-slate-300">{summary}</p></div>
      <FeatureCards group={group}/>
    </section>)}
    <aside aria-label="Giới hạn công bố" className="space-y-3 rounded-xl border border-[color:var(--tl-border)] p-4 text-sm"><h2 className="flex items-center gap-2 font-semibold"><Lock size={16} className="shrink-0" aria-hidden="true"/>RESTRICTED: những phần không mở trên website</h2>
      <ul className="grid gap-2 sm:grid-cols-2">{restrictedCapabilities.map(x => <li key={x.title}><KindBadge kind="RESTRICTED"/> <strong>{x.title}.</strong> {x.detail}</li>)}</ul>
      <p>Theo hồ sơ nghiệm thu: Phase 3 phạm vi gốc PARTIAL (G1/G7 BLOCKED), Phase 4 PARTIAL; các LIVE scenario Phase 4 còn deferred không được chuyển thành PASS. Smart contract chưa được audit độc lập. PROD-REPUTATION-001 OPEN: cảnh báo MetaMask cho domain này chưa được xác minh xử lý; kết nối ví luôn là tùy chọn và không cần để xem bất kỳ trang nào.</p>
      <p>Khi RPC không phản hồi, trang đọc dữ liệu báo lỗi hoặc ghi rõ snapshot lịch sử; không thay số liệu on-chain bằng dữ liệu Demo.</p>
      <Link className="tl-action tl-action--inline tl-link tl-link--inline" to="/docs">Đọc kiến trúc, bảo mật và giới hạn</Link>
    </aside>
  </>;
}

export function FeatureHub() {
  return <section className="tl-page-surface feature-hub mx-auto max-w-6xl space-y-8 px-4 py-10">
    <header className="space-y-3"><p className="section-eyebrow">TRUSTLAUNCH · GỌI VỐN THEO CỘT MỐC</p>
      <h1 className="text-3xl font-bold">Khám phá và thử các tính năng</h1>
      <p className="max-w-3xl">TrustLaunch giữ vốn trong két (smart contract escrow) và chỉ mở từng phần khi bằng chứng được người thẩm định đồng ý. Nếu dự án thất bại, người góp vốn được nhận lại phần chưa giải ngân.</p>
      <div className="feature-hub-actions flex flex-wrap items-center gap-3">
        <Link className="tl-action tl-action--primary tl-solid inline-flex items-center gap-2" to="/">Đi thử một vòng, không cần ví <ArrowRight size={16} aria-hidden="true"/></Link>
        <Link className="tl-action tl-action--secondary tl-link tl-link--action" to="/about">Giới thiệu TrustLaunch</Link>
        <Link className="tl-action tl-action--secondary tl-link tl-link--action" to="/sepolia/projects">Xem dữ liệu Sepolia</Link>
      </div>
    </header>
    <FeatureCatalogue/>
  </section>;
}
