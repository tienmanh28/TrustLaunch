import {isOwnerReview, isPortfolioPublic} from '../../app/presentation';
import {Link} from 'react-router-dom';
import {journeyProject as project, journeySteps} from './journey';
import './journey.css';
import {messages} from '../../i18n';
import {formatUSDC} from '../../utils/format';

const t = () => messages('sepolia').demoJourneyPage;
export function DemoJourneyPage() {
  return (
    <article className="journey-page tl-page-surface">
      <header className="journey-hero">
        <p className="journey-eyebrow">{t().eyebrow}</p>
        <h1>{t().title}</h1>
        <p>{t().intro}</p>
        <small>
          {t().historyNote}
        </small>
      </header>
      <section className="journey-snapshot" aria-label={t().exampleLabel}>
        <h2>{t().projectTitle}</h2>
        <p>
          {t().projectText}
        </p>
        <dl>
          <div>
            <dt>{t().goal}</dt>
            <dd>{formatUSDC(1000)} Mock USDC</dd>
          </div>
          <div>
            <dt>{t().milestones}</dt>
            <dd>2 · 300 / 700</dd>
          </div>
          <div>
            <dt>{t().result}</dt>
            <dd>{t().resultText}</dd>
          </div>
        </dl>
        <p className="journey-currency">
          {t().tokenNote}
        </p>
      </section>
      <section aria-labelledby="journey-stages">
        <h2 id="journey-stages">{t().flowTitle}</h2>
        <ol className="journey-timeline">
          {journeySteps.map((step, index) => (
            <li key={step.tx}>
              <span className="journey-number" aria-hidden="true">
                {index + 1}
              </span>
              <div>
                <small>{step.actor}{'call' in step && <> · <code className="journey-call">{step.call}</code></>}</small>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
                <details>
                  <summary>{t().evidenceTitle}</summary>
                  <dl>
                    <div>
                      <dt>{t().event}</dt>
                      <dd>{step.event}</dd>
                    </div>
                    <div>
                      <dt>Block</dt>
                      <dd>{step.block}</dd>
                    </div>
                    <div>
                      <dt>{t().transaction}</dt>
                      <dd>{step.tx}</dd>
                    </div>
                  </dl>
                  <a
                    className="tl-link"
                    href={`https://sepolia.etherscan.io/tx/${step.tx}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t().viewTransaction}
                  </a>
                </details>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section className="journey-refund">
        <p className="journey-eyebrow">
          {t().hypothetical}
        </p>
        <h2>{t().failTitle}</h2>
        <p>
          {t().failText}
        </p>
        <p>
          {t().refundExample}
        </p>
        <p>
          {t().refundLimit}
        </p>
      </section>
      <footer className="journey-links">
        <Link
          className="tl-action tl-action--secondary tl-link"
          to={`/sepolia/projects/${project.id}?registry=legacy`}
        >
          {t().viewProject}
        </Link>
        {!isPortfolioPublic() && !isOwnerReview() && <Link className="tl-action tl-action--secondary tl-link" to="/activity">
          {t().activityLog}
        </Link>}
        <details>
          <summary>{t().sourcesTitle}</summary>
          <p>
            Escrow: <code>{project.escrow}</code>
          </p>
          <p>
            Project ID: <code>{project.id}</code>
          </p>
          <p>
            {t().sourcesNote}
          </p>
          <a
            className="tl-link"
            href={`https://sepolia.etherscan.io/address/${project.escrow}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t().viewContract}
          </a>
        </details>
      </footer>
    </article>
  );
}
