import {ProtocolFlow} from '../../components/ui/ProtocolFlow';
import './ambient-motion.css';
import {ProtocolVisual} from '../../components/ui/ProtocolVisual';
import {HomeProjectDiscovery} from './HomeProjectDiscovery';
import {chainLabel, configuredChainId} from '../../blockchain/config';
import React from 'react';
import { Link } from 'react-router-dom';
import { useProjects } from '../../features/projects/ProjectContext';
import { ProjectCard } from '../../features/projects/ProjectCard';
import { Button } from '../../components/ui/Button';
import { 
  ArrowRight, 
  Vote, 
  RotateCcw, 
  Lock, 
  CheckCircle2, 
  Users, 
  Code2, 
  ExternalLink,
  Check
} from 'lucide-react';

export const HomePage: React.FC = () => {
  const { projects } = useProjects();
  const featuredProjects = projects.slice(0, 3);

  return (
    <div className="home-workspace">
      <div className="home-primary">
      {/* Hero Section */}
      <section className="home-hero relative overflow-hidden pt-12 sm:pt-20 pb-12 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-b from-slate-100/60 to-white dark:from-slate-900/50 dark:to-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Col: Hero Proposition */}
            <div className="lg:col-span-7 space-y-6 text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-xs font-semibold text-teal-800 dark:text-teal-300">
                <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
                <span>Web3 · Minh bạch · Có thể kiểm chứng</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.15] text-balance">
                Nền tảng gọi vốn minh bạch cho các dự án <span className="hero-gradient-text">Web3</span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
                Gọi vốn theo cột mốc với escrow minh bạch, bằng chứng có thể kiểm chứng và thẩm định độc lập trên blockchain.
              </p>

              {/* CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link to="/explore">
                  <Button as="span" variant="primary" size="lg" rightIcon={<ArrowRight className="w-4 h-4" />}>
                    Khám phá dự án
                  </Button>
                </Link>
                <a href="#how-it-works"><Button as="span" variant="outline" size="lg">Cách hoạt động</Button></a>
              </div>

              {/* Zero-slop Trust Markers */}
              <div className="hero-trust-markers pt-4 flex flex-wrap items-center gap-6 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-teal-600" />
                  <span>Smart Contract Escrow</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-teal-600" />
                  <span>Reviewer độc lập trong Phase 3</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-teal-600" />
                  <span>Bảo vệ quyền lợi hoàn tiền</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5"><ProtocolVisual /></div>
          </div>
        </div>
      </section>

      <HomeProjectDiscovery/>

      <section id="how-it-works" className="protocol-flow-section max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="section-eyebrow">CÁCH TRUSTLAUNCH HOẠT ĐỘNG</div>
        <div className="flow-section-heading"><h2>TrustLaunch hoạt động như thế nào?</h2><p>Quy trình Phase 3 sau khi dự án đã được tạo và thiết lập ngân sách reviewer.</p></div>
        <ProtocolFlow />
        <details className="guided-card"><summary>Xem cách hoạt động chi tiết →</summary><p>Contributor góp vào escrow. Creator công bố bằng chứng theo tiêu chí milestone. Reviewer nhận nhiệm vụ với tài sản bảo đảm, kiểm tra và đưa ra quyết định trong hạn.</p><p>Hợp đồng ghi nhận dấu vân tay bằng chứng, quyền thao tác, thời hạn và khoản tiền theo quy tắc milestone. Khi milestone được duyệt và hoàn tất, Creator có khoản giải ngân để rút bằng thao tác riêng.</p><p>Hợp đồng không tự xác minh chất lượng nội dung bằng chứng. Hoàn tiền chỉ mở theo trạng thái và điều kiện của dự án; khoản hoàn phụ thuộc quỹ còn lại.</p></details>
        <p className="demo-provenance">Các dự án bên dưới là dữ liệu Demo Mode. Xem các dự án thử nghiệm trực tuyến trong mục Khám phá dự án.</p>
      </section>

      <section className="home-benefits" aria-labelledby="home-benefits-heading">
        <h2 id="home-benefits-heading">Vì sao TrustLaunch?</h2>
        <div className="home-benefit-grid">
          {[
            {icon: Lock, title: 'Giải ngân theo tiến độ', description: 'Nguồn vốn được giữ trong escrow và giải ngân theo cột mốc đã được duyệt và hoàn tất.'},
            {icon: CheckCircle2, title: 'Bằng chứng minh bạch', description: 'Bằng chứng được công bố theo tiêu chí cột mốc, với dấu vân tay ghi nhận trên blockchain.'},
            {icon: Code2, title: 'Trạng thái có thể kiểm tra', description: 'Theo dõi trạng thái dự án, quyết định thẩm định và giao dịch on-chain để kiểm chứng tiến độ.'},
          ].map(({icon: Icon, title, description}) => <article className="home-benefit-card" key={title}><Icon size={24} aria-hidden="true"/><h3>{title}</h3><p>{description}</p></article>)}
        </div>
      </section>

      {/* Featured Projects Section */}
      <section className="home-demo-projects home-panel max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-semibold text-teal-700 dark:text-teal-400 uppercase tracking-wider">
              Dự án demo tiêu biểu
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 mt-1">
              Khám phá cơ chế Ký quỹ Cột mốc
            </h2>
          </div>
          <Link
            to="/explore"
            className="text-sm font-semibold text-teal-600 hover:text-teal-700 inline-flex items-center gap-1 group"
          >
            <span>Xem tất cả chiến dịch</span>
            <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {featuredProjects.map(project => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      </section>

      {/* How TrustLaunch Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <details className="protocol-explanation"><summary>Hiểu thêm về escrow, thẩm định và hoàn tiền</summary>
        <div className="bg-slate-100/70 dark:bg-slate-900/60 rounded-3xl p-8 sm:p-12 border border-slate-200/80 dark:border-slate-800">
          <div className="max-w-3xl mb-12">
            <span className="text-xs font-semibold text-teal-700 dark:text-teal-400 uppercase tracking-wider">
              Nguyên lý hoạt động
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 mt-1">
              Giải quyết triệt để rủi ro gọi vốn truyền thống
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              Các nền tảng gọi vốn Web2 thường chuyển toàn bộ 100% số tiền cho nhà sáng lập ngay khi kết thúc vòng gọi, dẫn đến nguy cơ dự án bị bỏ rơi hoặc không thực hiện đúng lời hứa. TrustLaunch thay đổi điều đó bằng Smart Contract Escrow có điều kiện.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-teal-50 dark:bg-teal-950 flex items-center justify-center text-teal-600">
                <Lock className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Escrow phi tập trung
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Tiền huy động nằm trong smart contract ký quỹ công khai trên Sepolia. Không có bất kỳ cá nhân hay tổ chức nào (kể cả ban quản trị TrustLaunch) có quyền tự ý rút tiền.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950 flex items-center justify-center text-blue-600">
                <Vote className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Thẩm định & Biểu quyết
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Mỗi khi founder hoàn thành một giai đoạn, họ cung cấp bằng chứng nghiệm thu (GitHub commit, live demo, báo cáo audit). Cộng đồng sẽ biểu quyết phê duyệt để mở khóa vốn.
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950 flex items-center justify-center text-emerald-600">
                <RotateCcw className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Cơ chế Bảo vệ Refund
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Trong trường hợp xấu nhất nếu dự án gặp khó khăn bất khả kháng và phải dừng lại, phần tiền còn lại trong Escrow chưa được giải ngân có thể được người góp claim theo điều kiện hợp đồng.
              </p>
            </div>
          </div>
        </div>
        </details>
      </section>

      {/* Two Pillars: Benefits for Founders & Contributors */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Founders */}
          <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-teal-50 dark:bg-teal-950/60 text-xs font-semibold text-teal-700 dark:text-teal-400">
              <Code2 className="w-3.5 h-3.5" />
              <span>Dành cho Nhà sáng lập (Founders)</span>
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Xây dựng lòng tin tuyệt đối với cộng đồng
            </h3>
            <ul className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                <span>Dễ dàng thuyết phục người ủng hộ vì họ không sợ bị mất trắng toàn bộ khoản tiền.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                <span>Lộ trình phát triển được định hình rõ ràng theo tỷ lệ % giải ngân cụ thể.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                <span>Không cần trung gian ngân hàng hay phí môi giới tài chính phức tạp.</span>
              </li>
            </ul>
            <div className="pt-2">
              <Link to="/create">
                <Button as="span" variant="outline" size="sm">
                  Khởi tạo chiến dịch ngay
                </Button>
              </Link>
            </div>
          </div>

          {/* Contributors */}
          <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-blue-50 dark:bg-blue-950/60 text-xs font-semibold text-blue-700 dark:text-blue-400">
              <Users className="w-3.5 h-3.5" />
              <span>Dành cho Người tham gia (Contributors)</span>
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Toàn quyền giám sát và biểu quyết dòng vốn
            </h3>
            <ul className="space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>Quyền biểu quyết tỷ lệ thuận với số tiền đóng góp vào dự án.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>Không lo founder "ôm tiền biến mất" sau khi gọi vốn thành công.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                <span>Chủ động rút lại phần tiền còn lại nếu dự án không thực hiện cam kết.</span>
              </li>
            </ul>
            <div className="pt-2">
              <Link to="/explore">
                <Button as="span" variant="outline" size="sm">
                  Khám phá các dự án đang mở
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Explainer on Escrow & Milestone */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 sm:p-10 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="max-w-2xl mb-6">
            <h3 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Smart Contract Escrow là gì?
            </h3>
            <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Ký quỹ (Escrow) là thỏa thuận tài chính trong đó bên thứ ba độc lập (ở đây là mã nguồn hợp đồng thông minh bất biến trên Ethereum) nắm giữ và kiểm soát thanh toán. 
              Mỗi cột mốc (Milestone) đại diện cho một bước chuyển giao công việc cụ thể. Khi cộng đồng biểu quyết xác nhận cột mốc đã hoàn tất, hợp đồng sẽ mở khóa đúng tỷ lệ phần trăm tiền tương ứng cho ví nhà sáng lập.
            </p>
          </div>

          <div className="flex flex-wrap gap-4 pt-2">
            <a
              href="https://sepolia.etherscan.io"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-600 hover:text-teal-700"
            >
              <span>Xem hợp đồng mẫu trên Sepolia Etherscan</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <Link to="/activity" className="text-xs font-semibold text-teal-600 hover:text-teal-700">
              Xem luồng giao dịch on-chain toàn hệ thống
            </Link>
          </div>
        </div>
      </section>
      </div>
      <aside className="home-secondary" aria-label="Thông tin nền tảng">
        <section className="home-panel home-platform"><h2>Nền tảng TrustLaunch</h2>
          <div className="home-platform-row"><span className="home-platform-icon"><Code2 size={21}/></span><div><small>Mạng ứng dụng</small><strong>{configuredChainId() ? chainLabel(configuredChainId()!) : 'Chưa cấu hình'}</strong></div></div>
          <div className="home-platform-row"><span className="home-platform-icon"><Lock size={21}/></span><div><small>Quản lý nguồn vốn</small><strong>Smart Contract Escrow</strong></div></div>
          <div className="home-platform-row"><span className="home-platform-icon"><Users size={21}/></span><div><small>Xác minh bằng chứng</small><strong>Reviewer độc lập</strong></div></div>
          <div className="home-platform-row"><span className="home-platform-icon"><CheckCircle2 size={21}/></span><div><small>Giải ngân theo tiến độ</small><strong>Cột mốc đã xác minh</strong></div></div>
        </section>
        <section className="home-welcome home-panel"><div className="home-panel-heading"><h2><ShieldIcon/>Chào mừng đến TrustLaunch!</h2></div><p>Khám phá cách các dự án gọi vốn minh bạch với escrow và bằng chứng có thể kiểm chứng.</p><div id="home-onboarding-slot"/></section>
        <section className="home-panel home-links"><h2>Khám phá nền tảng</h2>
          <Link to="/sepolia/projects"><Lock size={20}/><span>Dự án và bằng chứng on-chain<small>Dữ liệu thực trên testnet</small></span><ArrowRight size={15}/></Link>
          <Link to="/sepolia/reviewer"><CheckCircle2 size={20}/><span>Không gian Reviewer<small>Thẩm định độc lập theo cột mốc</small></span><ArrowRight size={15}/></Link>
          <Link to="/research"><Code2 size={20}/><span>Nghiên cứu kinh doanh<small>Phân tích mô hình và nguồn dữ liệu</small></span><ArrowRight size={15}/></Link>
          <a href="#how-it-works"><Vote size={20}/><span>Cách hoạt động<small>Từ gọi vốn đến xác minh</small></span><ArrowRight size={15}/></a>
        </section>
      </aside>
      <section className="home-final-cta" aria-labelledby="home-final-cta-heading">
        <div><h2 id="home-final-cta-heading">Bắt đầu với TrustLaunch</h2><p>Khám phá dự án, theo dõi bằng chứng và tìm hiểu cách gọi vốn theo cột mốc.</p></div>
        <Link to="/explore"><Button as="span" rightIcon={<ArrowRight size={18} aria-hidden="true"/>}>Khám phá dự án</Button></Link>
      </section>
    </div>
  );
};

function ShieldIcon() {return <CheckCircle2 size={20}/>;}
