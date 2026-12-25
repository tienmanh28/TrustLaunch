import {Link} from 'react-router-dom';
import './publication.css';
import {ArrowRight, Lock} from 'lucide-react';
import {discoveryFeatures, featureGroups, restrictedCapabilities, type FeatureGroup, type FeatureKind} from './featureCatalog';
import {messages} from '../../i18n';

const t = () => messages('core').featureHub;

const legend: readonly {kind: FeatureKind; text: string}[] = [
  {kind: 'DEMO / SIMULATION', get text() {return t().kindDemo;}},
  {kind: 'SEPOLIA READ-ONLY', get text() {return t().kindReadOnly;}},
  {kind: 'LIVE ON-CHAIN', get text() {return t().kindLive;}},
  {kind: 'RESTRICTED', get text() {return t().kindRestricted;}},
];

export function KindBadge({kind}: {kind: FeatureKind}) {
  return <span className={`feature-kind feature-kind--${kind === 'DEMO / SIMULATION' ? 'demo' : kind === 'SEPOLIA READ-ONLY' ? 'readonly' : kind === 'RESTRICTED' ? 'restricted' : 'live'}`}>{kind}</span>;
}

function FeatureCards({group, heading: Heading = 'h3'}: {group: FeatureGroup; heading?: 'h2' | 'h3'}) {
  return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{discoveryFeatures.filter(f => f.group === group).map(({id, title, kind, description, href, icon: Icon}) => <article key={id} className="feature-card flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-2"><span className="feature-card-icon" aria-hidden="true"><Icon size={20}/></span>{kind ? <KindBadge kind={kind}/> : <span className="feature-kind feature-kind--info">{t().learn}</span>}</div>
      <Heading className="text-lg font-semibold">{title}</Heading>
      <p className="flex-1 text-sm text-slate-600 dark:text-slate-300">{description}</p>
      <Link className="tl-action tl-action--secondary tl-link tl-link--action" to={href}>{t().open(title)}</Link>
    </article>)}</div>;
}

/** Everything a visitor can try without a wallet: the three beginner flows first, then the smaller demos. */
export function TryPage() {
  return <section className="tl-page-surface feature-hub mx-auto max-w-6xl space-y-6 px-4 py-10">
    <header className="space-y-2"><h1 className="text-3xl font-bold">{t().tryIt}</h1><p className="max-w-3xl">{t().tryItIntro}</p></header>
    <FeatureCards group="try" heading="h2"/>
  </section>;
}

/** Legend, every published feature by group, and what this website deliberately leaves out. */
export function FeatureCatalogue() {
  return <>
    <section aria-label={t().kindsLabel} className="feature-legend grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {legend.map(x => <div key={x.kind} className="rounded-xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-700 dark:bg-slate-900"><KindBadge kind={x.kind}/><p className="mt-2 text-slate-600 dark:text-slate-300">{x.text}</p></div>)}
    </section>
    {featureGroups.map(({group, title, summary}) => <section key={group} aria-label={title} className="space-y-3">
      <div><h2 className="text-xl font-semibold">{title}</h2><p className="text-sm text-slate-600 dark:text-slate-300">{summary}</p></div>
      <FeatureCards group={group}/>
    </section>)}
    <aside aria-label={t().limitsLabel} className="space-y-3 rounded-xl border border-[color:var(--tl-border)] p-4 text-sm"><h2 className="flex flex-wrap items-center gap-2 font-semibold"><Lock size={16} className="shrink-0" aria-hidden="true"/>{t().limitsTitle}</h2>
      <ul className="grid gap-2 sm:grid-cols-2">{restrictedCapabilities.map(x => <li key={x.title}><KindBadge kind="RESTRICTED"/> <strong>{x.title}.</strong> {x.detail}</li>)}</ul>
      <p>{t().limitsStatus}</p>
      <p>{t().limitsRpc}</p>
      <Link className="tl-action tl-action--inline tl-link tl-link--inline" to="/docs">{t().readMore}</Link>
    </aside>
  </>;
}

export function FeatureHub() {
  return <section className="tl-page-surface feature-hub mx-auto max-w-6xl space-y-8 px-4 py-10">
    <header className="space-y-3"><p className="section-eyebrow">{t().eyebrow}</p>
      <h1 className="text-3xl font-bold">{t().title}</h1>
      <p className="max-w-3xl">{t().intro}</p>
      <div className="feature-hub-actions flex flex-wrap items-center gap-3">
        <Link className="tl-action tl-action--primary tl-solid inline-flex items-center gap-2" to="/">{t().tryRound}<ArrowRight size={16} aria-hidden="true"/></Link>
        <Link className="tl-action tl-action--secondary tl-link tl-link--action" to="/about">{t().about}</Link>
        <Link className="tl-action tl-action--secondary tl-link tl-link--action" to="/sepolia/projects">{t().viewSepolia}</Link>
      </div>
    </header>
    <FeatureCatalogue/>
  </section>;
}
