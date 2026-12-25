import { Link } from "react-router-dom";
import type { Project } from "../../types";
import { getProfile, investorEducation } from "./profiles";
import { getCase } from "./cases";
import { unknownText } from "./model";
import {
  Classification,
  KnowledgeLibrary,
  SourceLinks,
  SourceViewer,
} from "./ResearchUI";
import "./intelligence.css";
import {messages} from '../../i18n';
import {numberLocale} from '../../utils/format';

const t = () => messages('research').demoEconomics;
export function DemoEconomics({ project }: { project: Project }) {
  const p = getProfile(project.id);
  if (!p)
    return (
      <section className="bi-panel">
        <h2>{t().title}</h2>
        <p>
          {t().noProfile}
        </p>
      </section>
    );
  const card = (title: string, rows: [string, string][]) => (
    <section className="bi-panel">
      <h2>{title}</h2>
      <dl>
        {rows.map(([label, value], i) => (
          <div key={i}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
  return (
    <div className="bi-demo">
      <header className="bi-panel">
        <Classification kind="QUALITATIVE_ANALYSIS" />
        <h2>{t().titleFor(project.title)}</h2>
        <p>
          {t().proposal}
        </p>
        <aside className="bi-notice">
          <strong>{t().simulatedTitle}</strong>
          <p>
            {t().simulatedText}
          </p>
        </aside>
        <div className="bi-availability">
          <span>{t().revenueUnknown(unknownText())}</span>
          <span>{t().profitUnknown(unknownText())}</span>
          <span>{t().roiUnknown}</span>
        </div>
      </header>
      {card(t().problemCard, [
        [t().problem, p.problem],
        [t().marketBasis, p.marketValidation],
        [t().consequence, p.consequence],
        [t().value, p.value],
      ])}
      {card(t().marketCard, [
        [t().customers, p.customers],
        [t().willingness, p.willingnessToPay],
        [t().competitors, p.competitors],
        [t().advantage, p.advantage],
      ])}
      {card(t().blockchainCard, [
        [t().blockchainRole, p.blockchain],
        [t().web2, p.web2],
        [t().limits, p.limitations],
      ])}
      <section className="bi-panel">
        <h2>{t().revenueTitle}</h2>
        <p>
          {t().revenueNote}
        </p>
        {p.businessModel.revenueStreams.map((r, i) => (
          <div key={i}>
            <h3>{r.name}</h3>
            <p>{r.mechanism}</p>
          </div>
        ))}
      </section>
      {card(t().costsCard, [
        ...p.businessModel.costs.map(
          (c) => [c.name, c.mechanism] as [string, string],
        ),
        [t().acquisition, p.businessModel.acquisition],
        [t().retention, p.businessModel.retention],
        [t().workingCapital, p.businessModel.workingCapital],
        [t().capex, p.businessModel.capex],
        [t().sustainability, p.businessModel.sustainability],
      ])}
      <section className="bi-panel">
        <h2>{t().fundingTitle}</h2>
        <p>{p.fundingPurpose}</p>
        <p>
          {t().goal(project.fundingGoalUSDC.toLocaleString(numberLocale()), project.totalRaisedUSDC.toLocaleString(numberLocale()))}
        </p>
        <div className="bi-table-wrap" tabIndex={0} role="group" aria-label={t().tableLabel}>
          <table>
            <caption>
              {t().tableCaption}
            </caption>
            <thead>
              <tr>
                <th>{t().milestone}</th>
                <th>{t().allocation}</th>
                <th>{t().status}</th>
                <th>{t().meaning}</th>
              </tr>
            </thead>
            <tbody>
              {project.milestones.map((m, i) => (
                <tr key={m.id}>
                  <th scope="row">{m.title}</th>
                  <td>
                    {m.amountUSDC.toLocaleString(numberLocale())} Mock USDC (
                    {m.releasePercentage}%)
                  </td>
                  <td>
                    {(
                      {
                        NOT_STARTED: t().status_NOT_STARTED,
                        IN_PROGRESS: t().status_IN_PROGRESS,
                        SUBMITTED: t().status_SUBMITTED,
                        VOTING: t().status_VOTING,
                        APPROVED: t().status_APPROVED,
                        REJECTED: t().status_REJECTED,
                        RELEASED: t().status_RELEASED,
                        RESUBMISSION: t().status_RESUBMISSION,
                        TERMINATED: t().status_TERMINATED,
                      } as Record<string, string>
                    )[m.status] ?? t().status_other}
                  </td>
                  <td>
                    {p.milestoneMeanings[i] ??
                      t().checkCriteria}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          {t().splitNote}
        </p>
        <h3>{t().evidenceTitle}</h3>
        <p>{p.evidenceNeeded}</p>
        <h3>{t().failureTitle}</h3>
        <p>{p.failureCondition}</p>
      </section>
      <section className="bi-panel">
        <h2>{t().backerTitle}</h2>
        <p>
          {t().backerText}
        </p>
        {investorEducation.map((r, i) => (
          <details className="bi-disclosure" key={i}>
            <summary>{r.name}</summary>
            <p>{r.description}</p>
          </details>
        ))}
        <p>
          {t().founderText}
        </p>
      </section>
      <section className="bi-panel">
        <h2>{t().macroTitle}</h2>
        <p>
          {t().macroText}
        </p>
        {p.factors.map((f, i) => (
          <div key={i}>
            <h3>{f.name}</h3>
            <p>{f.mechanism}</p>
            <SourceLinks ids={f.sourceIds} />
          </div>
        ))}
      </section>
      <section className="bi-panel">
        <h2>{t().risksTitle}</h2>
        {p.risks.map((r, i) => (
          <details key={i} className="bi-disclosure">
            <summary>{r.name}</summary>
            <p>{r.mechanism}</p>
            <p>
              <strong>{t().toCheck}</strong> {r.mitigation}
            </p>
          </details>
        ))}
      </section>
      <section className="bi-panel">
        <h2>{t().questionsTitle}</h2>
        <p>{t().questionsText}</p>
        {p.questions.map((q, i) => (
          <details className="bi-disclosure" key={i}>
            <summary>{q.question}</summary>
            <p>{q.answer}</p>
          </details>
        ))}
      </section>
      <section className="bi-panel">
        <h2>{t().realTitle}</h2>
        {p.links.map((l) => (
          <div key={l.caseId}>
            <Link to={`/research/${l.caseId}`}>
              {getCase(l.caseId)?.organization.name} →
            </Link>
            <p>{l.reason}</p>
          </div>
        ))}
        <p>
          {t().realText}
        </p>
      </section>
      <KnowledgeLibrary
        ids={[
          "revenue",
          "cash-flow",
          "unit-economics",
          "roi",
          "irr",
          "equity",
          "milestone",
        ]}
      />
      <SourceViewer ids={p.sourceIds} />
    </div>
  );
}
