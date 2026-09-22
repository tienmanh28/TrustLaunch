import React from 'react';
import { Link } from 'react-router-dom';
import { useProjects } from '../../features/projects/ProjectContext';
import { ProjectCard } from '../../features/projects/ProjectCard';
import { Button } from '../../components/ui/Button';
import { 
  ShieldCheck, 
  ArrowRight, 
  Coins, 
  Vote, 
  RotateCcw, 
  Lock, 
  CheckCircle2, 
  TrendingUp, 
  Users, 
  Code2, 
  ExternalLink,
  Sparkles,
  Check
} from 'lucide-react';

export const HomePage: React.FC = () => {
  const { projects } = useProjects();
  const featuredProjects = projects.slice(0, 3);

  return (
    <div className="space-y-16 sm:space-y-24 pb-20">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 sm:pt-20 pb-12 border-b border-slate-200/80 dark:border-slate-800 bg-gradient-to-b from-slate-100/60 to-white dark:from-slate-900/50 dark:to-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Col: Hero Proposition */}
            <div className="lg:col-span-7 space-y-6 text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-xs font-semibold text-teal-800 dark:text-teal-300">
                <span className="w-2 h-2 rounded-full bg-teal-500 animate-pulse" />
                <span>Kiến trúc Ký quỹ Escrow trên Sepolia Testnet</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 leading-[1.15] text-balance">
                Gọi vốn theo từng cột mốc, minh bạch bằng blockchain.
              </h1>

              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
                Founder nhận vốn theo tiến độ. Người tham gia theo dõi dòng tiền, biểu quyết và nhận lại phần tiền đủ điều kiện hoàn trả.
              </p>

              {/* CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link to="/explore">
                  <Button variant="primary" size="lg" rightIcon={<ArrowRight className="w-4 h-4" />}>
                    Khám phá dự án
                  </Button>
                </Link>
                <Link to="/create">
                  <Button variant="outline" size="lg">
                    Tạo chiến dịch
                  </Button>
                </Link>
              </div>

              {/* Zero-slop Trust Markers */}
              <div className="pt-4 flex flex-wrap items-center gap-6 text-xs text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-teal-600" />
                  <span>100% On-chain Escrow</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-teal-600" />
                  <span>Biểu quyết bằng trọng số đóng góp</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-teal-600" />
                  <span>Bảo vệ quyền lợi hoàn tiền</span>
                </div>
              </div>
            </div>

            {/* Right Col: 3-step Protocol Mechanism Visual */}
            <div className="lg:col-span-5">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-7 shadow-lg space-y-6">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                    Quy trình 3 bước khép kín
                  </span>
                  <span className="text-[11px] font-mono bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-400 px-2 py-0.5 rounded">
                    Smart Contract Escrow
                  </span>
                </div>

                {/* Step 1 */}
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-teal-100/80 dark:bg-teal-950 text-teal-700 dark:text-teal-400 flex items-center justify-center font-bold shrink-0">
                    <Coins className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      1. Góp Mock USDC
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Toàn bộ khoản đóng góp được giữ trong Smart Contract ký quỹ an toàn, không chuyển thẳng vào ví cá nhân của Founder.
                    </p>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-amber-100/80 dark:bg-amber-950 text-amber-700 dark:text-amber-400 flex items-center justify-center font-bold shrink-0">
                    <Vote className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      2. Kiểm tra và biểu quyết milestone
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Founder nộp bằng chứng deliverables. Những người tham gia bỏ phiếu Approve hoặc Reject để nghiệm thu kết quả.
                    </p>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100/80 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold shrink-0">
                    <RotateCcw className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      3. Giải ngân hoặc hoàn tiền
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      Nếu thông qua: tiền của cột mốc được giải ngân. Nếu thất bại hoặc hủy bỏ: người tham gia rút lại phần tiền còn trong escrow.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Projects Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-semibold text-teal-700 dark:text-teal-400 uppercase tracking-wider">
              Dự án tiêu biểu
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100 mt-1">
              Được bảo vệ bởi cơ chế Ký quỹ Cột mốc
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
                Trong trường hợp xấu nhất nếu dự án gặp khó khăn bất khả kháng và phải dừng lại, phần tiền còn lại trong Escrow chưa được giải ngân sẽ tự động được hoàn trả cho người góp.
              </p>
            </div>
          </div>
        </div>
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
                <Button variant="outline" size="sm">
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
                <Button variant="outline" size="sm">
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
  );
};
