import {Link} from 'react-router-dom';
import {CircleCheck} from 'lucide-react';
import {BeginnerHome} from '../beginner/BeginnerHome';
import {V2_DEMO_PROJECT} from '../registry/V2DemoJourney';
import {FeatureCatalogue} from './FeatureHub';
import {messages} from '../../i18n';

const t = () => messages('core').startPage;

/** Landing page of the public website: try the simulation first, then one real finished project, then everything else. */
export function StartPage() {
  return <><BeginnerHome simulated/>
    <div className="tl-page-surface mx-auto max-w-6xl space-y-8 px-4 pb-10">
      <section aria-labelledby="real-project" className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[color:var(--tl-border)] bg-[color:var(--tl-surface)] p-5">
        <div className="min-w-0 max-w-2xl space-y-1"><h2 id="real-project" className="flex items-center gap-2 text-xl font-semibold"><CircleCheck size={20} className="shrink-0" aria-hidden="true"/>{t().realTitle}</h2>
          <p>{t().realText}</p></div>
        <Link className="tl-action tl-action--secondary tl-link tl-link--action" to={`/sepolia/projects/${V2_DEMO_PROJECT}`}>{t().realOpen}</Link>
      </section>
      <div className="space-y-1"><h2 className="text-2xl font-bold">{t().allFeatures}</h2><p>{t().allFeaturesText}</p></div>
      <FeatureCatalogue/>
    </div></>;
}
