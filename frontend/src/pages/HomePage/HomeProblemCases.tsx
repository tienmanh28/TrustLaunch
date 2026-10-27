import {evidenceDate, primaryReadingSource} from './evidenceSources';
import {useState} from 'react';
import {FileSearch, ArrowDownRight} from 'lucide-react';
import {homepageCases, type HomepageCase} from './homepageCases';
import {SourceEvidenceModal} from './SourceEvidenceModal';

export function HomeProblemCases() {
  const [selectedCase, setSelectedCase] = useState<HomepageCase | null>(null);
  return <section id="real-world-problem" className="home-problem-section" aria-labelledby="home-problem-title" tabIndex={-1}>
    <div className="home-section-heading">
      <span className="home-eyebrow">01 · VẤN ĐỀ THỰC TẾ</span>
      <h2 id="home-problem-title">Khi lời hứa đi trước tiến độ</h2>
      <p>Trong gọi vốn Web3, tiền có thể được trao đi rất nhanh. Nhưng ai kiểm tra công việc đã thực sự hoàn thành? Những trường hợp dưới đây cho thấy vì sao câu hỏi đó quan trọng.</p>
    </div>
    <div className="home-case-grid">{homepageCases.map(item => <article className="home-case-card" key={item.id} aria-labelledby={`${item.id}-title`}>
      <div className="home-case-top"><span className="home-case-symbol"><FileSearch size={22} aria-hidden="true"/></span><span className="home-case-category">{item.category}</span></div>
      <h3 id={`${item.id}-title`}>{item.name}</h3>
      <p className="home-case-context">{item.context}</p>
      <p className="home-case-title">{item.title}</p>
      <p className="home-case-story">{item.story}</p>
      <div className="home-case-lesson"><ArrowDownRight size={18} aria-hidden="true"/><p>{item.lesson}</p></div>
      <div className="home-case-source"><span>Nguồn: {primaryReadingSource(item.id, item.primarySourceId)?.publisher ?? 'Tóm tắt có dẫn nguồn'}<small>{evidenceDate(primaryReadingSource(item.id, item.primarySourceId)?.publicationDate)}</small></span><button type="button" className="tl-action tl-action--external" onClick={() => setSelectedCase(item)} aria-haspopup="dialog">Xem nguồn</button></div>
    </article>)}</div>
    <p className="home-case-legal">Hai trường hợp NFT được tóm tắt theo cáo buộc của DOJ, không được trình bày như phán quyết kết tội.</p>
    <div className="home-story-bridge"><span className="home-eyebrow">TỪ LỜI HỨA ĐẾN BẰNG CHỨNG</span><h3>Vốn nên đi cùng tiến độ có thể kiểm tra.</h3><p>Những câu chuyện này đặt ra một nhu cầu chung: giữ lại vốn theo từng giai đoạn, nhìn thấy bằng chứng và kiểm tra kết quả trước bước tiếp theo.</p></div>
    <SourceEvidenceModal item={selectedCase} onClose={() => setSelectedCase(null)}/>
  </section>;
}
