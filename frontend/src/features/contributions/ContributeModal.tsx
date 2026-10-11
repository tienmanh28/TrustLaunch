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
    ? `Số tiền tối thiểu là ${formatUSDC(project.minContributionUSDC)} USDC.`
    : numericAmount > project.maxContributionUSDC
      ? `Số tiền tối đa là ${formatUSDC(project.maxContributionUSDC)} USDC.`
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
        title: 'Approve Mock USDC thành công',
        message: 'Hợp đồng Escrow đã được cấp quyền chuyển Mock USDC từ ví của bạn.'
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
            title: 'Góp vốn Escrow thành công!',
            message: `Đã khóa ${numericAmount} Mock USDC vào hợp đồng ký quỹ của dự án ${project.title}.`,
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
      title={`Góp vốn vào ${project.title}`}
      description="Tiền góp được khóa trong Smart Contract Escrow trên Sepolia và giải ngân theo từng cột mốc."
      maxWidth="lg"
    >
      <div className="space-y-5">
        {/* Testnet Warning notice */}
        <div className="flex items-start gap-2.5 p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-xl text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
          <div>
            <strong>Lưu ý Testnet:</strong> Giao dịch sử dụng Mock USDC (token thử nghiệm) trên mạng Ethereum Sepolia. Bạn có thể nhận miễn phí tại Faucet.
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
                  {project.minContributionUSDC} – {project.maxContributionUSDC} USDC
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
                  {numericAmount} Votes (1 USDC = 1 Vote)
                </span>
              </div>
              <div className="flex justify-between">
                <span>Cơ chế bảo vệ ký quỹ:</span>
                <span className="text-slate-700 dark:text-slate-200 font-medium">
                  Hoàn tiền tự động nếu milestone bị reject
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
                  {isApproved ? '✓ Đã Approve' : '1. Approve USDC'}
                </Button>

                <Button
                  variant="primary"
                  onClick={handleConfirmContribute}
                  disabled={!isApproved || Boolean(amountError)}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                 className="tl-action tl-action--primary">
                  2. Xác nhận Góp vốn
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
              Chưa kết nối ví Web3
            </h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Vui lòng kết nối ví thử nghiệm Sepolia để tương tác với hợp đồng ký quỹ Escrow của dự án.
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
              Smart contract của TrustLaunch chỉ hoạt động trên mạng <strong>Ethereum Sepolia Testnet</strong>. Bạn hiện đang ở mạng khác.
            </p>
            <Button variant="primary" onClick={() => { switchNetwork('Sepolia'); setTxState('IDLE'); }} className="tl-action tl-action--primary">
              Chuyển sang mạng Sepolia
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
              Số dư hiện tại của bạn là {formatUSDC(wallet.balanceUSDC)} Mock USDC, không đủ để thực hiện khoản góp {numericAmount} USDC.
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
              Đang chờ xác nhận từ ví...
            </h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Vui lòng kiểm tra ứng dụng ví của bạn (MetaMask, Coinbase Wallet) để ký xác nhận lệnh chuyển {numericAmount} Mock USDC vào hợp đồng Escrow.
            </p>
          </div>
        )}

        {/* State: USER_REJECTED */}
        {currentState === 'USER_REJECTED' && (
          <div className="text-center py-6 space-y-3">
            <XCircle className="w-10 h-10 text-rose-500 mx-auto" />
            <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Người dùng đã từ chối giao dịch
            </h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Giao dịch đã bị hủy bỏ bởi người dùng trong ví. Không có Mock USDC nào bị trừ.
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
              Giao dịch đang được khai thác on-chain (Pending)
            </h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto font-sans tabular-nums">
              Chờ khối xác nhận trên Sepolia Testnet... Vui lòng không đóng cửa sổ.
            </p>
          </div>
        )}

        {/* State: CONFIRMED */}
        {currentState === 'CONFIRMED' && (
          <div className="text-center py-6 space-y-3">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
            <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Đã góp vốn thành công!
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 max-w-sm mx-auto">
              Khoản đóng góp {numericAmount} Mock USDC đã được chuyển an toàn vào Smart Contract Escrow của dự án. Bạn đã nhận được quyền biểu quyết tương ứng.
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
              Giao dịch bị Reverted on-chain
            </h4>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Smart contract đã từ chối thực thi (Reverted). Nguyên nhân có thể do chiến dịch đã đạt mục tiêu hoặc thời gian gọi vốn đã kết thúc.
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
