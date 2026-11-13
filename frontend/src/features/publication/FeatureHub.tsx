import {publishedFeatures} from './featureCatalog';

export function FeatureHub() {
  return <section className="tl-page-surface mx-auto max-w-6xl space-y-6 px-4 py-10">
    <header className="space-y-3"><p className="section-eyebrow">TRUSTLAUNCH · TRẢI NGHIỆM CHỨC NĂNG</p>
      <h1 className="text-3xl font-bold">Khám phá và thử các tính năng</h1>
      <p>Chọn Demo để thực hành, hoặc đọc dữ liệu Sepolia để đối chiếu on-chain. Mỗi nhóm ghi rõ nguồn dữ liệu và giới hạn thao tác.</p>
      <p className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm dark:border-sky-800 dark:bg-sky-950">Demo chỉ lưu trong trình duyệt. Khu vực TESTNET trên website này chỉ đọc: kết nối ví không cấp quyền ký, gửi giao dịch hoặc mint CredentialNFT.</p>
    </header>
    {[...new Set(publishedFeatures.map(f => f.group))].map(group => <section key={group} aria-label={group} className="space-y-3">
      <h2 className="text-xl font-semibold">{group}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{publishedFeatures.filter(f => f.group === group).map(f => <article key={f.id} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
        <p className="text-xs font-semibold text-sky-700 dark:text-sky-300">{f.kind}</p><h3 className="text-lg font-semibold">{f.title}</h3>
        <p className="flex-1 text-sm text-slate-600 dark:text-slate-300">{f.description}</p>
        <a className="tl-action tl-action--secondary tl-link tl-link--action" href={f.href}>Mở {f.title}</a>
      </article>)}</div>
    </section>)}
    <aside aria-label="Giới hạn công bố" className="space-y-2 rounded-xl border p-4 text-sm"><h2 className="font-semibold">Những phần vẫn có giới hạn</h2>
      <p>Mint NFT, gửi giao dịch thật, công cụ deploy/admin và các API local không được mở trong trải nghiệm này. Vesting/governance tương tác ở chế độ Demo; các LIVE scenario Phase 4 còn deferred không được chuyển thành PASS.</p>
      <p>Khi RPC không phản hồi, trang đọc dữ liệu báo lỗi hoặc ghi rõ snapshot lịch sử; không thay số liệu on-chain bằng dữ liệu Demo.</p>
      <a className="tl-link tl-link--navigation" href="/">Về trang chủ công khai</a>
    </aside>
  </section>;
}
