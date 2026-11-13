import {isOwnerReview} from '../../app/presentation';
import {ReviewerTrustNotice} from '../../features/guided/ReviewerTrustNotice';
import {useLayoutEffect, useRef} from 'react';
import {HOME_ESCROW_ANCHOR, HomeActivityLink} from '../../features/taskFlow/HomeActivityLink';
import {HomeProblemCases} from './HomeProblemCases';
import {ProtocolFlow} from '../../components/ui/ProtocolFlow';
import {Term} from '../../components/ui/Term';
import {HomeProjectDiscovery} from './HomeProjectDiscovery';
import {useGuidedMode} from '../../features/guided/GuidedMode';
import {Link, useLocation} from 'react-router-dom';
import {useProjects} from '../../features/projects/ProjectContext';
import {ProjectCard} from '../../features/projects/ProjectCard';
import {ArrowRight, Coins, FileCheck2, ShieldCheck, ArrowUpRight, Lock, Users, Plus, CheckCircle2, ExternalLink, Hash, Eye, BadgeCheck, Undo2} from 'lucide-react';
import './home-beginner-first.css';
import './ambient-motion.css';
import './home-storytelling.css';

const steps = [
  {icon: Plus, title: 'Tạo dự án', body: 'Người tạo dự án công bố mục tiêu, cột mốc và tiêu chí để đánh giá tiến độ.'},
  {icon: Coins, title: 'Gọi vốn', body: 'Người ủng hộ đóng góp vào quỹ được giữ trong hợp đồng ký quỹ.'},
  {icon: FileCheck2, title: 'Làm việc & nộp bằng chứng', body: 'Người tạo dự án hoàn thành từng cột mốc và nộp bằng chứng.'},
  {icon: ShieldCheck, title: 'Reviewer đánh giá', body: 'Reviewer kiểm tra bằng chứng theo tiêu chí của cột mốc.'},
  {icon: ArrowUpRight, title: 'Giải ngân hoặc hoàn vốn', body: 'Cột mốc hoàn tất tạo khoản giải ngân để rút. Phần chưa giải ngân có thể được hoàn theo trạng thái dự án.'},
];
const roles = [
  {icon: Plus, title: 'Người tạo dự án', body: 'Tạo dự án và gọi vốn theo từng cột mốc.', cta: 'Tạo dự án', to: '/sepolia/create'},
  {icon: Users, title: 'Người ủng hộ', body: 'Khám phá dự án và theo dõi tiến độ trước khi đóng góp.', cta: 'Khám phá dự án', to: '/sepolia/projects'},
  {icon: ShieldCheck, title: 'Reviewer', body: 'Xác minh bằng chứng và tham gia quy trình đánh giá.', cta: 'Không gian Reviewer', to: '/sepolia/reviewer'},
];
const benefits = [
  {icon: Coins, problem: 'Khi vốn có thể được trao đi quá sớm', title: 'Giải ngân theo cột mốc', body: 'Tiền được giữ trong quỹ ký quỹ. Khoản giải ngân chỉ được ghi nhận khi cột mốc được duyệt và hoàn tất theo quy định.'},
  {icon: FileCheck2, problem: 'Khi tiến độ chỉ là một lời hứa', title: 'Bằng chứng minh bạch', body: 'Mỗi cột mốc có tiêu chí và bằng chứng để người tham gia theo dõi, đối chiếu công việc đã thực hiện.'},
  {icon: ShieldCheck, problem: 'Khi cần một bước kiểm tra trước giải ngân', title: 'Reviewer đánh giá', body: 'Reviewer kiểm tra bằng chứng theo tiêu chí và tham gia quy trình đánh giá có thời hạn, theo quy tắc của hệ thống.'},
  {icon: CheckCircle2, problem: 'Khi người tham gia khó nhìn thấy tình trạng vốn', title: 'Trạng thái có thể kiểm tra', body: 'Tiến độ, trạng thái quỹ và các giao dịch quan trọng có thể được đối chiếu trên blockchain.'},
];

