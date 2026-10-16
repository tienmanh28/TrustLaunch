import {ActionIcon} from '../../components/ui/ActionIcon';
import React, { useState } from 'react';
import { Project, ContributionTxState } from '../../types';
import { useWallet } from '../wallet/WalletContext';
import { useProjects } from '../projects/ProjectContext';
import { useToast } from '../../components/feedback/ToastContext';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { formatUSDC } from '../../utils/format';
import {
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  Coins,
  ArrowRight,
  RefreshCw,
  ExternalLink
} from 'lucide-react';

interface ContributeModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: Project;
}

export const ContributeModal: React.FC<ContributeModalProps> = ({
  isOpen,
  onClose,
  project
}) => {
  const { wallet, connectWallet, switchNetwork, claimFaucetUSDC, deductUSDC } = useWallet();
  const { contributeToProject } = useProjects();
  const { addToast } = useToast();

  const [amountInput, setAmountInput] = useState<string>('200');
  const [isApproved, setIsApproved] = useState<boolean>(false);
  const [isApproving, setIsApproving] = useState<boolean>(false);
  const [txState, setTxState] = useState<ContributionTxState>('IDLE');
  const [txHash, setTxHash] = useState<string>('');

  const numericAmount = parseFloat(amountInput) || 0;
  const amountError = numericAmount < project.minContributionUSDC
    ? `Số tiền tối thiểu là ${formatUSDC(project.minContributionUSDC)} Mock USDC.`
    : numericAmount > project.maxContributionUSDC
      ? `Số tiền tối đa là ${formatUSDC(project.maxContributionUSDC)} Mock USDC.`
      : numericAmount > wallet.balanceUSDC
        ? 'Số dư Mock USDC không đủ.'
        : '';

  // Determine current active effective state based on real environment or manual testing override
  const getComputedState = (): ContributionTxState => {
    if (txState !== 'IDLE') return txState;
    if (!wallet.isConnected) return 'NO_WALLET';
    if (!wallet.isCorrectNetwork) return 'WRONG_NETWORK';
    if (wallet.balanceUSDC < numericAmount || numericAmount <= 0) return 'INSUFFICIENT_BALANCE';
    return 'IDLE';
  };

  const currentState = getComputedState();

  const handleMax = () => {
    const maxAvailable = Math.min(wallet.balanceUSDC, project.maxContributionUSDC);
    setAmountInput(String(maxAvailable));
  };

  const handleApprove = () => {
    if (amountError) return;
    setIsApproving(true);
    setTimeout(() => {
      setIsApproving(false);
      setIsApproved(true);
      addToast({
        type: 'success',
        title: 'Đã mô phỏng cấp quyền Mock USDC',
        message: 'Demo ghi nhận bước cấp quyền; không cấp allowance cho hợp đồng hoặc ví thật.'
      });
    }, 1200);
  };

  const handleConfirmContribute = () => {
    if (amountError || !isApproved) return;
    // Transition to AWAITING_SIGNATURE
    setTxState('AWAITING_SIGNATURE');

    setTimeout(() => {
      // Transition to PENDING
      setTxState('PENDING');

      setTimeout(() => {
        // Execute deduction and add contribution
        const success = deductUSDC(numericAmount);
        if (success) {
          const result = contributeToProject(project.id, numericAmount, wallet.address);
          setTxHash(result.txHash);
          setTxState('CONFIRMED');
          addToast({
            type: 'success',
            title: 'Đã góp vốn mô phỏng!',
            message: `Demo ghi khoản góp ${numericAmount} Mock USDC cho dự án ${project.title}; không chuyển token trên Sepolia.`,
            txHash: result.txHash
          });
        } else {
          setTxState('REVERTED');
        }
      }, 2000);
    }, 1500);
  };

  const resetModal = () => {
    setTxState('IDLE');
    setTxHash('');
    setIsApproved(false);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={resetModal}
      title={`Góp vốn mô phỏng vào ${project.title}`}
      description="Thử quy trình góp vốn bằng dữ liệu trong trình duyệt; không ký hoặc gửi giao dịch blockchain."
      maxWidth="lg"
    >
      <div className="space-y-5">
        {/* Testnet Warning notice */}
        <div className="flex items-start gap-2.5 p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-xl text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
          <div>
            <strong>Demo mô phỏng:</strong> Số dư Mock USDC và các trạng thái bên dưới chỉ minh họa trong trình duyệt; không kết nối ví thật hoặc chuyển token.
          </div>
        </div>

        {/* State Simulator (Required to test all 8 states) */}
        <div className="p-3 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              Bộ chuyển đổi Demo State (Kiểm thử UI):
            </span>
            <button
              onClick={() => setTxState('IDLE')}
              className="tl-action tl-action--secondary text-[11px] text-teal-600 flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Reset Tự động</span>
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['NO_WALLET', 'Chưa kết nối'],
                ['WRONG_NETWORK', 'Sai mạng'],
                ['INSUFFICIENT_BALANCE', 'Thiếu số dư'],
                ['AWAITING_SIGNATURE', 'Chờ ký'],
                ['USER_REJECTED', 'Từ chối ký'],
                ['PENDING', 'Pending'],
                ['CONFIRMED', 'Confirmed'],
                ['REVERTED', 'Reverted']
              ] as const
            ).map(([stateKey, label]) => (
              <button
                key={stateKey}
                onClick={() => setTxState(stateKey)}
                className={`tl-action tl-action--primary px-2 py-1 text-[11px] rounded-md font-medium transition-colors ${
                  currentState === stateKey
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Render Form or Transaction State Views */}
        {currentState === 'IDLE' && (
          <div className="space-y-4">
            {/* Balance and Limits info */}
            <div className="grid grid-cols-2 gap-3 p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200/60 dark:border-slate-700">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400">Số dư khả dụng:</span>
                <p className="font-sans text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatUSDC(wallet.balanceUSDC)} Mock USDC
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs text-slate-500 dark:text-slate-400">Giới hạn đóng góp:</span>
                <p className="font-sans text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {project.minContributionUSDC} – {project.maxContributionUSDC} Mock USDC
                </p>
              </div>
            </div>

            {/* Input with Max button */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                  Số lượng Mock USDC muốn góp:
                </label>
                <button
                  type="button"
                  onClick={handleMax}
                  className="tl-action tl-action--secondary text-xs font-semibold text-teal-600 hover:text-teal-700"
                >
                  Tối đa (Max)
                </button>
              </div>
              <div className="relative">
                <Input
                  type="number"
                  min={project.minContributionUSDC}
                  max={project.maxContributionUSDC}
                  value={amountInput}
                  onChange={e => setAmountInput(e.target.value)}
                  placeholder="Nhập số tiền..."
                  className="font-sans tabular-nums text-base font-semibold pr-16"
                  rightAddon={<span className="text-xs font-sans tabular-nums text-slate-400 font-bold">USDC</span>}
                  errorMessage={amountError || undefined}
                />
              </div>
            </div>

            {/* Estimated voting power / refund share */}
            <div className="p-3 bg-teal-50/50 dark:bg-teal-950/20 border border-teal-200/50 dark:border-teal-900/40 rounded-xl space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <div className="flex justify-between">
                <span>Quyền biểu quyết milestone dự kiến:</span>
                <span className="font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                  {numericAmount} Votes (1 Mock USDC = 1 phiếu demo)
                </span>
              </div>
              <div className="flex justify-between">
                <span>Cơ chế bảo vệ ký quỹ:</span>
                <span className="text-slate-700 dark:text-slate-200 font-medium">
                  Nhận khoản hoàn bằng thao tác riêng khi demo mở hoàn tiền
                </span>
              </div>
            </div>

            {/* Allowance & Submit Buttons */}
            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs px-1 text-slate-500">
                <span>Trạng thái Allowance:</span>
                <span className={isApproved ? 'text-emerald-600 font-semibold' : 'text-amber-600'}>
                  {isApproved ? '✓ Đã cấp quyền (Approved)' : 'Chưa cấp quyền (Cần Approve)'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant={isApproved ? 'subtle' : 'outline'}
                  onClick={handleApprove}
                  isLoading={isApproving}
                  disabled={isApproved || Boolean(amountError)}
                 className="tl-action tl-action--primary">
                  {isApproved ? '✓ Đã Approve' : '1. Mô phỏng cấp quyền'}
                </Button>

                <Button
                  variant="primary"
                  onClick={handleConfirmContribute}
                  disabled={!isApproved || Boolean(amountError)}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                 className="tl-action tl-action--primary">
                  2. Xác nhận góp vốn mô phỏng
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* State: NO_WALLET */}
        {currentState === 'NO_WALLET' && (
          <div className="text-center py-6 space-y-3">
            <Coins className="w-10 h-10 text-slate-400 mx-auto" />
            <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Chưa kết nối ví mô phỏng
            </h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Kết nối ví mô phỏng để thử quy trình góp vốn; không yêu cầu quyền truy cập ví thật.
            </p>
            <Button variant="primary" onClick={() => { connectWallet(); setTxState('IDLE'); }} className="tl-action tl-action--wallet">
              Kết nối ví ngay
            </Button>
          </div>
        )}

        {/* State: WRONG_NETWORK */}
        {currentState === 'WRONG_NETWORK' && (
          <div className="text-center py-6 space-y-3">
            <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
            <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Mạng lưới không tương thích
            </h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Nhãn mạng của ví mô phỏng cần là <strong>Sepolia</strong> để tiếp tục demo. Thao tác này không chuyển mạng ví thật.
            </p>
            <Button variant="primary" onClick={() => { switchNetwork('Sepolia'); setTxState('IDLE'); }} className="tl-action tl-action--primary">
              Chọn nhãn Sepolia cho demo
            </Button>
          </div>
        )}

        {/* State: INSUFFICIENT_BALANCE */}
        {currentState === 'INSUFFICIENT_BALANCE' && (
          <div className="text-center py-6 space-y-3">
            <XCircle className="w-10 h-10 text-rose-500 mx-auto" />
            <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Không đủ số dư Mock USDC
            </h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Số dư hiện tại của bạn là {formatUSDC(wallet.balanceUSDC)} Mock USDC, không đủ để thực hiện khoản góp {numericAmount} Mock USDC.
            </p>
            <Button variant="primary" onClick={() => { claimFaucetUSDC(1000); setTxState('IDLE'); }} className="tl-action tl-action--primary">
              Nhận thêm 1,000 Mock USDC (Faucet)
            </Button>
          </div>
        )}

        {/* State: AWAITING_SIGNATURE */}
        {currentState === 'AWAITING_SIGNATURE' && (
          <div className="text-center py-8 space-y-3">
            <div className="w-12 h-12 rounded-full border-4 border-teal-200 border-t-teal-600 animate-spin mx-auto" />
            <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Đang mô phỏng bước xác nhận...
            </h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Demo minh họa bước xác nhận khoản góp {numericAmount} Mock USDC. Không mở ứng dụng ví hoặc yêu cầu chữ ký thật.
            </p>
          </div>
        )}

        {/* State: USER_REJECTED */}
        {currentState === 'USER_REJECTED' && (
          <div className="text-center py-6 space-y-3">
            <XCircle className="w-10 h-10 text-rose-500 mx-auto" />
            <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Trạng thái từ chối mô phỏng
            </h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Đây là trạng thái minh họa khi hủy xác nhận; chọn trạng thái này không thực hiện thao tác ví thật.
            </p>
            <Button variant="outline" onClick={() => setTxState('IDLE')} className="tl-action tl-action--utility tl-action--refresh"><ActionIcon kind="refresh"/>
              Thử lại
            </Button>
          </div>
        )}

        {/* State: PENDING */}
        {currentState === 'PENDING' && (
          <div className="text-center py-8 space-y-3">
            <Clock className="w-12 h-12 text-teal-600 animate-pulse mx-auto" />
            <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Đang xử lý mô phỏng (Pending)
            </h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto font-sans tabular-nums">
              Bộ đếm thời gian minh họa bước chờ; không chờ khối hoặc biên nhận Sepolia.
            </p>
          </div>
        )}

        {/* State: CONFIRMED */}
        {currentState === 'CONFIRMED' && (
          <div className="text-center py-6 space-y-3">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
            <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Trạng thái góp vốn mô phỏng (Confirmed)
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 max-w-sm mx-auto">
              Khi quy trình demo hoàn tất, khoản góp {numericAmount} Mock USDC cập nhật dữ liệu dự án và ví mô phỏng. Chọn trạng thái minh họa này không tự thực hiện góp vốn; không có token thật được chuyển.
            </p>
            {txHash && (
              <div className="pt-2 text-xs font-mono text-teal-700 dark:text-teal-400">
                <span className="inline-flex items-center gap-1">
                  Demo Tx: {txHash.slice(0, 10)}...{txHash.slice(-6)} · không on-chain
                </span>
              </div>
            )}
            <div className="pt-2">
              <Button variant="secondary" onClick={resetModal} className="tl-action tl-action--secondary">
                Hoàn tất & Đóng
              </Button>
            </div>
          </div>
        )}

        {/* State: REVERTED */}
        {currentState === 'REVERTED' && (
          <div className="text-center py-6 space-y-3">
            <XCircle className="w-12 h-12 text-rose-500 mx-auto" />
            <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Trạng thái thất bại mô phỏng (Reverted)
            </h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Đây là trạng thái minh họa khi quy trình không hoàn tất; không có giao dịch blockchain bị revert.
            </p>
            <Button variant="outline" onClick={() => setTxState('IDLE')} className="tl-action tl-action--secondary">
              Quay lại thử lại
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
};
