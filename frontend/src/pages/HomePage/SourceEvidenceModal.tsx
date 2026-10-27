import {ArrowUpRight, BookOpen, FileText} from 'lucide-react';
import {Modal} from '../../components/ui/Modal';
import type {HomepageCase} from './homepageCases';
import {evidenceDate, primaryReadingSource, sourcesForCase, sourceTypeLabels, type EvidenceSource} from './evidenceSources';
import './evidence-hub.css';

function SourceCard({source, featured = false}: {source: EvidenceSource; featured?: boolean}) {
  return <article className={`evidence-source-card${featured ? ' evidence-source-card--featured' : ''}`}>
    <div className="evidence-source-heading"><span>{source.publisher}</span><span className="evidence-source-type">{sourceTypeLabels[source.sourceType]}</span></div>
    <h4>{featured ? source.articleTitle : <a href={source.url} target="_blank" rel="noopener noreferrer">{source.articleTitle}<ArrowUpRight size={16} aria-hidden="true"/></a>}</h4>
    <p className="evidence-byline">{source.author && <span>{source.author} · </span>}<span>{evidenceDate(source.publicationDate)}</span></p>
    <p>{source.summary}</p>
    {source.accessNote && <p className="evidence-access-note">{source.accessNote}</p>}
    <details className="evidence-source-check">
      <summary>{source.accessStatus === 'readable-tested' ? 'Đã đọc khi kiểm tra' : source.accessStatus === 'restricted' ? 'Truy cập bị giới hạn' : 'Khả năng truy cập chưa xác minh'}{source.checkedAt && <> · {evidenceDate(source.checkedAt)}</>}</summary>
      <p>{source.verificationMethod ?? 'Chưa có thông tin về phương pháp kiểm tra nguồn.'}</p>
    </details>
  </article>;
}

export function SourceEvidenceModal({item, onClose}: {item: HomepageCase | null; onClose: () => void}) {
  const primary = item ? primaryReadingSource(item.id, item.primarySourceId) : undefined;
  const supporting = item ? sourcesForCase(item.id).filter(source => source.sourceId !== primary?.sourceId) : [];
  return <Modal
    isOpen={Boolean(item)} onClose={onClose}
    title={item ? `Dẫn chứng: ${item.name}` : 'Dẫn chứng'}
    description="Evidence Hub · Câu chuyện, bài đọc và tài liệu đối chiếu"
    maxWidth="2xl" portal className="evidence-hub-dialog"
    footer={item && <div className="evidence-reading-footer">
      <span>{primary ? <><BookOpen size={15} aria-hidden="true"/>{primary.publisher} · Mở trong tab mới</> : 'Chưa có bài đọc phù hợp được xác minh.'}</span>
      {primary && <a className="tl-action tl-action--primary tl-link tl-link--cta" href={primary.url} target="_blank" rel="noopener noreferrer">Đọc bài viết gốc<ArrowUpRight size={18} aria-hidden="true"/></a>}
    </div>}
  >
    {item && <div className="home-source-evidence evidence-hub">
      <header className="evidence-case-header"><span className="evidence-eyebrow">{item.category} · {item.context}</span><h3>{item.title}</h3><p>{item.story}</p></header>
      <section className="evidence-story" aria-labelledby={`${item.id}-story`}>
        <h3 id={`${item.id}-story`}>Từ lời hứa đến bằng chứng</h3>
        <dl><div><dt>Đã hứa điều gì?</dt><dd>{item.promise}</dd></div><div><dt>Nguồn ghi nhận điều gì?</dt><dd>{item.evidenceSummary}</dd></div><div className="evidence-lesson"><dt>Vì sao cần kiểm chứng tiến độ?</dt><dd>{item.lesson} Đây là nhu cầu TrustLaunch hướng tới; cơ chế giải ngân theo cột mốc không bảo đảm dự án thành công.</dd></div></dl>
      </section>
      <aside className="home-source-legal evidence-legal" aria-labelledby={`${item.id}-legal`}><h3 id={`${item.id}-legal`}>Phạm vi pháp lý</h3><p>{item.legalContext}</p></aside>
      <section aria-labelledby={`${item.id}-reading`}><h3 className="evidence-section-title" id={`${item.id}-reading`}><BookOpen size={18} aria-hidden="true"/>Bài đọc chính</h3>
        {primary ? <SourceCard source={primary} featured/> : <p>Chưa có bài đọc phù hợp được xác minh. Bạn vẫn có thể đọc tóm tắt có dẫn nguồn và đối chiếu tài liệu bên dưới.</p>}
      </section>
      {supporting.length > 0 && <section aria-labelledby={`${item.id}-supporting`}><h3 className="evidence-section-title" id={`${item.id}-supporting`}><FileText size={18} aria-hidden="true"/>Nguồn đối chiếu</h3><div className="evidence-supporting">{supporting.map(source => <SourceCard key={source.sourceId} source={source}/>)}</div></section>}
      <p className="evidence-access-footer">Nguồn bên ngoài có thể thay đổi, yêu cầu đăng nhập hoặc giới hạn truy cập theo khu vực và trình duyệt. TrustLaunch không bảo đảm mọi URL luôn mở được. Nếu bài đọc bị chặn, thử nguồn đối chiếu hoặc tiếp tục với tóm tắt có dẫn nguồn ở đây.</p>
    </div>}
  </Modal>;
}
