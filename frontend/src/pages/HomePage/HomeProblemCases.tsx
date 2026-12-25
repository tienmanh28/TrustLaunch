import {evidenceDate, primaryReadingSource} from './evidenceSources';
import {useState} from 'react';
import {FileSearch, ArrowDownRight} from 'lucide-react';
import {homepageCases, type HomepageCase} from './homepageCases';
import {SourceEvidenceModal} from './SourceEvidenceModal';
import {messages} from '../../i18n';

const t = () => messages('sepolia').homeProblemCases;

export function HomeProblemCases() {
  const [selectedCase, setSelectedCase] = useState<HomepageCase | null>(null);
  return <section id="real-world-problem" className="home-problem-section" aria-labelledby="home-problem-title" tabIndex={-1}>
    <div className="home-section-heading">
      <span className="home-eyebrow">{t().eyebrow}</span>
      <h2 id="home-problem-title">{t().title}</h2>
      <p>{t().intro}</p>
    </div>
    <div className="home-case-grid">{homepageCases.map(item => <article className="home-case-card" key={item.id} aria-labelledby={`${item.id}-title`}>
      <div className="home-case-top"><span className="home-case-symbol"><FileSearch size={22} aria-hidden="true"/></span><span className="home-case-category">{item.category}</span></div>
      <h3 id={`${item.id}-title`}>{item.name}</h3>
      <p className="home-case-context">{item.context}</p>
      <p className="home-case-title">{item.title}</p>
      <p className="home-case-story">{item.story}</p>
      <div className="home-case-lesson"><ArrowDownRight size={18} aria-hidden="true"/><p>{item.lesson}</p></div>
      <div className="home-case-source"><span>{t().source(primaryReadingSource(item.id, item.primarySourceId)?.publisher ?? t().citedSummary, evidenceDate(primaryReadingSource(item.id, item.primarySourceId)?.publicationDate))}</span><button type="button" className="tl-action tl-action--external" onClick={() => setSelectedCase(item)} aria-haspopup="dialog">{t().viewSources}</button></div>
    </article>)}</div>
    <p className="home-case-legal">{t().legalNote}</p>
    <div className="home-story-bridge"><span className="home-eyebrow">{t().bridgeEyebrow}</span><h3>{t().bridgeTitle}</h3><p>{t().bridgeBody}</p></div>
    <SourceEvidenceModal item={selectedCase} onClose={() => setSelectedCase(null)}/>
  </section>;
}
