import {ExternalLink} from 'lucide-react';
import {Modal} from '../../components/ui/Modal';
import type {homepageCases} from './homepageCases';

type HomepageCase = (typeof homepageCases)[number];

export function SourceEvidenceModal({item, onClose}: {item: HomepageCase | null; onClose: () => void}) {
  return <Modal
    isOpen={Boolean(item)}
    onClose={onClose}
    title={item ? `Dẫn chứng: ${item.name}` : 'Dẫn chứng'}
    description="Đọc tóm tắt ngay tại TrustLaunch và đối chiếu với tài liệu gốc khi nguồn cho phép truy cập."
    maxWidth="lg"
  >
    {item && <div className="home-source-evidence">
      <dl className="home-source-metadata">
        <div><dt>Nguồn</dt><dd>{item.source}</dd></div>
        <div><dt>Tiêu đề</dt><dd>{item.sourceTitle}</dd></div>
        <div><dt>Ngày công bố</dt><dd>{item.sourceDate}</dd></div>
      </dl>

      <section aria-labelledby={`${item.id}-evidence-summary`}>
        <h3 id={`${item.id}-evidence-summary`}>Tóm tắt dẫn chứng</h3>
        <p>{item.evidenceSummary}</p>
      </section>
      <p className="home-source-legal"><strong>Phạm vi pháp lý:</strong> {item.legalContext}</p>

      <section aria-labelledby={`${item.id}-original-source`}>
        <h3 id={`${item.id}-original-source`}>Nguồn gốc</h3>
        <p className="home-source-access-note">Website bên ngoài có thể giới hạn truy cập theo khu vực hoặc trình duyệt. TrustLaunch không khẳng định URL luôn truy cập được.</p>
        <a className="home-source-url" href={item.href} target="_blank" rel="noopener noreferrer">{item.href}</a>
        <a className="tl-action tl-action--secondary tl-link tl-link--action home-source-open" href={item.href} target="_blank" rel="noopener noreferrer">
          Mở nguồn gốc <ExternalLink size={15} aria-hidden="true"/>
        </a>
      </section>

      {item.alternatives.length > 0 && <section aria-labelledby={`${item.id}-alternative-sources`}>
        <h3 id={`${item.id}-alternative-sources`}>Nguồn thay thế đã xác minh</h3>
        <ul className="home-source-alternatives">{item.alternatives.map(source => <li key={source.href}>
          <span>{source.source}</span>
          <a href={source.href} target="_blank" rel="noopener noreferrer">{source.title} <ExternalLink size={14} aria-hidden="true"/></a>
        </li>)}</ul>
      </section>}
    </div>}
  </Modal>;
}
