import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { caseStudies, getCase } from "./cases";
import {
  CashFlowDiagram,
  FinancialTable,
  Classification,
  KnowledgeLibrary,
  MetricCard,
  RevenueChart,
  SourceLinks,
  SourceViewer,
  formatMetric,
} from "./ResearchUI";
import { MOCK_PROJECTS } from "../../mocks/projects";
import { isOwnerReview } from "../../app/presentation";
import "./intelligence.css";
/** The public site has no demo project page, only its economic model. */
const economicsPath = (id: string) =>
  isOwnerReview() ? `/research/mo-hinh/${id}` : `/projects/${id}?tab=economics`;
export function ResearchPage() {
  const [query, setQuery] = useState("");
  const [industry, setIndustry] = useState("all");
  const normalize = (s: string) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .toLocaleLowerCase("vi");
  const results = caseStudies.filter(
    (c) =>
      (industry === "all" || industry === c.organization.industry) &&
      normalize(
        `${c.organization.name} ${c.summary} ${c.organization.industry}`,
      ).includes(normalize(query.trim())),
  );
  return (
    <div className="tl-page-surface bi-page">
      <header className="bi-hero">
        <span className="bi-eyebrow">
          THƯ VIỆN NGHIÊN CỨU · KHÔNG CẦN KẾT NỐI VÍ
        </span>
        <h1>Nghiên cứu kinh doanh</h1>
        <p>
          Hiểu doanh nghiệp giải quyết vấn đề gì, kiếm tiền từ đâu và vì sao gọi
          vốn thành công vẫn có thể thất bại.
        </p>
        <div className="bi-legend">
          <Classification kind="REAL_REPORTED" />
          <Classification kind="REAL_CALCULATED" />
          <Classification kind="QUALITATIVE_ANALYSIS" />
        </div>
      </header>
      <aside className="bi-notice">
        <strong>
          Doanh nghiệp thật và dự án demo là hai phạm vi khác nhau.
        </strong>
        <p>
          Số tiền mock/mUSDC dùng thực hành không phải tiền kinh doanh thật. Các
          doanh nghiệp được nghiên cứu không được giới thiệu là đang sử dụng
          TrustLaunch.
        </p>
      </aside>
      <section className="bi-panel">
        <div className="bi-controls">
          <label>
            Tìm doanh nghiệp hoặc mô hình
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tên, lĩnh vực hoặc chủ đề..."
            />
          </label>
          <label>
            Lọc lĩnh vực
            <select
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
            >
              <option value="all">Tất cả lĩnh vực</option>
              {caseStudies.map((c) => (
                <option key={c.organization.id}>
                  {c.organization.industry}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p role="status">
          {results.length} tình huống nghiên cứu · Dữ liệu được xác minh một
          phần
        </p>
      </section>
      <div className="bi-grid">
        {results.map((c) => {
          const headline =
            c.metrics.find(
              (m) => m.metricCode === "REVENUE" && m.value !== null,
            ) ?? c.metrics.find((m) => m.value !== null);
          return (
            <article
              key={c.organization.id}
              className="bi-panel bi-company-card"
            >
              <span className="bi-eyebrow">
                {c.organization.industry} · {c.organization.country}
              </span>
              <h2>
                <Link to={`/research/${c.organization.id}`}>
                  {c.organization.name}
                </Link>
              </h2>
              <p>{c.summary}</p>
              {headline && (
                <div className="bi-card-kpi">
                  <strong>{formatMetric(headline)}</strong>
                  <span>{headline.label}</span>
                  {headline.sourceId && (
                    <Link
                      to={`/research/${c.organization.id}#source-${headline.sourceId}`}
                    >
                      Xem nguồn KPI →
                    </Link>
                  )}
                </div>
              )}
              <small>Kỳ đã xác minh trong thư viện: {c.verifiedPeriod}</small>
              <p>{c.coverage}</p>
              <Link to={`/research/${c.organization.id}`}>
                Đọc mô hình và kiểm tra nguồn →
              </Link>
            </article>
          );
        })}
      </div>
      {results.length === 0 && (
        <p className="bi-panel">
          Không có kết quả phù hợp. Hãy đổi từ khóa hoặc lĩnh vực.
        </p>
      )}
      <KnowledgeLibrary />
      <section className="bi-panel">
        <h2>Thực hành với 6 dự án minh họa</h2>
        <p>
          Phân tích giả thuyết kinh doanh của từng demo, không gán số liệu doanh
          nghiệp thật.
        </p>
        <div className="bi-link-grid">
          {MOCK_PROJECTS.map((p) => (
            <Link key={p.id} to={economicsPath(p.id)}>
              {p.title} →
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
export function ResearchDetailPage() {
  const { caseId } = useParams();
  const c = getCase(caseId ?? "");
  if (!c)
    return (
      <div className="tl-page-surface bi-page">
        <h1>Không tìm thấy nghiên cứu</h1>
        <Link to="/research">Quay lại thư viện</Link>
      </div>
    );
  return (
    <div className="tl-page-surface bi-page">
      <Link to="/research">← Nghiên cứu kinh doanh</Link>
      <header className="bi-hero">
        <span className="bi-eyebrow">
          DOANH NGHIỆP THẬT · {c.organization.industry}
        </span>
        <h1>{c.organization.name}</h1>
        <p>{c.summary}</p>
        <small>Kỳ đã xác minh trong thư viện: {c.verifiedPeriod}</small>
      </header>
      <aside className="bi-notice">
        <strong>Dữ liệu được xác minh một phần</strong>
        <p>
          {c.coverage} Số liệu lịch sử không được trình bày như kết quả hiện
          tại.
        </p>
      </aside>
      <nav className="bi-section-nav" aria-label="Mục nghiên cứu">
        {c.sections.map((s) => (
          <a key={s.id} href={`#${s.id}`}>
            {s.title}
          </a>
        ))}
        <a href="#financial-metrics">Bảng số liệu</a>
        <a href="#sources">Nguồn và phương pháp tính</a>
      </nav>
      {c.sections.map((s) => (
        <section id={s.id} key={s.id} className="bi-panel">
          <Classification kind={s.classification} />
          <h2>{s.title}</h2>
          {s.paragraphs.map((p) => (
            <p key={p}>{p}</p>
          ))}
          <SourceLinks ids={s.sourceIds} />
        </section>
      ))}
      <section className="bi-panel" id="financial-metrics">
        <h2>Số liệu và cách tính</h2>
        <p>
          KPI có nguồn được tách khỏi phân tích giáo dục. Số chưa biết không
          được thay bằng 0.
        </p>
        <div className="bi-grid">
          {c.metrics.map((m) => (
            <MetricCard key={m.id} metric={m} all={c.metrics} />
          ))}
        </div>
      </section>
      <FinancialTable metrics={c.metrics} />
      <RevenueChart metrics={c.metrics} />
      <CashFlowDiagram steps={c.cashFlow} />
      {c.funding.length > 0 && (
        <section className="bi-panel">
          <h2>Mốc công bố vốn</h2>
          <ol className="bi-timeline">
            {c.funding.map((f) => (
              <li key={f.date}>
                <time>{f.date}</time>
                <h3>{f.title}</h3>
                <span className="bi-badge">
                  {f.stage === "COMMITMENT"
                    ? "Cam kết"
                    : f.stage === "CLOSED"
                      ? "Đã đóng vòng vốn"
                      : "Thông báo"}
                </span>
                <p>{f.description}</p>
                <p>Tiền thực nhận: {f.cashReceived ?? "Chưa xác minh"}</p>
                <SourceLinks ids={[f.sourceId]} />
              </li>
            ))}
          </ol>
        </section>
      )}
      <KnowledgeLibrary
        ids={
          c.organization.id === "openai"
            ? ["equity", "valuation", "cash-flow", "token"]
            : c.organization.id === "golden-gate"
              ? [
                  "revenue",
                  "gross-profit",
                  "net-profit",
                  "unit-economics",
                  "working-capital",
                  "dividend",
                ]
              : [
                  "cash-flow",
                  "capex",
                  "debt",
                  "roi",
                  "irr",
                  "interest",
                  "liquidity",
                  "milestone",
                ]
        }
      />
      <section className="bi-panel">
        <h2>Liên hệ khái niệm với demo</h2>
        <p>
          Chỉ liên hệ bài học; không dùng KPI của {c.organization.name} làm kết
          quả demo.
        </p>
        {c.demoIds.map((id) => (
          <p key={id}>
            <Link to={economicsPath(id)}>
              {MOCK_PROJECTS.find((p) => p.id === id)?.title} →
            </Link>
          </p>
        ))}
      </section>
      <SourceViewer ids={c.sourceIds} />
    </div>
  );
}
