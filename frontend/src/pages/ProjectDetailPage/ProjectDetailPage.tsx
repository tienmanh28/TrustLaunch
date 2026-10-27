import {ContextualBack} from '../../features/taskFlow/ContextualBack';
import {DemoEconomics} from '../../features/intelligence/DemoEconomics';
import {DemoResourceLink} from '../../components/ui/DemoResourceLink';
import {resourceLink} from '../../utils/resourceLink';
import {ProjectVisual} from '../../components/ui/ProjectVisual';
import React, { useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { useProjects } from '../../features/projects/ProjectContext';
import { useWallet } from '../../features/wallet/WalletContext';
import { useToast } from '../../components/feedback/ToastContext';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { Button } from '../../components/ui/Button';
import { Tabs } from '../../components/ui/Tabs';
import { MilestoneTimeline } from '../../features/milestones/MilestoneTimeline';
import { ContributeModal } from '../../features/contributions/ContributeModal';
import {
  formatUSDC,
  truncateAddress,
  calculatePercentage,
  copyToClipboard,
  getExplorerUrl
} from '../../utils/format';
import {
  Copy,
  ExternalLink,
  Coins,
  Calendar,
  Users,
  ShieldCheck,
  FileText,
  Activity,
  Check,
  Github,
  Globe,
  Vote,
  Clock,
  Layers,
  ArrowLeft
} from 'lucide-react';

export const ProjectDetailPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { getProjectById } = useProjects();
  const { addToast } = useToast();

  const project = getProjectById(projectId || '');
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = ['overview','milestones','documents','voting','activity','economics'].includes(searchParams.get('tab') ?? '') ? searchParams.get('tab')! : 'overview';
  const setActiveTab = (tab: string) => {const next = new URLSearchParams(searchParams); next.set('tab', tab); setSearchParams(next, {replace:true});};
  const [isContributeModalOpen, setIsContributeModalOpen] = useState(false);
  const [copiedContract, setCopiedContract] = useState(false);

  if (!project) {
    return (
      <div className="tl-page-surface max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          Không tìm thấy dự án
        </h1>
        <p className="text-sm text-slate-500">
          Không có dự án demo khớp với mã này. Dự án Registry nằm trong danh sách on-chain.
        </p>
        <Link to="/explore" className="tl-action tl-action--wrapper tl-link tl-link--cta">
          <Button as="span" variant="outline" leftIcon={<ArrowLeft className="w-4 h-4" />} className="tl-action tl-action--secondary">
            Quay lại danh sách chiến dịch
          </Button>
        </Link>
      </div>
    );
  }

  const percentage = calculatePercentage(project.totalRaisedUSDC, project.fundingGoalUSDC);
  const releasedPercentage = calculatePercentage(project.totalReleasedUSDC, project.fundingGoalUSDC);

  const handleCopyContract = async () => {
    const ok = await copyToClipboard(project.contractAddress);
    if (ok) {
      setCopiedContract(true);
      addToast({
        type: 'success',
        title: 'Đã sao chép địa chỉ Escrow minh họa',
        message: project.contractAddress
      });
      setTimeout(() => setCopiedContract(false), 2000);
    } else {
      addToast({type: 'error', title: 'Chưa sao chép được địa chỉ contract', message: 'Clipboard không khả dụng. Hãy chọn giá trị đầy đủ để sao chép.'});
    }
  };

  const tabsList = [
    { id: 'overview', label: 'Tổng quan' },
    { id: 'economics', label: 'Kinh tế & Tác động' },
    { id: 'milestones', label: 'Milestones', count: project.milestones.length },
    { id: 'documents', label: 'Tài liệu & Pháp lý', count: project.documents.length },
    { id: 'voting', label: 'Biểu quyết', count: project.milestones.filter(m => m.status === 'VOTING').length },
    { id: 'activity', label: 'Hoạt động mô phỏng', count: project.activities.length }
  ];

  return (
    <div className="tl-page-surface detail-workspace max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Back breadcrumb */}
      <div>
        <ContextualBack fallback="/explore" label="Khám phá demo"/>
      </div>

      {/* Header Section */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-xs">
        {/* Banner image */}
        <div className="relative aspect-21/9 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden max-h-[300px]">
          <ProjectVisual id={project.id} state={project.status} category={project.category}/>
          <div className="absolute top-4 right-4 shadow-sm">
            <StatusBadge status={project.status} size="md" />
          </div>
        </div>

        {/* Main Header Information */}
        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
            <div className="space-y-2 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-teal-700 dark:text-teal-400">{project.category}</span>
                <span>·</span>
                <span>Founder: <strong className="text-slate-900 dark:text-slate-100">{project.founderName}</strong></span>
                <span>·</span>
                <span className="inline-flex items-center gap-1 font-mono">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span>Mô phỏng · nhãn mạng {project.network}</span>
                </span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-slate-100 tracking-tight">
                {project.title}
              </h1>

              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                {project.tagline}
              </p>
              <p role="note" className="text-xs text-slate-500 dark:text-slate-400">Dự án mô phỏng: mô tả, bằng chứng, địa chỉ và nhật ký là tình huống minh họa, không phải dữ liệu Sepolia đã xác minh hoặc trạng thái on-chain hiện tại.</p>
            </div>

            {/* Action CTAs */}
            <div className="flex flex-col sm:flex-row items-stretch lg:items-end gap-3 shrink-0">
              <Button
                variant="primary"
                size="lg"
                onClick={() => setIsContributeModalOpen(true)}
                leftIcon={<Coins className="w-5 h-5" />}
               className="tl-action tl-action--primary">
                Góp vốn mô phỏng (Mock USDC)
              </Button>

              <Link to={`/founder/projects/${project.id}`} className="tl-action tl-action--wrapper tl-link tl-link--cta">
                <Button as="span" variant="outline" size="lg" className="tl-action tl-action--secondary">
                  Founder Portal
                </Button>
              </Link>
            </div>
          </div>

          {/* Contract Address & External Links Strip */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <span className="font-medium text-slate-700 dark:text-slate-300">Địa chỉ Escrow minh họa:</span>
              <span className="font-mono bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded text-slate-900 dark:text-slate-100">
                {truncateAddress(project.contractAddress, 8, 6)}
              </span>
              <button
                onClick={handleCopyContract}
                className="tl-action tl-action--utility tl-action--copy p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded"
                title="Sao chép địa chỉ contract"
                aria-label="Sao chép địa chỉ contract"
              >
                {copiedContract ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
              <span className="text-xs text-slate-500">Địa chỉ demo</span>
            </div>

            <div className="flex items-center gap-4">
              {project.websiteUrl && (
                <DemoResourceLink href={project.websiteUrl}
                  className="flex items-center gap-1 hover:text-teal-600 transition-colors"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Website dự án</span>
                </DemoResourceLink>
              )}
              {project.githubUrl && (
                <DemoResourceLink href={project.githubUrl}
                  className="flex items-center gap-1 hover:text-teal-600 transition-colors"
                >
                  <Github className="w-3.5 h-3.5" />
                  <span>GitHub Repository</span>
                </DemoResourceLink>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Financial Overview Metrics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Raised vs Goal */}
        <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Đã huy động / Mục tiêu</span>
          <p className="font-sans text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatUSDC(project.totalRaisedUSDC)}{' '}
            <span className="text-xs text-slate-400 font-normal">/ {formatUSDC(project.fundingGoalUSDC)} Mock USDC</span>
          </p>
          <span className="text-[11px] text-teal-600 dark:text-teal-400 font-medium">
            Đạt {percentage}% mục tiêu
          </span>
        </div>

        {/* Released to Founder */}
        <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Tiền đã giải ngân</span>
          <p className="font-sans text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatUSDC(project.totalReleasedUSDC)} Mock USDC
          </p>
          <span className="text-[11px] text-slate-400">
            Nghiệm thu hoàn tất {releasedPercentage}%
          </span>
        </div>

        {/* Remaining in Escrow */}
        <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Còn khóa trong Escrow</span>
          <p className="font-sans text-xl font-bold tabular-nums text-teal-700 dark:text-teal-300">
            {formatUSDC(project.escrowBalanceUSDC)} Mock USDC
          </p>
          <span className="text-[11px] text-slate-400">
            Số dư Escrow mô phỏng
          </span>
        </div>

        {/* Contributors & Deadline */}
        <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Tham gia & Thời hạn</span>
          <p className="font-sans text-xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {project.contributorsCount} người góp
          </p>
          <span className="text-[11px] text-slate-400">
            {project.daysRemaining > 0 ? `Còn ${project.daysRemaining} ngày` : 'Đã hoàn thành vòng gọi'}
          </span>
        </div>
      </div>

      {/* Progress Bar with Dual Colors */}
      <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between text-xs gap-2">
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            Phân bổ vốn trong Escrow mô phỏng:
          </span>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
              <span>Đã giải ngân ({formatUSDC(project.totalReleasedUSDC)} Mock USDC)</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-teal-500" />
              <span>Vốn chưa giải ngân mô phỏng ({formatUSDC(project.escrowBalanceUSDC)} Mock USDC)</span>
            </span>
          </div>
        </div>

        <ProgressBar
          percentage={percentage}
          releasedPercentage={releasedPercentage}
          size="md"
        />
      </div>

      {/* Interactive Tabs */}
      <div className="space-y-6">
        <Tabs
          tabs={tabsList}
          activeTab={activeTab}
          onChange={setActiveTab}
        />

        {activeTab === 'economics' && <DemoEconomics project={project} />}

        {/* Tab 1: Overview */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 bg-white dark:bg-slate-900 p-6 sm:p-8 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-4">
              <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Chi tiết dự án & Mục tiêu giải ngân
              </h3>
              <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line space-y-3">
                {project.detailedOverview}
              </div>

              <div className="pt-6 border-t border-slate-100 dark:border-slate-800">
                <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
                  Quy tắc của bản mô phỏng
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 dark:text-slate-400">
                  <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                    <strong className="block text-slate-900 dark:text-slate-100 mb-1">Biểu quyết mô phỏng của người góp vốn</strong>
                    Bản demo minh họa biểu quyết theo trọng số đóng góp; đây không phải cơ chế Reviewer của protocol Sepolia.
                  </div>
                  <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl">
                    <strong className="block text-slate-900 dark:text-slate-100 mb-1">Hoàn tiền mô phỏng</strong>
                    Khi người tạo chấm dứt dự án demo, phần vốn còn lại được dùng để tính khoản hoàn. Người góp vốn nhận bằng thao tác riêng; không tự chuyển token.
                  </div>
                </div>
              </div>
            </div>

            {/* Sidebar quick info */}
            <div className="lg:col-span-4 space-y-4">
              <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-4 shadow-xs">
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Thông tin chiến dịch
                </h4>
                <div className="space-y-3 text-xs text-slate-600 dark:text-slate-400">
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                    <span>Token đóng góp:</span>
                    <span className="font-sans tabular-nums font-semibold text-slate-900 dark:text-slate-100">Mock USDC</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                    <span>Ngày khởi tạo:</span>
                    <span className="font-sans tabular-nums">{project.startDate}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                    <span>Hạn kết thúc:</span>
                    <span className="font-sans tabular-nums">{project.endDate}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                    <span>Mức góp tối thiểu:</span>
                    <span className="font-sans tabular-nums font-semibold">{project.minContributionUSDC} Mock USDC</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span>Mức góp tối đa:</span>
                    <span className="font-sans tabular-nums font-semibold">{project.maxContributionUSDC} Mock USDC</span>
                  </div>
                </div>

                <Button
                  variant="primary"
                  className="tl-action tl-action--primary w-full"
                  onClick={() => setIsContributeModalOpen(true)}
                  leftIcon={<Coins className="w-4 h-4" />}
                >
                  Góp vốn ngay
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Milestones */}
        {activeTab === 'milestones' && (
          <MilestoneTimeline project={project} />
        )}

        {/* Tab 3: Documents */}
        {activeTab === 'documents' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Tài liệu kỹ thuật & Cam kết pháp lý
            </h3>
            {project.documents.length === 0 ? (
              <p className="text-xs text-slate-500">Chưa có tài liệu bổ sung nào được tải lên cho chiến dịch này.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {project.documents.map(doc => (
                  <div key={doc.id} className="p-4 rounded-xl border border-slate-200 dark:border-slate-700/80 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-lg bg-teal-50 dark:bg-teal-950 flex items-center justify-center text-teal-600 shrink-0">
                        <FileText className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{doc.title}</h4>
                        <p className="text-xs text-slate-400 mt-0.5">{doc.fileSize} · Cập nhật: {doc.updatedAt}</p>
                      </div>
                    </div>
                    {resourceLink(doc.url) ? <a href={resourceLink(doc.url)} target="_blank" rel="noreferrer">
                      <Button as="span" variant="subtle" size="sm" leftIcon={<ExternalLink className="w-3.5 h-3.5" />}>
                        Xem PDF
                      </Button>
                    </a> : <span className="text-xs text-slate-500">Tài liệu demo · chưa có PDF</span>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Voting */}
        {activeTab === 'voting' && (
          <div className="space-y-4">
            <div className="p-4 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-xl text-xs text-amber-800 dark:text-amber-300">
              Biểu quyết này chỉ cập nhật dữ liệu mô phỏng trong trình duyệt, không ký hoặc gửi giao dịch blockchain. Trọng số dùng số Mock USDC đã góp trong demo; protocol Sepolia dùng Reviewer, không dùng phiếu góp vốn này.
            </div>
            <MilestoneTimeline project={project} />
          </div>
        )}

        {/* Tab 5: Activity */}
        {activeTab === 'activity' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Nhật ký hoạt động Escrow mô phỏng
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {project.activities.map(act => (
                <div key={act.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">{act.titleVi}</span>
                      <span className="text-[11px] bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 px-1.5 py-0.5 rounded font-sans tabular-nums">
                        {act.status}
                      </span>
                    </div>
                    <p className="text-slate-500">{act.description}</p>
                  </div>

                  <div className="flex sm:flex-col sm:items-end justify-between text-[11px] text-slate-400 font-sans tabular-nums">
                    <span>{act.timestamp}</span>
                    <span className="text-xs text-slate-500 break-all" title="Dữ liệu demo · không có giao dịch explorer">
                      <span>Demo Tx: {act.txHash.slice(0, 8)}...</span>
                      
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Contribution Modal */}
      <ContributeModal
        isOpen={isContributeModalOpen}
        onClose={() => setIsContributeModalOpen(false)}
        project={project}
      />
    </div>
  );
};
