import {ContextualBack} from '../../features/taskFlow/ContextualBack';
import {DemoResourceLink} from '../../components/ui/DemoResourceLink';
import React, { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useProjects } from '../../features/projects/ProjectContext';
import { useWallet } from '../../features/wallet/WalletContext';
import { useToast } from '../../components/feedback/ToastContext';
import { Milestone } from '../../types';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Input';
import { Textarea } from '../../components/ui/Textarea';
import { ConfirmationDialog } from '../../components/ui/ConfirmationDialog';
import { formatUSDC, truncateAddress, calculatePercentage, getExplorerUrl, truncateTxHash } from '../../utils/format';
import {
  ArrowLeft,
  UploadCloud,
  Vote,
  Coins,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  FileText,
  ShieldAlert,
  Clock,
  Plus,
  Trash2
} from 'lucide-react';

export const FounderDashboardPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const { getProjectById, submitMilestoneProof, openMilestoneVoting, releaseMilestoneFunds, terminateProject } = useProjects();
  const { wallet, addUSDC } = useWallet();
  const { addToast } = useToast();

  const project = getProjectById(projectId || 'opentrace');

  // Modals state
  const [proofModalMilestone, setProofModalMilestone] = useState<Milestone | null>(null);
  const [proofSummary, setProofSummary] = useState('');
  const [proofDeliverables, setProofDeliverables] = useState<{ label: string; url: string }[]>([
    { label: 'GitHub PR / Commit', url: 'https://github.com/opentrace/core/pull/42' }
  ]);
  const [proofNotes, setProofNotes] = useState('');

  // Confirmation dialogs state
  const [confirmAction, setConfirmAction] = useState<{
    type: 'OPEN_VOTING' | 'RELEASE_FUNDS' | 'TERMINATE';
    milestone?: Milestone;
  } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  if (!project) {
    return (
      <div className="tl-page-surface max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <h2 className="text-2xl font-bold">Không tìm thấy chiến dịch Founder</h2>
        <Link to="/explore" className="tl-action tl-action--wrapper tl-link tl-link--cta">
          <Button as="span" variant="outline" className="tl-action tl-action--secondary">Về trang khám phá</Button>
        </Link>
      </div>
    );
  }

  const completedMilestones = project.milestones.filter(m => m.status === 'RELEASED').length;
  const percentage = calculatePercentage(project.totalRaisedUSDC, project.fundingGoalUSDC);
  const releasedPercentage = calculatePercentage(project.totalReleasedUSDC, project.fundingGoalUSDC);

  // Submit Proof handler
  const handleOpenProofModal = (ms: Milestone) => {
    setProofModalMilestone(ms);
    setProofSummary(ms.proof?.summary || '');
    setProofDeliverables(ms.proof?.deliverables?.length ? ms.proof.deliverables : [{ label: 'GitHub Repo / Live URL', url: '' }]);
    setProofNotes(ms.proof?.notes || '');
  };

  const handleSaveProof = () => {
    if (!proofModalMilestone) return;
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      const res = submitMilestoneProof(
        project.id,
        proofModalMilestone.id,
        proofSummary || 'Đã bàn giao đầy đủ mã nguồn và tài liệu nghiệm thu theo kế hoạch.',
        proofDeliverables.filter(d => d.label && d.url),
        proofNotes
      );
      addToast({
        type: 'success',
        title: 'Đã lưu bằng chứng mô phỏng',
        message: `Đã cập nhật bằng chứng cột mốc ${proofModalMilestone.order} trong dữ liệu demo; không gửi lên blockchain.`,
        txHash: res.txHash
      });
      setProofModalMilestone(null);
    }, 1200);
  };

  // Action Confirmations
  const handleConfirmAction = () => {
    if (!confirmAction) return;
    setIsProcessing(true);

    setTimeout(() => {
      setIsProcessing(false);

      if (confirmAction.type === 'OPEN_VOTING' && confirmAction.milestone) {
        const res = openMilestoneVoting(project.id, confirmAction.milestone.id);
        addToast({
          type: 'success',
          title: 'Đã mở biểu quyết mô phỏng',
          message: `Cột mốc #${confirmAction.milestone.order} đã mở biểu quyết demo trong 7 ngày; không tạo giao dịch Sepolia.`,
          txHash: res.txHash
        });
      } else if (confirmAction.type === 'RELEASE_FUNDS' && confirmAction.milestone) {
        const res = releaseMilestoneFunds(project.id, confirmAction.milestone.id);
        addUSDC(confirmAction.milestone.amountUSDC);
        addToast({
          type: 'success',
          title: 'Đã ghi nhận giải ngân mô phỏng!',
          message: `Số dư ví mô phỏng đã tăng ${formatUSDC(confirmAction.milestone.amountUSDC)} Mock USDC. Không chuyển token thật; protocol ghi khoản có thể rút rồi rút bằng thao tác riêng.`,
          txHash: res.txHash
        });
      } else if (confirmAction.type === 'TERMINATE') {
        const res = terminateProject(project.id, 'Founder chủ động chấm dứt do điều chỉnh chiến lược.');
        addToast({
          type: 'warning',
          title: 'Đã chấm dứt chiến dịch mô phỏng',
          message: 'Demo đã tính khoản hoàn theo vốn còn lại. Người góp vốn nhận bằng thao tác riêng trong dashboard mô phỏng.',
          txHash: res.txHash
        });
      }

      setConfirmAction(null);
    }, 1500);
  };

  return (
    <div className="tl-page-surface founder-workspace max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Back button */}
      <div>
        <ContextualBack fallback={`/projects/${project.id}`} label="Dự án demo"/>
      </div>

      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950 px-2.5 py-1 rounded-md">
                Bảng quản trị Founder
              </span>
              <StatusBadge status={project.status} size="sm" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-slate-100">
              {project.title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-2xl">
              Quản lý cột mốc và thử nộp bằng chứng, biểu quyết, giải ngân trong trình duyệt. Đây là bản mô phỏng cũ; không phản ánh trạng thái hiện tại của protocol Sepolia.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {project.status !== 'TERMINATED' && (
              <Button
                variant="destructive"
                size="sm"
                onClick={() => setConfirmAction({ type: 'TERMINATE' })}
                leftIcon={<ShieldAlert className="w-4 h-4" />}
               className="tl-action tl-action--destructive">
                Chấm dứt chiến dịch
              </Button>
            )}
          </div>
        </div>

        {/* 4 Metrics for Founder */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div>
            <span className="text-xs text-slate-400 block">Tổng vốn đã huy động:</span>
            <span className="font-sans tabular-nums text-xl font-bold text-slate-900 dark:text-slate-100">
              {formatUSDC(project.totalRaisedUSDC)} Mock USDC
            </span>
          </div>

          <div>
            <span className="text-xs text-slate-400 block">Đã giải ngân mô phỏng:</span>
            <span className="font-sans tabular-nums text-xl font-bold text-emerald-600">
              {formatUSDC(project.totalReleasedUSDC)} Mock USDC
            </span>
          </div>

          <div>
            <span className="text-xs text-slate-400 block">Còn khóa trong Escrow:</span>
            <span className="font-sans tabular-nums text-xl font-bold text-teal-700 dark:text-teal-300">
              {formatUSDC(project.escrowBalanceUSDC)} Mock USDC
            </span>
          </div>

          <div>
            <span className="text-xs text-slate-400 block">Tiến độ cột mốc:</span>
            <span className="font-sans tabular-nums text-xl font-bold text-slate-900 dark:text-slate-100">
              {completedMilestones} / {project.milestones.length} hoàn tất
            </span>
          </div>
        </div>

        {/* Dual Progress Bar */}
        <div className="space-y-2">
          <div className="flex justify-between text-xs text-slate-500">
            <span>Tiến độ giải ngân nguồn vốn Escrow</span>
            <span className="font-sans tabular-nums font-semibold">{releasedPercentage}% đã nhận</span>
          </div>
          <ProgressBar percentage={percentage} releasedPercentage={releasedPercentage} size="md" />
        </div>
      </div>

      {/* Milestones Management Table/Cards */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Các Cột mốc & Điều kiện giải ngân
          </h2>
          <span className="text-xs text-slate-400">
            Quy trình: Nộp bằng chứng → Mở biểu quyết (7 ngày) → Yêu cầu giải ngân
          </span>
        </div>

        <div className="space-y-4">
          {project.milestones.map((ms, idx) => {
            const canSubmitProof = ms.status === 'IN_PROGRESS' || ms.status === 'NOT_STARTED' || ms.status === 'REJECTED';
            const canOpenVoting = (ms.status === 'IN_PROGRESS' || ms.status === 'NOT_STARTED') && Boolean(ms.proof);
            const canReleaseFunds = ms.status === 'APPROVED' || (ms.voting && ms.voting.votesFor > ms.voting.votesAgainst);
            const isReleased = ms.status === 'RELEASED';

            return (
              <div
                key={ms.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-4"
              >
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-sans tabular-nums font-bold text-slate-400">
                      #{ms.order}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      {ms.title}
                    </h3>
                    <StatusBadge status={ms.status} size="sm" />
                  </div>

                  <div className="flex items-center gap-3 text-xs text-slate-500 font-sans tabular-nums">
                    <span>Hạn: {ms.deadline}</span>
                    <span>·</span>
                    <strong className="text-teal-700 dark:text-teal-400 text-sm">
                      {formatUSDC(ms.amountUSDC)} Mock USDC ({ms.releasePercentage}%)
                    </strong>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  {ms.description}
                </p>

                {/* Proof preview if available */}
                {ms.proof ? (
                  <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200/60 dark:border-slate-700 text-xs space-y-1.5">
                    <div className="flex items-center justify-between text-slate-500">
                      <span className="font-semibold flex items-center gap-1.5 text-slate-800 dark:text-slate-200">
                        <FileText className="w-3.5 h-3.5 text-teal-600" />
                        <span>Bằng chứng đã nộp ({ms.proof.submittedAt}):</span>
                      </span>
                      {canSubmitProof && (
                        <button
                          onClick={() => handleOpenProofModal(ms)}
                          className="tl-action tl-action--secondary text-teal-600"
                        >
                          Cập nhật bằng chứng
                        </button>
                      )}
                    </div>
                    <p className="text-slate-600 dark:text-slate-300 italic">"{ms.proof.summary}"</p>
                    {ms.proof.deliverables?.map((d, dIdx) => (
                      <DemoResourceLink key={dIdx}
                        href={d.url}
                        className="inline-flex items-center gap-1 text-teal-600 hover:underline font-mono text-[11px] mr-3"
                      >
                        <span>{d.label}</span>
                        
                      </DemoResourceLink>
                    ))}
                  </div>
                ) : (
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700 text-xs text-slate-400">
                    Chưa có bằng chứng nghiệm thu nào được tải lên cho giai đoạn này.
                  </div>
                )}

                {/* Actions Strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-xs text-slate-500">
                    {isReleased && (
                      <span className="tl-status-success font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Đã ghi nhận giải ngân mô phỏng {formatUSDC(ms.amountUSDC)} Mock USDC</span>
                      </span>
                    )}
                    {ms.status === 'VOTING' && (
                      <span className="tl-status-warning font-semibold flex items-center gap-1">
                        <Clock className="w-4 h-4" />
                        <span>Đang biểu quyết mô phỏng (7 ngày)</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {/* 1. Submit Proof */}
                    {canSubmitProof && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenProofModal(ms)}
                        leftIcon={<UploadCloud className="w-3.5 h-3.5" />}
                       className="tl-action tl-action--secondary">
                        {ms.proof ? 'Chỉnh sửa bằng chứng' : 'Nộp bằng chứng'}
                      </Button>
                    )}

                    {/* 2. Open Voting */}
                    {canOpenVoting && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setConfirmAction({ type: 'OPEN_VOTING', milestone: ms })}
                        leftIcon={<Vote className="w-3.5 h-3.5" />}
                       className="tl-action tl-action--primary">
                        Mở biểu quyết
                      </Button>
                    )}

                    {/* 3. Release Funds */}
                    {canReleaseFunds && !isReleased && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setConfirmAction({ type: 'RELEASE_FUNDS', milestone: ms })}
                        leftIcon={<Coins className="w-3.5 h-3.5" />}
                       className="tl-action tl-action--primary">
                        Yêu cầu giải ngân ({formatUSDC(ms.amountUSDC)} Mock USDC)
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Proof Submission Modal */}
      {proofModalMilestone && (
        <Modal
          isOpen={Boolean(proofModalMilestone)}
          onClose={() => setProofModalMilestone(null)}
          title={`Nộp bằng chứng nghiệm thu Cột mốc #${proofModalMilestone.order}`}
          description="Cung cấp đường link deliverables, mã nguồn hoặc kết quả nghiệm thu để người góp vốn thẩm định."
          maxWidth="lg"
          footer={
            <>
              <Button variant="outline" size="sm" onClick={() => setProofModalMilestone(null)} className="tl-action tl-action--secondary">
                Hủy
              </Button>
              <Button variant="primary" size="sm" onClick={handleSaveProof} isLoading={isProcessing} className="tl-action tl-action--primary">
                Lưu bằng chứng mô phỏng
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <Textarea
              label="Tóm tắt công việc đã hoàn thành"
              rows={3}
              required
              value={proofSummary}
              onChange={e => setProofSummary(e.target.value)}
              placeholder="VD: Đã triển khai xong contract Adapter, vượt qua kiểm thử unit test 98%..."
            />

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Đường link kết quả (Deliverables URLs)
                </label>
                <button
                  type="button"
                  onClick={() => setProofDeliverables(prev => [...prev, { label: '', url: '' }])}
                  className="tl-action tl-action--secondary text-xs text-teal-600 flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>Thêm link</span>
                </button>
              </div>

              {proofDeliverables.map((item, dIdx) => (
                <div key={dIdx} className="flex items-center gap-2">
                  <Input
                    placeholder="Tên (VD: GitHub Commit)"
                    value={item.label}
                    onChange={e => {
                      const updated = [...proofDeliverables];
                      updated[dIdx].label = e.target.value;
                      setProofDeliverables(updated);
                    }}
                    className="w-1/3"
                  />
                  <Input
                    placeholder="https://..."
                    value={item.url}
                    onChange={e => {
                      const updated = [...proofDeliverables];
                      updated[dIdx].url = e.target.value;
                      setProofDeliverables(updated);
                    }}
                    className="flex-1"
                  />
                  {proofDeliverables.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setProofDeliverables(prev => prev.filter((_, i) => i !== dIdx))}
                      className="p-2 text-rose-500 hover:text-rose-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <Textarea
              label="Ghi chú thêm cho người thẩm định"
              rows={2}
              value={proofNotes}
              onChange={e => setProofNotes(e.target.value)}
              placeholder="Hướng dẫn cách chạy thử code, pass testnet..."
            />
          </div>
        </Modal>
      )}

      {/* Confirmation Dialogs with Explicit Consequences */}
      {confirmAction && (
        <ConfirmationDialog
          isOpen={Boolean(confirmAction)}
          onClose={() => setConfirmAction(null)}
          onConfirm={handleConfirmAction}
          isLoading={isProcessing}
          isDestructive={confirmAction.type === 'TERMINATE'}
          title={
            confirmAction.type === 'OPEN_VOTING'
              ? `Mở biểu quyết mô phỏng Cột mốc #${confirmAction.milestone?.order}`
              : confirmAction.type === 'RELEASE_FUNDS'
              ? `Giải ngân mô phỏng ${formatUSDC(confirmAction.milestone?.amountUSDC || 0)} Mock USDC`
              : 'Chấm dứt chiến dịch mô phỏng'
          }
          consequences={
            confirmAction.type === 'OPEN_VOTING'
              ? [
                  'Cột mốc demo chuyển sang "Đang biểu quyết" (VOTING) trong 7 ngày.',
                  'Trọng số biểu quyết demo dựa trên Mock USDC đã góp; đây không phải quyền Reviewer của protocol.',
                  'Dữ liệu chỉ cập nhật trong trình duyệt; không có bằng chứng bất biến on-chain.'
                ]
              : confirmAction.type === 'RELEASE_FUNDS'
              ? [
                  `Demo tăng số dư ví mô phỏng (${truncateAddress(wallet.address, 6, 4)}) thêm ${formatUSDC(confirmAction.milestone?.amountUSDC || 0)} Mock USDC; không chuyển token thật.`,
                  'Cột mốc demo chuyển thành "Đã giải ngân" (RELEASED).',
                  'Protocol Sepolia ghi khoản có thể rút; người tạo cần rút bằng giao dịch riêng. Demo không thực hiện quy trình đó.'
                ]
              : [
                  'Trạng thái dự án demo chuyển sang "Đã chấm dứt"; không có giao dịch blockchain.',
                  `Demo tính khoản hoàn từ ${formatUSDC(project.escrowBalanceUSDC)} Mock USDC còn lại theo đóng góp. Không bảo đảm hoàn đủ vốn; nhận hoàn bằng thao tác riêng.`,
                  'Dashboard mô phỏng không có thao tác đảo ngược chấm dứt; không yêu cầu chữ ký ví thật.'
                ]
          }
          confirmLabel={
            confirmAction.type === 'OPEN_VOTING'
              ? 'Xác nhận mở biểu quyết mô phỏng'
              : confirmAction.type === 'RELEASE_FUNDS'
              ? 'Xác nhận giải ngân mô phỏng'
              : 'Tôi hiểu và xác nhận chấm dứt dự án'
          }
        />
      )}
    </div>
  );
};
