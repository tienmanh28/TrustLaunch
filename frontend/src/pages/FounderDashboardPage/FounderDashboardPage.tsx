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
        title: 'Bằng chứng nghiệm thu đã lưu on-chain',
        message: `Đã cập nhật proof of delivery cho cột mốc ${proofModalMilestone.order}.`,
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
          title: 'Đã mở phiên biểu quyết cộng đồng',
          message: `Cột mốc #${confirmAction.milestone.order} đã mở cổng thẩm định trong 7 ngày tới.`,
          txHash: res.txHash
        });
      } else if (confirmAction.type === 'RELEASE_FUNDS' && confirmAction.milestone) {
        const res = releaseMilestoneFunds(project.id, confirmAction.milestone.id);
        addUSDC(confirmAction.milestone.amountUSDC);
        addToast({
          type: 'success',
          title: 'Giải ngân thành công!',
          message: `Smart contract đã chuyển ${formatUSDC(confirmAction.milestone.amountUSDC)} Mock USDC về ví Founder.`,
          txHash: res.txHash
        });
      } else if (confirmAction.type === 'TERMINATE') {
        const res = terminateProject(project.id, 'Founder chủ động chấm dứt do điều chỉnh chiến lược.');
        addToast({
          type: 'warning',
          title: 'Chiến dịch đã chấm dứt',
          message: 'Toàn bộ số Mock USDC còn lại trong Escrow đã mở cho người góp vốn rút hoàn tiền.',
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
        <Link
          to={`/projects/${project.id}`}
          className="tl-action tl-action--inline tl-link tl-link--inline inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Xem giao diện người góp vốn của dự án này</span>
        </Link>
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
              Quản lý lộ trình cột mốc, nộp chứng cứ nghiệm thu, kích hoạt biểu quyết và yêu cầu giải ngân từ Smart Contract Escrow trên Sepolia.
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
              {formatUSDC(project.totalRaisedUSDC)} USDC
            </span>
          </div>

          <div>
            <span className="text-xs text-slate-400 block">Đã giải ngân về ví:</span>
            <span className="font-sans tabular-nums text-xl font-bold text-emerald-600">
              {formatUSDC(project.totalReleasedUSDC)} USDC
            </span>
          </div>

          <div>
            <span className="text-xs text-slate-400 block">Còn khóa trong Escrow:</span>
            <span className="font-sans tabular-nums text-xl font-bold text-teal-700 dark:text-teal-300">
              {formatUSDC(project.escrowBalanceUSDC)} USDC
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
                      {formatUSDC(ms.amountUSDC)} USDC ({ms.releasePercentage}%)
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
                      <span className="text-emerald-600 font-semibold flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Đã giải ngân {formatUSDC(ms.amountUSDC)} Mock USDC thành công vào ví Founder</span>
                      </span>
                    )}
                    {ms.status === 'VOTING' && (
                      <span className="text-amber-600 font-semibold flex items-center gap-1">
                        <Clock className="w-4 h-4" />
                        <span>Đang trong thời gian cộng đồng bỏ phiếu thẩm định (7 ngày)</span>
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
                        Yêu cầu giải ngân ({formatUSDC(ms.amountUSDC)} USDC)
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
                Lưu & Ký bằng chứng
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
              ? `Mở phiên biểu quyết Cột mốc #${confirmAction.milestone?.order}`
              : confirmAction.type === 'RELEASE_FUNDS'
              ? `Yêu cầu giải ngân ${formatUSDC(confirmAction.milestone?.amountUSDC || 0)} Mock USDC`
              : 'Chấm dứt chiến dịch gọi vốn (Emergency Terminate)'
          }
          consequences={
            confirmAction.type === 'OPEN_VOTING'
              ? [
                  'Trạng thái cột mốc sẽ chuyển sang "Đang biểu quyết" (VOTING) trong 7 ngày tới.',
                  'Tất cả các ví đã đóng góp sẽ nhận được quyền biểu quyết tương ứng với số Mock USDC đã góp.',
                  'Trong thời gian này, bằng chứng nghiệm thu không thể bị sửa đổi trái phép on-chain.'
                ]
              : confirmAction.type === 'RELEASE_FUNDS'
              ? [
                  `Hợp đồng ký quỹ Escrow sẽ chuyển chính xác ${formatUSDC(confirmAction.milestone?.amountUSDC || 0)} Mock USDC vào ví Founder (${truncateAddress(wallet.address, 6, 4)}).`,
                  'Trạng thái cột mốc chuyển thành "Đã giải ngân" (RELEASED) vĩnh viễn.',
                  'Khoản giải ngân này không thể bị thu hồi sau khi đã ký.'
                ]
              : [
                  'Toàn bộ hoạt động gọi vốn và các cột mốc chưa hoàn thành sẽ bị dừng vĩnh viễn.',
                  `Toàn bộ số tiền ${formatUSDC(project.escrowBalanceUSDC)} Mock USDC còn lại trong Escrow sẽ được phân bổ cho những người góp vốn rút hoàn tiền.`,
                  'Hành động này KHÔNG THỂ đảo ngược sau khi ký xác nhận trên Sepolia Testnet.'
                ]
          }
          confirmLabel={
            confirmAction.type === 'OPEN_VOTING'
              ? 'Xác nhận mở biểu quyết'
              : confirmAction.type === 'RELEASE_FUNDS'
              ? 'Xác nhận giải ngân về ví'
              : 'Tôi hiểu và xác nhận chấm dứt dự án'
          }
        />
      )}
    </div>
  );
};
