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
import {messages} from '../../i18n';

const t = () => messages('research').researchPages;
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
      (industry === "all" || industry === c.organization.industryId) &&
      normalize(
        `${c.organization.name} ${c.summary} ${c.organization.industry}`,
      ).includes(normalize(query.trim())),
  );
  return (
    <div className="tl-page-surface bi-page">
      <header className="bi-hero">
        <span className="bi-eyebrow">
          {t().eyebrow}
        </span>
        <h1>{t().title}</h1>
        <p>
          {t().intro}
        </p>
        <div className="bi-legend">
          <Classification kind="REAL_REPORTED" />
          <Classification kind="REAL_CALCULATED" />
          <Classification kind="QUALITATIVE_ANALYSIS" />
        </div>
      </header>
      <aside className="bi-notice">
        <strong>
          {t().scopeTitle}
        </strong>
        <p>
          {t().scopeText}
        </p>
      </aside>
      <section className="bi-panel">
        <div className="bi-controls">
          <label>
            {t().searchLabel}
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t().searchPlaceholder}
            />
          </label>
          <label>
            {t().industryLabel}
            <select
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
            >
              <option value="all">{t().allIndustries}</option>
              {caseStudies.map((c) => (
                <option key={c.organization.id} value={c.organization.industryId}>
                  {c.organization.industry}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p role="status">
          {t().resultCount(results.length)}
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
                      {t().kpiSource}
                    </Link>
                  )}
                </div>
              )}
              <small>{t().verifiedPeriod(c.verifiedPeriod)}</small>
              <p>{c.coverage}</p>
              <Link to={`/research/${c.organization.id}`}>
                {t().readCase}
              </Link>
            </article>
          );
        })}
      </div>
      {results.length === 0 && (
        <p className="bi-panel">
          {t().noResults}
        </p>
      )}
      <KnowledgeLibrary />
      <section className="bi-panel">
        <h2>{t().practiceTitle}</h2>
        <p>
          {t().practiceText}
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
        <h1>{t().notFound}</h1>
        <Link to="/research">{t().backToLibrary}</Link>
      </div>
    );
  const metrics = c.metrics;
  return (
    <div className="tl-page-surface bi-page">
      <Link to="/research">{t().backToResearch}</Link>
      <header className="bi-hero">
        <span className="bi-eyebrow">
          {t().realCompany(c.organization.industry)}
        </span>
        <h1>{c.organization.name}</h1>
        <p>{c.summary}</p>
        <small>{t().verifiedPeriod(c.verifiedPeriod)}</small>
      </header>
      <aside className="bi-notice">
        <strong>{t().partlyVerified}</strong>
        <p>
          {t().historicalNote(c.coverage)}
        </p>
      </aside>
      <nav className="bi-section-nav" aria-label={t().navLabel}>
        {c.sections.map((s) => (
          <a key={s.id} href={`#${s.id}`}>
            {s.title}
          </a>
        ))}
        <a href="#financial-metrics">{t().navMetrics}</a>
        <a href="#sources">{t().navSources}</a>
      </nav>
      {c.sections.map((s) => (
        <section id={s.id} key={s.id} className="bi-panel">
          <Classification kind={s.classification} />
          <h2>{s.title}</h2>
          {s.paragraphs.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          <SourceLinks ids={s.sourceIds} />
        </section>
      ))}
      <section className="bi-panel" id="financial-metrics">
        <h2>{t().metricsTitle}</h2>
        <p>
          {t().metricsText}
        </p>
        <div className="bi-grid">
          {metrics.map((m) => (
            <MetricCard key={m.id} metric={m} all={metrics} />
          ))}
        </div>
      </section>
      <FinancialTable metrics={metrics} />
      <RevenueChart metrics={metrics} />
      <CashFlowDiagram steps={c.cashFlow} />
      {c.funding.length > 0 && (
        <section className="bi-panel">
          <h2>{t().fundingTitle}</h2>
          <ol className="bi-timeline">
            {c.funding.map((f) => (
              <li key={f.date}>
                <time>{f.date}</time>
                <h3>{f.title}</h3>
                <span className="bi-badge">
                  {f.stage === "COMMITMENT"
                    ? t().stageCommitment
                    : f.stage === "CLOSED"
                      ? t().stageClosed
                      : t().stageAnnouncement}
                </span>
                <p>{f.description}</p>
                <p>{t().cashReceived(f.cashReceived ?? t().cashNotVerified)}</p>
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
        <h2>{t().demoLinkTitle}</h2>
        <p>
          {t().demoLinkText(c.organization.name)}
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
