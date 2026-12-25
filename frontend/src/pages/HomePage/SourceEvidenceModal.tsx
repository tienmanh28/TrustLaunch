import {ArrowUpRight, BookOpen, FileText} from 'lucide-react';
import {Modal} from '../../components/ui/Modal';
import type {HomepageCase} from './homepageCases';
import {evidenceDate, primaryReadingSource, sourcesForCase, sourceTypeLabels, type EvidenceSource} from './evidenceSources';
import './evidence-hub.css';
import {messages} from '../../i18n';

const t = () => messages('sepolia').sourceEvidenceModal;

function SourceCard({source, featured = false}: {source: EvidenceSource; featured?: boolean}) {
  return <article className={`evidence-source-card${featured ? ' evidence-source-card--featured' : ''}`}>
    <div className="evidence-source-heading"><span>{source.publisher}</span><span className="evidence-source-type">{sourceTypeLabels[source.sourceType]}</span></div>
    <h4>{featured ? source.articleTitle : <a href={source.url} target="_blank" rel="noopener noreferrer">{source.articleTitle}<ArrowUpRight size={16} aria-hidden="true"/></a>}</h4>
    <p className="evidence-byline">{source.author && <span>{source.author} · </span>}<span>{evidenceDate(source.publicationDate)}</span></p>
    <p>{source.summary}</p>
    {source.accessNote && <p className="evidence-access-note">{source.accessNote}</p>}
    <details className="evidence-source-check">
      <summary>{source.accessStatus === 'readable-tested' ? t().readWhenChecked : source.accessStatus === 'restricted' ? t().restricted : t().notVerified}{source.checkedAt && <> · {evidenceDate(source.checkedAt)}</>}</summary>
      <p>{source.verificationMethod ?? t().noMethod}</p>
    </details>
  </article>;
}

export function SourceEvidenceModal({item, onClose}: {item: HomepageCase | null; onClose: () => void}) {
  const primary = item ? primaryReadingSource(item.id, item.primarySourceId) : undefined;
  const supporting = item ? sourcesForCase(item.id).filter(source => source.sourceId !== primary?.sourceId) : [];
  return <Modal
    isOpen={Boolean(item)} onClose={onClose}
    title={item ? t().titleFor(item.name) : t().title}
    description={t().description}
    maxWidth="2xl" portal className="evidence-hub-dialog"
    footer={item && <div className="evidence-reading-footer">
      <span>{primary ? <><BookOpen size={15} aria-hidden="true"/>{t().newTab(primary.publisher)}</> : t().noArticle}</span>
      {primary && <a className="tl-action tl-action--primary tl-link tl-link--cta" href={primary.url} target="_blank" rel="noopener noreferrer">{t().readOriginal}<ArrowUpRight size={18} aria-hidden="true"/></a>}
    </div>}
  >
    {item && <div className="home-source-evidence evidence-hub">
      <header className="evidence-case-header"><span className="evidence-eyebrow">{item.category} · {item.context}</span><h3>{item.title}</h3><p>{item.story}</p></header>
      <section className="evidence-story" aria-labelledby={`${item.id}-story`}>
        <h3 id={`${item.id}-story`}>{t().fromPromise}</h3>
        <dl><div><dt>{t().whatPromised}</dt><dd>{item.promise}</dd></div><div><dt>{t().whatRecorded}</dt><dd>{item.evidenceSummary}</dd></div><div className="evidence-lesson"><dt>{t().whyVerify}</dt><dd>{t().lesson(item.lesson)}</dd></div></dl>
      </section>
      <aside className="home-source-legal evidence-legal" aria-labelledby={`${item.id}-legal`}><h3 id={`${item.id}-legal`}>{t().legalScope}</h3><p>{item.legalContext}</p></aside>
      <section aria-labelledby={`${item.id}-reading`}><h3 className="evidence-section-title" id={`${item.id}-reading`}><BookOpen size={18} aria-hidden="true"/>{t().mainReading}</h3>
        {primary ? <SourceCard source={primary} featured/> : <p>{t().noArticleHint}</p>}
      </section>
      {supporting.length > 0 && <section aria-labelledby={`${item.id}-supporting`}><h3 className="evidence-section-title" id={`${item.id}-supporting`}><FileText size={18} aria-hidden="true"/>{t().supporting}</h3><div className="evidence-supporting">{supporting.map(source => <SourceCard key={source.sourceId} source={source}/>)}</div></section>}
      <p className="evidence-access-footer">{t().externalNote}</p>
    </div>}
  </Modal>;
}
