import {ProtocolFlow} from '../../components/ui/ProtocolFlow';
import {HomeProjectDiscovery} from './HomeProjectDiscovery';
import {useGuidedMode} from '../../features/guided/GuidedMode';
import {Link} from 'react-router-dom';
import {useProjects} from '../../features/projects/ProjectContext';
import {ProjectCard} from '../../features/projects/ProjectCard';
import {ArrowRight, Coins, FileCheck2, ShieldCheck, ArrowUpRight, Lock, Users, Plus, CheckCircle2, ExternalLink} from 'lucide-react';
import './home-beginner-first.css';
import './ambient-motion.css';

const steps = [
  {icon: Coins, title: 'Gọi vốn', body: 'Người ủng hộ đóng góp vào quỹ được giữ trong hợp đồng ký quỹ.'},
  {icon: FileCheck2, title: 'Thực hiện cột mốc', body: 'Người tạo dự án hoàn thành từng cột mốc và nộp bằng chứng.'},
  {icon: ShieldCheck, title: 'Xác minh', body: 'Reviewer kiểm tra bằng chứng theo tiêu chí của cột mốc.'},
  {icon: ArrowUpRight, title: 'Giải ngân hoặc hoàn vốn', body: 'Cột mốc hoàn tất tạo khoản giải ngân để rút. Phần chưa giải ngân có thể được hoàn theo trạng thái dự án.'},
];
const roles = [
  {icon: Plus, title: 'Người tạo dự án', body: 'Tạo dự án và gọi vốn theo từng cột mốc.', cta: 'Tạo dự án', to: '/sepolia/create'},
  {icon: Users, title: 'Người ủng hộ', body: 'Khám phá dự án và theo dõi tiến độ trước khi đóng góp.', cta: 'Khám phá dự án', to: '/sepolia/projects'},
  {icon: ShieldCheck, title: 'Reviewer', body: 'Xác minh bằng chứng và tham gia quy trình đánh giá.', cta: 'Không gian Reviewer', to: '/sepolia/reviewer'},
];
const benefits = [
  {icon: Coins, title: 'Giải ngân theo tiến độ', body: 'Vốn được giải ngân theo từng cột mốc đã hoàn tất.'},
  {icon: FileCheck2, title: 'Bằng chứng minh bạch', body: 'Theo dõi bằng chứng và kết quả đánh giá của dự án.'},
  {icon: CheckCircle2, title: 'Trạng thái có thể kiểm tra', body: 'Đối chiếu tiến độ và giao dịch được ghi trên blockchain.'},
];

