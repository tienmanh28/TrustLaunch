import {Component, type ReactNode} from 'react';
import {Link} from 'react-router-dom';
import {isPortfolioPublic} from '../../app/presentation';
import {PORTFOLIO_LEGACY_PATH} from '../../app/portfolioPolicy';
import {messages} from '../../i18n';

const t = () => messages('core').recovery;

const destinations = () => [['/', t().home], ['/research', t().research],
  ['/sepolia/projects', t().sepoliaProjects]] as const;

function RecoveryContent({routed = false}: {routed?: boolean}) {
  return <>
    <h1 className="text-2xl font-bold">{t().title}</h1>
    <p className="mt-3">{t().text}</p>
    <nav aria-label={t().navLabel} className="mt-4 flex flex-wrap gap-3">
      {(isPortfolioPublic() ? [['/', t().home], ['/research', t().research], [PORTFOLIO_LEGACY_PATH, t().sepoliaReadOnly]] : destinations()).map(([to, label]) => routed
        ? <Link key={to} to={to} className="tl-action tl-action--secondary">{label}</Link>
        : <a key={to} href={to} className="tl-action tl-action--secondary">{label}</a>)}
    </nav>
    <p id="recovery-reload-note" className="mt-4">{t().unsavedNote}</p>
    <button className="tl-action tl-action--secondary mt-3" aria-describedby="recovery-reload-note"
      onClick={() => window.location.reload()}>{t().reload}</button>
    <p className="mt-3">{t().stillFailing(x => <a href={window.location.href} target="_blank" rel="noopener noreferrer"
      aria-describedby="recovery-reload-note" className="tl-action tl-action--secondary tl-link">{x}</a>)}</p>
  </>;
}

/** No failed-provider hooks, error payloads, retry timers or storage cleanup. */
export class AppErrorBoundary extends Component<{children: ReactNode}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError() {return {failed: true};}
  render() {
    return this.state.failed
      ? <main className="mx-auto max-w-3xl p-6 text-slate-800 dark:text-slate-100"><RecoveryContent/></main>
      : this.props.children;
  }
}

/** Router owns recovery on navigation; a cached lazy rejection requires explicit reload. */
export function RouteErrorRecovery() {
  return <section aria-label={t().sectionLabel} className="mx-auto max-w-3xl p-6 text-slate-800 dark:text-slate-100">
    <RecoveryContent routed/>
  </section>;
}
