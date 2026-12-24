import React from "react";
import { Link } from "react-router-dom";
import { getSource, sources } from "./sources";
import { knowledge } from "./knowledge";
import { Decimal } from "./decimal";
import { Term } from "../../components/ui/Term";
import {
  classificationLabels,
  scopeLabels,
  UNKNOWN,
  validateMetric,
  type FinancialMetric,
} from "./model";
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
            Nguồn: {s.publisher} · {s.reportingPeriod}
          </a>
        ) : null;
      })}
    </div>
  );
}
export function SourceViewer({ ids }: { ids: string[] }) {
  return (
    <section className="bi-panel" id="sources">
      <h2>Nguồn và phạm vi xác minh</h2>
      <p>
        “Đã đối chiếu” nghĩa là đã đọc nguồn được ghi dưới đây; không phải kiểm
        toán độc lập của TrustLaunch. Ngày kiểm tra: 08/10/2026.
      </p>
      {ids.map((id) => {
        const s = getSource(id);
        if (!s) return null;
        return (
          <details className="bi-disclosure" key={id} id={`source-${id}`}>
            <summary>
              {s.publisher} · {s.title}
              <span className="bi-badge">
                {s.verificationStatus === "VERIFIED"
                  ? "Đã đối chiếu nguồn"
                  : s.verificationStatus === "UNAVAILABLE"
                    ? "Nguồn không truy cập được"
                    : "Xác minh một phần"}
              </span>
            </summary>
            <dl>
              <dt>Ngày công bố</dt>
              <dd>{s.publicationDate ?? "Chưa xác minh ngày công bố"}</dd>
              <dt>Kỳ / phiên bản</dt>
              <dd>{s.reportingPeriod}</dd>
              <dt>Vị trí</dt>
              <dd>{s.section}</dd>
              <dt>Kiểm toán</dt>
              <dd>
                {s.audited
                  ? "Có phần BCTC đã kiểm toán; xem ý kiến trong PDF"
                  : "Không phải BCTC đã kiểm toán"}
              </dd>
              <dt>Kiểm tra nguồn</dt>
              <dd>{s.verifiedAt}</dd>
              {s.documentSha256 && (
                <>
                  <dt><Term explain="Dấu vân tay số (hash) của file PDF: file bị sửa thì giá trị này đổi khác.">SHA-256</Term> của PDF đã đọc</dt>
                  <dd className="bi-hash">{s.documentSha256}</dd>
                </>
              )}
            </dl>
            {s.note && <p>{s.note}</p>}
            <a href={s.url} target="_blank" rel="noreferrer">
              Mở tài liệu gốc ↗
            </a>
          </details>
        );
      })}
    </section>
  );
}
/** Display big amounts without floating point conversion. */
export function formatMetric(metric: FinancialMetric): string {
  if (metric.value === null) return UNKNOWN;
  if (metric.unit === "percent") return `${metric.value.replace(".", ",")}%`;
  const billions = Decimal.parse(metric.value).divide(
    Decimal.parse("1000000000"),
    3,
  );
  const [whole, frac] = billions.split(".");
  const fractional = frac.replace(/0+$/, "");
  return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".")}${fractional ? "," + fractional : ""} tỷ ${metric.currency}`;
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
        {unavailable ? UNKNOWN : formatMetric(metric)}
      </p>
      <small>
        {unavailable
          ? "Chưa xác minh kỳ tài chính và phạm vi cho chỉ tiêu này"
          : `${metric.periodStart} → ${metric.periodEnd} · ${scopeLabels[metric.reportingScope]}`}
      </small>
      <details className="bi-disclosure">
        <summary>
          {metric.formula ? "Cách tính chỉ số này" : "Xem nguồn và ý nghĩa"}
        </summary>
        <p>{metric.interpretation}</p>
        {errors.length > 0 && (
          <p>Chỉ số chưa đủ điều kiện hiển thị: {errors.join("; ")}</p>
        )}
        {!unavailable && (
          <>
            <p>
              Giá trị đầy đủ: {metric.value}{" "}
              {metric.unit === "percent" ? "%" : metric.currency}
            </p>
            <p>Ngày công bố: {metric.publicationDate ?? "Chưa xác minh"}</p>
            <p>{metric.sourcePage}</p>
            <SourceLinks ids={metric.sourceId ? [metric.sourceId] : []} />
          </>
        )}
        {metric.formula && (
          <>
            <p>
              <strong>Công thức:</strong> {metric.formula}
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
                  <li key={id}>Đầu vào chưa có dữ liệu</li>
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
      <h2>Từ điển kinh tế dễ hiểu</h2>
      <p>Nhấn vào thuật ngữ để xem cơ chế và ví dụ định tính.</p>
      <div className="bi-knowledge">
        {knowledge
          .filter((t) => !ids || ids.includes(t.id))
          .map((t) => (
            <details key={t.id} id={`term-${t.id}`} className="bi-disclosure">
              <summary>{t.label}</summary>
              <p>{t.explanation}</p>
              <p>
                <strong>Ví dụ:</strong> {t.example}
              </p>
              {t.caseIds.map((id) => (
                <Link key={id} to={`/research/${id}`}>
                  Đọc tình huống{" "}
                  {id === "golden-gate"
                    ? "Golden Gate"
                    : id === "openai"
                      ? "OpenAI"
                      : "Vinhomes"}{" "}
                  →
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
        <h2>Các hướng đi của tiền</h2>
        <p>
          Sơ đồ cơ chế định tính; không biểu diễn số tiền hoặc dòng tiền đã xảy
          ra.
        </p>
      </figcaption>
      <ol className="bi-flow">
        {steps.map((s, i) => (
          <li key={s}>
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
        <h2>Doanh thu thuần theo kỳ đã xác minh</h2>
        <p>
          Phạm vi hợp nhất, cùng tiền tệ. Giá trị đầy đủ và nguồn có trong bảng
          KPI.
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
      <h2>Bảng tài chính có nguồn</h2>
      <div className="bi-table-wrap" tabIndex={0} role="group" aria-label="Bảng số liệu, cuộn ngang được">
        <table>
          <caption>
            Giá trị đầy đủ, đơn vị đã chuẩn hóa; số liệu lịch sử của doanh
            nghiệp thật
          </caption>
          <thead>
            <tr>
              <th>Chỉ tiêu</th>
              <th>Kỳ</th>
              <th>Giá trị</th>
              <th>Đơn vị / phạm vi</th>
              <th>Nguồn</th>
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