export function HomePage() {
  const {projects} = useProjects();
  const featuredProjects = projects.slice(0, 3);
  const {advanced} = useGuidedMode();
  return <div className="home-workspace home-beginner-first"><div className="home-primary">
    <section className="home-hero" aria-labelledby="home-hero-title">
      <div className="home-hero-copy">
        <span className="home-eyebrow">TrustLaunch · Gọi vốn theo cột mốc</span>
        <h1 id="home-hero-title">Gọi vốn từng bước.<br/><span className="hero-gradient-text">Tiến độ được xác minh.</span></h1>
        <p>TrustLaunch giúp dự án gọi vốn theo cột mốc. Tiền chỉ được giải ngân khi cột mốc được xác minh và hoàn tất.</p>
        <div className="home-actions"><Link className="tl-action tl-action--primary tl-link tl-link--cta home-cta home-cta-primary" to="/sepolia/projects">Khám phá dự án <ArrowRight size={16} aria-hidden="true"/></Link><a className="tl-action tl-action--secondary tl-link tl-link--cta home-cta home-cta-secondary" href="#how-it-works">Cách hoạt động</a></div>
      </div>
      <div className="home-trust-concept" aria-labelledby="home-benefit-title">
        <div className="home-concept-heading"><div className="home-concept-symbol"><Lock size={24} aria-hidden="true"/></div><span className="home-concept-eyebrow">Lợi ích chính</span></div>
        <h2 id="home-benefit-title">Vốn đi cùng tiến độ</h2>
        <p className="home-concept-description">Vốn được giải ngân theo cột mốc đã được xác minh và hoàn tất.</p>
        <ul><li><span className="home-concept-check"><CheckCircle2 size={15} aria-hidden="true"/></span>Gọi vốn theo từng cột mốc</li><li><span className="home-concept-check"><CheckCircle2 size={15} aria-hidden="true"/></span>Bằng chứng có thể kiểm chứng</li><li><span className="home-concept-check"><CheckCircle2 size={15} aria-hidden="true"/></span>Tiền được giữ trong quỹ ký quỹ</li></ul>
      </div>
    </section>

    <section className="home-projects-section" aria-label="Khám phá dự án">
      <HomeProjectDiscovery/>
      <details className="home-demo-disclosure"><summary className="tl-action tl-action--disclosure">Thử khám phá dự án demo</summary><p>Các dự án dưới đây là dữ liệu mô phỏng, tách biệt với dự án trên testnet.</p><div className="home-demo-grid">{featuredProjects.map(project => <ProjectCard key={project.id} project={project}/>)}</div><div className="home-detail-links"><Link to="/explore" className="tl-action tl-action--secondary tl-link tl-link--action">Xem tất cả chiến dịch demo <ArrowRight size={15}/></Link><Link to="/create" className="tl-action tl-action--secondary tl-link tl-link--action">Khởi tạo chiến dịch demo <ArrowRight size={15}/></Link></div></details>
    </section>

    <section id="how-it-works" className="home-how-section" aria-labelledby="home-how-title">
      <div className="home-section-heading"><span className="home-eyebrow">TỪ ĐÓNG GÓP ĐẾN TIẾN ĐỘ</span><h2 id="home-how-title">TrustLaunch hoạt động như thế nào?</h2></div>
      <ol className="home-steps">{steps.map(({icon: Icon, title, body}, index) => <li key={title}><div className="home-step-icon"><Icon size={21} aria-hidden="true"/><span>0{index + 1}</span></div><h3>{title}</h3><p>{body}</p></li>)}</ol>
      <details id="how-it-works-details" className="home-technical-education" open={advanced}><summary className="tl-action tl-action--disclosure">Xem cách hoạt động chi tiết →</summary><div className="home-education-content"><ProtocolFlow/>
        <h3>Ai làm gì và hợp đồng kiểm chứng gì?</h3><p>Contributor góp vào escrow. Creator công bố bằng chứng theo tiêu chí milestone. Reviewer nhận nhiệm vụ với tài sản bảo đảm, kiểm tra và đưa ra quyết định trong hạn.</p><p>Hợp đồng ghi nhận dấu vân tay bằng chứng, quyền thao tác, thời hạn và khoản tiền theo quy tắc milestone. Khi milestone được duyệt và hoàn tất, Creator có khoản giải ngân để rút bằng thao tác riêng.</p><p>Hợp đồng không tự xác minh chất lượng nội dung bằng chứng. Hoàn tiền chỉ mở theo trạng thái và điều kiện của dự án; khoản hoàn phụ thuộc quỹ còn lại.</p>
        <h3>Smart Contract Escrow là gì?</h3><p>Ký quỹ (Escrow) là thỏa thuận tài chính trong đó bên thứ ba độc lập — ở đây là hợp đồng thông minh trên Ethereum — nắm giữ và kiểm soát thanh toán. Mỗi cột mốc (Milestone) đại diện cho một bước công việc. Khi cột mốc đáp ứng điều kiện hợp đồng và được hoàn tất, khoản giải ngân tương ứng được ghi nhận để người tạo dự án rút.</p>
        <div className="home-detail-links"><a href="https://sepolia.etherscan.io" target="_blank" rel="noreferrer" className="tl-action tl-action--external tl-link tl-link--action tl-link--external">Xem hợp đồng mẫu trên Sepolia Etherscan <ExternalLink size={14}/></a><Link to="/activity" className="tl-action tl-action--secondary tl-link tl-link--action">Xem hoạt động demo</Link></div>
      </div></details>
      <div id="home-onboarding-slot"/>
    </section>

    <section className="home-roles-section" aria-labelledby="home-roles-title"><div className="home-section-heading"><h2 id="home-roles-title">Bạn muốn làm gì?</h2><p>Chọn nơi bắt đầu phù hợp với bạn.</p></div><div className="home-role-grid">{roles.map(({icon: Icon, title, body, cta, to}) => <article className="home-role-card" key={title}><Icon className="home-role-icon" size={22} aria-hidden="true"/><h3>{title}</h3><p>{body}</p><Link className="tl-action tl-action--secondary tl-link tl-link--action home-text-link" to={to}>{cta}<ArrowRight size={16} aria-hidden="true"/></Link></article>)}</div></section>

    <section className="home-why-section" aria-labelledby="home-why-title"><div className="home-section-heading"><h2 id="home-why-title">Vì sao TrustLaunch?</h2></div><div className="home-benefit-grid">{benefits.map(({icon: Icon, title, body}) => <div key={title}><Icon size={22} aria-hidden="true"/><h3>{title}</h3><p>{body}</p></div>)}</div></section>

    <section className="home-why-section" aria-labelledby="home-research-title"><div className="home-section-heading"><h2 id="home-research-title">Nghiên cứu kinh doanh</h2><p>Phân tích mô hình kinh doanh và nguồn dữ liệu tham chiếu của dự án.</p></div><Link to="/research" className="tl-action tl-action--secondary tl-link tl-link--action">Khám phá nghiên cứu <ArrowRight size={16}/></Link></section>

    <section className="home-final-section" aria-labelledby="home-final-title"><div><span className="home-eyebrow">BƯỚC TIẾP THEO</span><h2 id="home-final-title">Bắt đầu với TrustLaunch</h2><p>Khám phá và thử luồng dự án trên Sepolia testnet.</p></div><div className="home-actions"><Link className="tl-action tl-action--secondary tl-link tl-link--cta home-cta home-cta-secondary" to="/sepolia/projects">Khám phá dự án <ArrowRight size={16} aria-hidden="true"/></Link><Link className="tl-action tl-action--secondary tl-link tl-link--cta home-cta home-cta-secondary" to="/sepolia/create">Tạo dự án</Link></div></section>
  </div></div>;
}
