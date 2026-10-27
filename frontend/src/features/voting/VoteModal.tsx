import React, { useState } from 'react';
import { Project, Milestone } from '../../types';
import { useWallet } from '../wallet/WalletContext';
import { useProjects } from '../projects/ProjectContext';
import { useToast } from '../../components/feedback/ToastContext';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { formatUSDC, truncateTxHash, getExplorerUrl } from '../../utils/format';
import { ThumbsUp, ThumbsDown, Vote, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';

interface VoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: Project;
  milestone: Milestone;
}

export const VoteModal: React.FC<VoteModalProps> = ({
  isOpen,
  onClose,
  project,
  milestone
}) => {
  const { wallet } = useWallet();
  const { voteMilestone } = useProjects();
  const { addToast } = useToast();

  const [choice, setChoice] = useState<'APPROVE' | 'REJECT'>('APPROVE');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Voting power is based on user's contribution to this project
  const userVotingPower = project.userContributionUSDC || 0;

  const handleCastVote = () => {
    if (!wallet.isConnected) {
      addToast({
        type: 'warning',
        title: 'Chưa kết nối ví mô phỏng',
        message: 'Vui lòng kết nối ví mô phỏng để thử biểu quyết; không cần chữ ký ví thật.'
      });
      return;
    }

    if (userVotingPower <= 0) {
      addToast({
        type: 'warning',
        title: 'Không có quyền biểu quyết',
        message: 'Bạn cần góp Mock USDC vào dự án này trước khi tham gia thẩm định cột mốc.'
      });
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      const result = voteMilestone(project.id, milestone.id, choice, wallet.address, userVotingPower);
      addToast({
        type: 'success',
        title: `Đã mô phỏng phiếu ${choice === 'APPROVE' ? 'ĐỒNG Ý' : 'TỪ CHỐI'}`,
        message: `Đã ghi trọng số ${userVotingPower} Mock USDC trong dữ liệu demo; không gửi giao dịch blockchain.`,
        txHash: result.txHash
      });
      onClose();
    }, 1200);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Biểu quyết cột mốc mô phỏng"
      description={`Dự án demo: ${project.title}. Phiếu chỉ cập nhật trong trình duyệt, không thay quyết định Reviewer trên Sepolia.`}
      maxWidth="md"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={isSubmitting} className="tl-action tl-action--secondary">
            Hủy
          </Button>
          <Button
            variant={choice === 'APPROVE' ? 'primary' : 'destructive'}
            size="sm"
            onClick={handleCastVote}
            isLoading={isSubmitting}
            disabled={userVotingPower <= 0}
           className="tl-action tl-action--primary">
            Ghi phiếu mô phỏng
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="p-3 bg-slate-50 dark:bg-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-700">
          <span className="text-xs text-slate-400 font-semibold uppercase tracking-wider block mb-1">
            Cột mốc đang thẩm định:
          </span>
          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {milestone.title}
          </h4>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
            Khoản giải ngân minh họa: <strong className="text-teal-600 dark:text-teal-400 font-sans tabular-nums">{formatUSDC(milestone.amountUSDC)} Mock USDC</strong> ({milestone.releasePercentage}%)
          </p>
        </div>

        {/* Voting Power card */}
        <div className="p-3 bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200/60 dark:border-teal-900/40 rounded-xl flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400 block">Quyền trọng biểu quyết của bạn:</span>
            <span className="font-sans tabular-nums text-base font-bold text-teal-800 dark:text-teal-300">
              {userVotingPower} Votes
            </span>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            (Dựa trên {userVotingPower} Mock USDC đã góp)
          </span>
        </div>

        {userVotingPower <= 0 && (
          <div className="flex items-center gap-2 p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-xl text-xs text-amber-800 dark:text-amber-300">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>Chỉ những người đã góp vốn vào dự án này mới có quyền biểu quyết giải ngân.</span>
          </div>
        )}

        {/* Choice Selection */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
            Lựa chọn của bạn:
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setChoice('APPROVE')}
              className={`tl-action tl-action--primary p-3.5 rounded-xl border flex flex-col items-center justify-center gap-2 transition-all ${
                choice === 'APPROVE'
                  ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-200 ring-2 ring-emerald-600'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
              }`}
            >
              <ThumbsUp className="w-5 h-5 text-emerald-600" />
              <span className="text-xs font-bold">ĐỒNG Ý (Approve)</span>
              <span className="text-[11px] text-slate-500 text-center">Chấp thuận trong demo</span>
            </button>

            <button
              type="button"
              onClick={() => setChoice('REJECT')}
              className={`tl-action tl-action--primary p-3.5 rounded-xl border flex flex-col items-center justify-center gap-2 transition-all ${
                choice === 'REJECT'
                  ? 'border-rose-600 bg-rose-50 dark:bg-rose-950/50 text-rose-900 dark:text-rose-200 ring-2 ring-rose-600'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
              }`}
            >
              <ThumbsDown className="w-5 h-5 text-rose-600" />
              <span className="text-xs font-bold">TỪ CHỐI (Reject)</span>
              <span className="text-[11px] text-slate-500 text-center">Yêu cầu hoàn thiện lại</span>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
