import React from "react";
import { Link } from "react-router-dom";
import { getSource, sources } from "./sources";
import { knowledge } from "./knowledge";
import { Decimal } from "./decimal";
import { Term } from "../../components/ui/Term";
import {
  classificationLabels,
  scopeLabels,
  unknownText,
  validateMetric,
  type FinancialMetric,
} from "./model";
import {getLocale, messages} from '../../i18n';

const text = () => messages('research').researchUI;
export function Classification({
  kind,
}: {
  kind: keyof typeof classificationLabels;
}) {
  return (
    <span className={`bi-badge bi-${kind.toLowerCase()}`}>
      {classificationLabels[kind]}
    </span>
  );
}
export function SourceLinks({ ids }: { ids: string[] }) {
  return (
    <div className="bi-source-links">
      {ids.map((id) => {
        const s = getSource(id);
        return s ? (
          <a key={id} href={`#source-${id}`}>
            {text().sourceLink(s.publisher, s.reportingPeriod)}
          </a>
        ) : null;
      })}
    </div>
  );
}
export function SourceViewer({ ids }: { ids: string[] }) {
  return (
    <section className="bi-panel" id="sources">
      <h2>{text().sourcesTitle}</h2>
      <p>
        {text().sourcesText}
      </p>
      {ids.map((id) => {
        const s = getSource(id);
        if (!s) return null;
        return (
          <details className="bi-disclosure" key={id} id={`source-${id}`}>
            <summary>
              {s.publisher} ·{" "}
              <span lang={s.titleGloss === undefined ? undefined : "vi"}>{s.title}</span>
              {s.titleGloss && s.titleGloss !== s.title && ` (${s.titleGloss})`}
              <span className="bi-badge">
                {s.verificationStatus === "VERIFIED"
                  ? text().sourceChecked
                  : s.verificationStatus === "UNAVAILABLE"
                    ? text().sourceUnavailable
                    : text().sourcePartial}
              </span>
            </summary>
            <dl>
              <dt>{text().publicationDate}</dt>
              <dd>{s.publicationDate ?? text().publicationDateUnknown}</dd>
              <dt>{text().period}</dt>
              <dd>{s.reportingPeriod}</dd>
              <dt>{text().location}</dt>
              <dd>{s.section}</dd>
              <dt>{text().audit}</dt>
              <dd>
                {s.audited
                  ? text().audited
                  : text().notAudited}
              </dd>
              <dt>{text().sourceCheck}</dt>
              <dd>{s.verifiedAt}</dd>
              {s.documentSha256 && (
                <>
                  <dt>{text().sha(x => <Term explain={text().shaExplain}>{x}</Term>)}</dt>
                  <dd className="bi-hash">{s.documentSha256}</dd>
                </>
              )}
            </dl>
            {s.note && <p>{s.note}</p>}
            <a href={s.url} target="_blank" rel="noreferrer">
              {text().openDocument}
            </a>
          </details>
        );
      })}
    </section>
  );
}
/** Display big amounts without floating point conversion. */
export function formatMetric(metric: FinancialMetric): string {
  if (metric.value === null) return unknownText();
  const [group, point] = getLocale() === "vi" ? [".", ","] : [",", "."];
  if (metric.unit === "percent") return `${metric.value.replace(".", point)}%`;
  const billions = Decimal.parse(metric.value).divide(
    Decimal.parse("1000000000"),
    3,
  );
  const [whole, frac] = billions.split(".");
  const fractional = frac.replace(/0+$/, "");
  return text().billions(
    `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, group)}${fractional ? point + fractional : ""}`,
    metric.currency,
  );
}
export function MetricCard({
  metric,
  all,
}: {
  metric: FinancialMetric;
  all: FinancialMetric[];
}) {
  const errors = validateMetric(metric, sources, all);
  const unavailable = metric.value === null || errors.length > 0;
  return (
    <article className="bi-metric">
      <Classification
        kind={unavailable ? "UNVERIFIED" : metric.dataClassification}
      />
      <h3>{metric.label}</h3>
      <p className="bi-metric-value">
        {unavailable ? unknownText() : formatMetric(metric)}
      </p>
      <small>
        {unavailable
          ? text().metricNotVerified
          : `${metric.periodStart} → ${metric.periodEnd} · ${scopeLabels[metric.reportingScope]}`}
      </small>
      <details className="bi-disclosure">
        <summary>
          {metric.formula ? text().howCalculated : text().sourceAndMeaning}
        </summary>
        <p>{metric.interpretation}</p>
        {errors.length > 0 && (
          <p>{text().cannotShow(errors.join("; "))}</p>
        )}
        {!unavailable && (
          <>
            <p>
              {text().fullValue(metric.value, metric.unit === "percent" ? "%" : metric.currency)}
            </p>
            <p>{text().publishedOn(metric.publicationDate ?? text().notVerified)}</p>
            <p>{metric.sourcePage}</p>
            <SourceLinks ids={metric.sourceId ? [metric.sourceId] : []} />
          </>
        )}
        {metric.formula && (
          <>
            <p>
              <strong>{text().formula}</strong> {metric.formula}
            </p>
            <ul>
              {metric.inputIds?.map((id) => {
                const m = all.find((x) => x.id === id);
                return m ? (
                  <li key={id}>
                    {m.label}: {m.value} {m.currency} · {m.periodStart} →{" "}
                    {m.periodEnd} · {scopeLabels[m.reportingScope]}
                    <SourceLinks ids={m.sourceId ? [m.sourceId] : []} />
                    <small>{m.sourcePage}</small>
                  </li>
                ) : (
                  <li key={id}>{text().inputMissing}</li>
                );
              })}
            </ul>
          </>
        )}
      </details>
    </article>
  );
}
export function KnowledgeLibrary({ ids }: { ids?: string[] }) {
  return (
    <section className="bi-panel" id="knowledge">
      <h2>{text().glossaryTitle}</h2>
      <p>{text().glossaryText}</p>
      <div className="bi-knowledge">
        {knowledge
          .filter((t) => !ids || ids.includes(t.id))
          .map((t) => (
            <details key={t.id} id={`term-${t.id}`} className="bi-disclosure">
              <summary>{t.label}</summary>
              <p>{t.explanation}</p>
              <p>
                <strong>{text().example}</strong> {t.example}
              </p>
              {t.caseIds.map((id) => (
                <Link key={id} to={`/research/${id}`}>
                  {text().readCase(id === "golden-gate"
                    ? "Golden Gate"
                    : id === "openai"
                      ? "OpenAI"
                      : "Vinhomes")}
                </Link>
              ))}
            </details>
          ))}
      </div>
    </section>
  );
}
export function CashFlowDiagram({ steps }: { steps: string[] }) {
  return (
    <figure className="bi-panel">
      <figcaption>
        <h2>{text().flowTitle}</h2>
        <p>
          {text().flowText}
        </p>
      </figcaption>
      <ol className="bi-flow">
        {steps.map((s, i) => (
          <li key={i}>
            <span>{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>
    </figure>
  );
}
export function RevenueChart({ metrics }: { metrics: FinancialMetric[] }) {
  const revenue = metrics
    .filter(
      (m) =>
        m.metricCode === "REVENUE" &&
        m.value !== null &&
        validateMetric(m, sources, metrics).length === 0,
    )
    .sort((a, b) => a.periodEnd.localeCompare(b.periodEnd));
  if (revenue.length < 2) return null;
  const max = Math.max(...revenue.map((m) => Number(m.value)));
  return (
    <figure className="bi-panel">
      <figcaption>
        <h2>{text().revenueTitle}</h2>
        <p>
          {text().revenueText}
        </p>
      </figcaption>
      {revenue.map((m) => (
        <div className="bi-chart-row" key={m.id}>
          <span>{m.periodEnd.slice(0, 4)}</span>
          <div>
            <div
              className="bi-chart-bar"
              style={{ width: `${(Number(m.value) / max) * 100}%` }}
            />
          </div>
          <strong>{formatMetric(m)}</strong>
        </div>
      ))}
    </figure>
  );
}

export function FinancialTable({ metrics }: { metrics: FinancialMetric[] }) {
  const rows = metrics.filter(
    (m) =>
      m.dataClassification === "REAL_REPORTED" &&
      m.value !== null &&
      validateMetric(m, sources, metrics).length === 0,
  );
  if (!rows.length) return null;
  return (
    <section className="bi-panel">
      <h2>{text().tableTitle}</h2>
      <div className="bi-table-wrap" tabIndex={0} role="group" aria-label={text().tableLabel}>
        <table>
          <caption>
            {text().tableCaption}
          </caption>
          <thead>
            <tr>
              <th>{text().metric}</th>
              <th>{text().periodColumn}</th>
              <th>{text().valueColumn}</th>
              <th>{text().unitColumn}</th>
              <th>{text().sourceColumn}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => (
              <tr key={m.id}>
                <th scope="row">{m.label}</th>
                <td>
                  {m.periodStart} → {m.periodEnd}
                </td>
                <td>{m.value}</td>
                <td>
                  {m.currency} · {scopeLabels[m.reportingScope]}
                </td>
                <td>
                  <SourceLinks ids={m.sourceId ? [m.sourceId] : []} />
                  <small>{m.sourcePage}</small>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