// Published website: every role starts in a feature that works without a wallet.
const siteRoles = [
  {icon: Plus, title: 'Người tạo dự án', body: 'Tạo dự án Demo với ngân sách và milestones, rồi nộp bằng chứng trong Founder Portal.', cta: 'Tạo dự án Demo', to: '/create'},
  {icon: Users, title: 'Người ủng hộ', body: 'Góp vốn mô phỏng bằng MockUSDC Demo, theo dõi milestone và nhận hoàn tiền khi dự án thất bại.', cta: 'Khám phá dự án Demo', to: '/explore'},
  {icon: ShieldCheck, title: 'Reviewer', body: 'Xem nhiệm vụ review, staking và lịch sử thật trên Sepolia ở chế độ chỉ đọc.', cta: 'Reviewer Dashboard', to: '/sepolia/reviewer'},
];
const blockchainValue = [
  {icon: Lock, title: 'Escrow do code thực thi', body: 'Smart contract giữ vốn và chỉ cho creator rút phần của milestone đã hoàn tất. Escrow, Registry và Reviewer contracts không có quyền admin, pause hay upgrade.'},
  {icon: Hash, title: 'Bằng chứng không sửa lén được', body: 'Hash của bằng chứng được ghi on-chain. Tải lại file và so hash để biết nội dung có bị thay sau khi nộp hay không.'},
  {icon: Undo2, title: 'Hoàn tiền theo trạng thái', body: 'Khi gọi vốn không đạt mục tiêu, creator trễ hạn, hoặc milestone bị từ chối/quá hạn review hai lần, escrow chuyển sang hoàn tiền và người ủng hộ tự claim phần chưa giải ngân.'},
  {icon: Eye, title: 'Ai cũng kiểm tra được', body: 'Số dư, sự kiện và quyết định review là dữ liệu công khai trên Sepolia, đối chiếu được qua Etherscan.'},
  {icon: BadgeCheck, title: 'Credential gắn với kết quả', body: 'CredentialNFT soulbound chỉ phát hành cho dự án đã hoàn tất on-chain; bất kỳ ai cũng xác minh được.'},
];

export function HomePage() {
  const site = isOwnerReview();
  const displayedRoles = site ? siteRoles : roles;
  const {hash} = useLocation();
  const escrowHeading = useRef<HTMLHeadingElement>(null);
  const returningToEscrow = hash === `#${HOME_ESCROW_ANCHOR}`;
  useLayoutEffect(() => {
    if (returningToEscrow) escrowHeading.current?.focus({preventScroll: true});
  }, [returningToEscrow]);
  const {projects} = useProjects();
  const featuredProjects = projects.slice(0, 3);
  const {advanced} = useGuidedMode();
  return <div className="home-workspace home-beginner-first home-storytelling"><div className="home-primary">
    <section className="home-hero" aria-labelledby="home-hero-title">
      <div className="home-hero-copy">
        <span className="home-eyebrow">TrustLaunch · Gọi vốn theo cột mốc</span>
        <h1 id="home-hero-title">Gọi vốn từng bước.<br/><span className="hero-gradient-text">Tiến độ được xác minh.</span></h1>
        <p>TrustLaunch giúp dự án nhận vốn theo từng cột mốc. Vốn chỉ được giải ngân khi tiến độ có bằng chứng, được xác minh và hoàn tất theo quy định.</p>
        <div className="home-actions"><a className="tl-action tl-action--primary tl-link tl-link--cta home-cta home-cta-primary" href="#real-world-problem">Tìm hiểu TrustLaunch <ArrowRight size={16} aria-hidden="true"/></a></div>
      </div>
      <div className="home-trust-concept" aria-labelledby="home-benefit-title">
        <div className="home-concept-heading"><div className="home-concept-symbol"><Lock size={24} aria-hidden="true"/></div><span className="home-concept-eyebrow">Lợi ích chính</span></div>
        <h2 id="home-benefit-title">Vốn đi cùng tiến độ</h2>
        <p className="home-concept-description">Vốn được giải ngân theo cột mốc đã được xác minh và hoàn tất.</p>
        <ul><li><span className="home-concept-check"><CheckCircle2 size={15} aria-hidden="true"/></span>Gọi vốn theo từng cột mốc</li><li><span className="home-concept-check"><CheckCircle2 size={15} aria-hidden="true"/></span>Bằng chứng có thể kiểm chứng</li><li><span className="home-concept-check"><CheckCircle2 size={15} aria-hidden="true"/></span>Tiền được giữ trong quỹ ký quỹ</li></ul>
      </div>
    </section>

    <HomeProblemCases/>

    <section className="home-why-section" aria-labelledby="home-why-title"><div className="home-section-heading"><span className="home-eyebrow">02 · CÁCH TIẾP CẬN CỦA TRUSTLAUNCH</span><h2 id="home-why-title">Vì sao chọn TrustLaunch?</h2><p>Thay vì chỉ dựa vào lời hứa, theo dõi từng bước thực hiện trước khi vốn được giải ngân.</p></div><div className="home-benefit-grid">{benefits.map(({icon: Icon, problem, title, body}) => <div key={title}><Icon size={22} aria-hidden="true"/><span className="home-benefit-problem">{problem}</span><h3>{title}</h3><p>{body}</p></div>)}</div><p className="home-risk-note">TrustLaunch không loại bỏ mọi rủi ro, nhưng được thiết kế để giảm việc giải ngân trước khi tiến độ thực tế được xác minh. Hệ thống không bảo đảm dự án thành công, người tạo luôn trung thực hay người tham gia không chịu tổn thất.</p></section>

    <section id="how-it-works" className="home-how-section" aria-labelledby="home-how-title">
      <div className="home-section-heading"><span className="home-eyebrow">03 · CÁCH HOẠT ĐỘNG</span><h2 id="home-how-title">TrustLaunch hoạt động như thế nào?</h2></div>
      <ReviewerTrustNotice/>
      <ol className="home-steps home-story-steps">{steps.map(({icon: Icon, title, body}, index) => <li key={title}><div className="home-step-icon"><Icon size={21} aria-hidden="true"/><span>0{index + 1}</span></div><h3>{title}</h3><p>{body}</p></li>)}</ol>
      <details id="how-it-works-details" className="home-technical-education" open={advanced || returningToEscrow}><summary className="tl-action tl-action--disclosure">Xem cách hoạt động chi tiết →</summary><div className="home-education-content"><ProtocolFlow/>
        <h3>Ai làm gì và hợp đồng kiểm chứng gì?</h3><p>Người ủng hộ góp tiền vào <Term termKey="escrow">escrow</Term>. <Term termKey="creator"/> nộp bằng chứng cho từng <Term termKey="milestone">milestone</Term>. <Term termKey="reviewer"/> kiểm tra và quyết định trong thời hạn.</p><p><Term termKey="smart-contract"/> lưu <Term termKey="hash"/> của bằng chứng, hạn chót và số tiền của từng milestone. Milestone được duyệt thì Creator mới rút được phần tiền đó, bằng một thao tác riêng.</p><p>Hợp đồng không tự xác minh chất lượng nội dung bằng chứng. Hoàn tiền chỉ mở theo trạng thái và điều kiện của dự án; khoản hoàn phụ thuộc quỹ còn lại.</p>
        <h3 id={HOME_ESCROW_ANCHOR} ref={escrowHeading} tabIndex={-1}>Smart Contract Escrow là gì?</h3><p>Ký quỹ (Escrow) là thỏa thuận tài chính trong đó bên thứ ba độc lập — ở đây là hợp đồng thông minh trên Ethereum — nắm giữ và kiểm soát thanh toán. Mỗi cột mốc (Milestone) đại diện cho một bước công việc. Khi cột mốc đáp ứng điều kiện hợp đồng và được hoàn tất, khoản giải ngân tương ứng được ghi nhận để người tạo dự án rút.</p>
        <div className="home-detail-links"><a href="https://sepolia.etherscan.io" target="_blank" rel="noopener noreferrer" className="tl-action tl-action--external tl-link tl-link--action tl-link--external">Mở trình khám phá Sepolia Etherscan <ExternalLink size={14}/></a><HomeActivityLink/></div>
      </div></details>
    </section>


    <section className="home-why-section" aria-labelledby="home-chain-title"><div className="home-section-heading"><span className="home-eyebrow">04 · VAI TRÒ CỦA BLOCKCHAIN</span><h2 id="home-chain-title">Blockchain mang lại gì cho TrustLaunch?</h2><p>Phần tiền và luật giải ngân nằm trong smart contract, nên người tham gia không phải tin vào lời hứa của nền tảng.</p></div><div className="home-benefit-grid">{blockchainValue.map(({icon: Icon, title, body}) => <div key={title}><Icon size={22} aria-hidden="true"/><h3>{title}</h3><p>{body}</p></div>)}</div><p className="home-risk-note">Blockchain không xác minh chất lượng công việc: reviewer vẫn là con người. Bản này chạy trên Sepolia testnet với MockUSDC, contract chưa được audit độc lập. Xem <Link to={site ? '/docs' : '/research'} className="tl-link">{site ? 'Tài liệu kỹ thuật' : 'nghiên cứu'}</Link>.</p></section>

    <section className="home-projects-section" aria-label="Khám phá dự án">
      <HomeProjectDiscovery/>
      <details className="home-demo-disclosure"><summary className="tl-action tl-action--disclosure">Thử khám phá dự án demo</summary><p>Các dự án dưới đây là dữ liệu mô phỏng, tách biệt với dự án trên testnet.</p><div className="home-demo-grid">{featuredProjects.map(project => <ProjectCard key={project.id} project={project}/>)}</div><div className="home-detail-links"><Link to="/explore" className="tl-action tl-action--secondary tl-link tl-link--action">Xem tất cả chiến dịch demo <ArrowRight size={15}/></Link><Link to="/create" className="tl-action tl-action--secondary tl-link tl-link--action">Khởi tạo chiến dịch demo <ArrowRight size={15}/></Link></div></details>
    </section>

    <div className="home-onboarding-section"><div id="home-onboarding-slot"/></div>

    <section className="home-why-section" aria-labelledby="home-research-title"><div className="home-section-heading"><h2 id="home-research-title">Nghiên cứu kinh doanh</h2><p>Tìm hiểu sâu hơn qua mô hình kinh doanh, ví dụ gọi vốn, nghiên cứu tình huống và các nguồn tham chiếu.</p></div><Link to="/research" className="tl-action tl-action--secondary tl-link tl-link--action">Khám phá nghiên cứu <ArrowRight size={16}/></Link></section>

    <section className="home-roles-section" aria-labelledby="home-roles-title"><div className="home-section-heading"><h2 id="home-roles-title">Bạn muốn làm gì?</h2><p>Bạn đã hiểu cách TrustLaunch kết nối vốn với tiến độ. Chọn nơi bắt đầu phù hợp với bạn.</p></div><div className="home-role-grid">{displayedRoles.map(({icon: Icon, title, body, cta, to}) => <article className="home-role-card" key={title}><Icon className="home-role-icon" size={22} aria-hidden="true"/><h3>{title}</h3><p>{body}</p><Link className="tl-action tl-action--secondary tl-link tl-link--action home-text-link" to={to}>{cta}<ArrowRight size={16} aria-hidden="true"/></Link></article>)}</div><p className="home-role-intro"><strong>Bắt đầu với TrustLaunch.</strong> {site ? 'Thử Demo và đọc dữ liệu Sepolia mà không cần ví.' : 'Khám phá và thử luồng dự án trên Sepolia testnet.'}</p></section>

  </div></div>;
}
