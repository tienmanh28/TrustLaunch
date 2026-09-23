import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useWallet } from '../../features/wallet/WalletContext';
import { useProjects } from '../../features/projects/ProjectContext';
import { useToast } from '../../components/feedback/ToastContext';
import { Tabs } from '../../components/ui/Tabs';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ProgressBar } from '../../components/ui/ProgressBar';
import { ConfirmationDialog } from '../../components/ui/ConfirmationDialog';
import { formatUSDC, truncateAddress, truncateTxHash, getExplorerUrl } from '../../utils/format';
import { 
  Coins, 
  FolderCheck, 
  Vote, 
  RotateCcw, 
  ExternalLink, 
  ArrowRight, 
  CheckCircle2, 
  ThumbsUp, 
  ThumbsDown,
  Clock,
  AlertCircle
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const { wallet, addUSDC } = useWallet();
  const { projects, userVotes, userRefunds, claimRefund } = useProjects();
  const { addToast } = useToast();

  const [activeTab, setActiveTab] = useState('contributions');
  const [selectedRefundProjectId, setSelectedRefundProjectId] = useState<string | null>(null);
  const [isClaiming, setIsClaiming] = useState(false);

  // Derive user contributed projects
  const myContributedProjects = projects.filter(p => (p.userContributionUSDC || 0) > 0);
  const totalContributedUSDC = myContributedProjects.reduce((sum, p) => sum + (p.userContributionUSDC || 0), 0);
  const totalRefundableUSDC = userRefunds
    .filter(r => r.status === 'AVAILABLE')
    .reduce((sum, r) => sum + r.eligibleRefundUSDC, 0);

  const tabsList = [
    { id: 'contributions', label: 'Dự án đã góp', count: myContributedProjects.length },
    { id: 'votes', label: 'Biểu quyết của tôi', count: userVotes.length },
    { id: 'refunds', label: 'Hoàn tiền (Refunds)', count: userRefunds.filter(r => r.status === 'AVAILABLE').length },
    { id: 'transactions', label: 'Lịch sử giao dịch' }
  ];

  const handleOpenRefundDialog = (projectId: string) => {
    setSelectedRefundProjectId(projectId);
  };

  const handleConfirmRefund = () => {
    if (!selectedRefundProjectId) return;
    setIsClaiming(true);

    setTimeout(() => {
      setIsClaiming(false);
      const res = claimRefund(selectedRefundProjectId, wallet.address);
      if (res.success) {
        addUSDC(res.amount);
        addToast({
          type: 'success',
          title: 'Rút hoàn tiền Escrow thành công!',
          message: `Đã hoàn lại ${res.amount} Mock USDC về ví của bạn từ hợp đồng ký quỹ.`,
          txHash: res.txHash
        });
      }
      setSelectedRefundProjectId(null);
    }, 1500);
  };

  const selectedRefundRecord = userRefunds.find(r => r.projectId === selectedRefundProjectId);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
            Bảng điều khiển cá nhân (Contributor Dashboard)
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Theo dõi danh mục đóng góp, quyền biểu quyết và phần tiền đủ điều kiện hoàn trả.
          </p>
        </div>

        {/* User wallet indicator */}
        <div className="flex items-center gap-2 text-xs font-mono bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 shadow-xs">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span className="text-slate-600 dark:text-slate-400">Ví:</span>
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            {truncateAddress(wallet.address, 6, 4)}
          </span>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Contributed */}
        <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Tổng tiền đã góp</span>
            <Coins className="w-4 h-4 text-teal-600" />
          </div>
          <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {formatUSDC(totalContributedUSDC)}
          </p>
          <span className="text-[11px] text-slate-400">Mock USDC đã khóa</span>
        </div>

        {/* Projects Supported */}
        <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Dự án đã tham gia</span>
            <FolderCheck className="w-4 h-4 text-blue-600" />
          </div>
          <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {myContributedProjects.length}
          </p>
          <span className="text-[11px] text-slate-400">Chiến dịch Escrow</span>
        </div>

        {/* Total Votes Cast */}
        <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Lượt biểu quyết</span>
            <Vote className="w-4 h-4 text-amber-600" />
          </div>
          <p className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {userVotes.length}
          </p>
          <span className="text-[11px] text-slate-400">Đã tham gia thẩm định</span>
        </div>

        {/* Eligible Refund */}
        <div className="p-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-xs font-medium">Tiền đủ điều kiện Refund</span>
            <RotateCcw className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="font-mono text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatUSDC(totalRefundableUSDC)}
          </p>
          <span className="text-[11px] text-slate-400">Mock USDC có thể rút ngay</span>
        </div>
      </div>

      {/* Tabs Zone */}
      <div className="space-y-6">
        <Tabs tabs={tabsList} activeTab={activeTab} onChange={setActiveTab} />

        {/* Tab 1: My Contributed Projects */}
        {activeTab === 'contributions' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-xs">
            {myContributedProjects.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                <p>Bạn chưa góp vốn vào chiến dịch nào.</p>
                <Link to="/explore" className="mt-3 inline-block">
                  <Button variant="primary" size="sm">Khám phá dự án</Button>
                </Link>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {myContributedProjects.map(proj => {
                  const percentage = Math.round((proj.totalRaisedUSDC / Math.max(1, proj.fundingGoalUSDC)) * 100);
                  return (
                    <div key={proj.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                      <div className="space-y-1.5 flex-1">
                        <div className="flex items-center gap-2">
                          <Link to={`/projects/${proj.id}`} className="text-sm font-bold text-slate-900 dark:text-slate-100 hover:text-teal-600">
                            {proj.title}
                          </Link>
                          <StatusBadge status={proj.status} size="sm" />
                        </div>
                        <p className="text-xs text-slate-500 line-clamp-1">{proj.tagline}</p>
                        <div className="flex items-center gap-4 text-xs text-slate-400 pt-1">
                          <span>Khoản góp của bạn: <strong className="font-mono text-teal-700 dark:text-teal-400">{formatUSDC(proj.userContributionUSDC || 0)} Mock USDC</strong></span>
                          <span>·</span>
                          <span>Tiến độ tổng: <strong className="font-mono text-slate-700 dark:text-slate-300">{percentage}%</strong></span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <Link to={`/projects/${proj.id}`}>
                          <Button variant="outline" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                            Chi tiết Escrow
                          </Button>
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: My Votes */}
        {activeTab === 'votes' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-xs">
            {userVotes.length === 0 ? (
              <div className="p-12 text-center text-slate-500">
                <p>Bạn chưa tham gia biểu quyết cột mốc nào.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {userVotes.map((vote, idx) => (
                  <div key={idx} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Link to={`/projects/${vote.projectId}`} className="font-bold text-slate-900 dark:text-slate-100 hover:underline">
                          {vote.projectTitle}
                        </Link>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600 dark:text-slate-300">{vote.milestoneTitle}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`font-semibold inline-flex items-center gap-1 ${
                          vote.choice === 'APPROVE' ? 'text-emerald-600' : 'text-rose-600'
                        }`}>
                          {vote.choice === 'APPROVE' ? <ThumbsUp className="w-3 h-3" /> : <ThumbsDown className="w-3 h-3" />}
                          <span>{vote.choice === 'APPROVE' ? 'ĐỒNG Ý (Approve)' : 'TỪ CHỐI (Reject)'}</span>
                        </span>
                        <span>Trọng số: <strong className="font-mono text-slate-700 dark:text-slate-300">{vote.votingWeightUSDC} Votes</strong></span>
                      </div>
                    </div>

                    <div className="flex sm:flex-col sm:items-end justify-between font-mono text-[11px] text-slate-400">
                      <span>{vote.timestamp}</span>
                      <a
                        href={getExplorerUrl(vote.txHash, 'tx')}
                        target="_blank"
                        rel="noreferrer"
                        className="text-teal-600 hover:underline flex items-center gap-0.5"
                      >
                        <span>Demo Tx: {truncateTxHash(vote.txHash)}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Refunds */}
        {activeTab === 'refunds' && (
          <div className="space-y-4">
            <div className="p-4 bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200/60 dark:border-teal-900/40 rounded-xl text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <strong>Cơ chế hoàn trả ký quỹ (Escrow Refund):</strong> Khi một dự án bị chấm dứt hoặc cột mốc không được thông qua, số tiền còn lại chưa giải ngân trong smart contract được bảo toàn và phân chia hoàn trả cho người góp vốn theo đúng tỷ lệ đóng góp ban đầu.
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-xs divide-y divide-slate-100 dark:divide-slate-800">
              {userRefunds.length === 0 ? (
                <div className="p-12 text-center text-slate-500">
                  <p>Không có khoản hoàn tiền nào cần xử lý.</p>
                </div>
              ) : (
                userRefunds.map((ref, idx) => (
                  <div key={idx} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-900 dark:text-slate-100">{ref.projectTitle}</span>
                        <span className={`text-[11px] px-2 py-0.5 rounded font-medium ${
                          ref.status === 'AVAILABLE'
                            ? 'bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                        }`}>
                          {ref.status === 'AVAILABLE' ? 'Khả dụng rút ngay' : 'Đã rút về ví'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">{ref.reason}</p>
                      <div className="text-xs font-mono pt-1 text-slate-700 dark:text-slate-300">
                        Số tiền hoàn trả: <strong className="text-base text-emerald-600">{formatUSDC(ref.eligibleRefundUSDC)} Mock USDC</strong>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {ref.status === 'AVAILABLE' ? (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleOpenRefundDialog(ref.projectId)}
                          leftIcon={<RotateCcw className="w-4 h-4" />}
                        >
                          Rút tiền hoàn trả
                        </Button>
                      ) : (
                        ref.claimTxHash && (
                          <a
                            href={getExplorerUrl(ref.claimTxHash, 'tx')}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-mono text-teal-600 hover:underline flex items-center gap-1"
                          >
                            <span>Demo Tx đã nhận: {truncateTxHash(ref.claimTxHash)}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Tab 4: Wallet Transaction History */}
        {activeTab === 'transactions' && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-xs divide-y divide-slate-100 dark:divide-slate-800">
            {[
              {
                type: 'Góp vốn (Deposit to Escrow)',
                project: 'OpenTrace Protocol',
                amount: '- 500 USDC',
                status: 'CONFIRMED',
                time: '2 ngày trước',
                tx: '0x88f4a13d7890b345ef12c3498bfe1234907a1b2c3d4e5f6a7b8c9d0e1f2a3b4c'
              },
              {
                type: 'Biểu quyết cột mốc (Vote Cast)',
                project: 'ZeroKnowledge Identity (ZK-ID)',
                amount: '300 Votes',
                status: 'CONFIRMED',
                time: '1 ngày trước',
                tx: '0x99a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1'
              },
              {
                type: 'Rút hoàn tiền (Claim Refund)',
                project: 'DeFi Micro-Lending Hub',
                amount: '+ 300 USDC',
                status: 'CONFIRMED',
                time: 'Vừa xong',
                tx: '0x33b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4'
              }
            ].map((tx, idx) => (
              <div key={idx} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 dark:text-slate-100">{tx.type}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-teal-600 dark:text-teal-400 font-medium">{tx.project}</span>
                  </div>
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">{tx.amount}</span>
                </div>

                <div className="flex sm:flex-col sm:items-end justify-between font-mono text-[11px] text-slate-400">
                  <span className="text-emerald-600 font-semibold">{tx.status}</span>
                  <a
                    href={getExplorerUrl(tx.tx, 'tx')}
                    target="_blank"
                    rel="noreferrer"
                    className="text-teal-600 hover:underline flex items-center gap-0.5"
                  >
                    <span>Demo Tx: {truncateTxHash(tx.tx)}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Refund Confirmation Dialog with explicit consequences */}
      <ConfirmationDialog
        isOpen={Boolean(selectedRefundProjectId)}
        onClose={() => setSelectedRefundProjectId(null)}
        onConfirm={handleConfirmRefund}
        title="Xác nhận rút tiền hoàn trả từ Escrow"
        isLoading={isClaiming}
        consequences={[
          `Số tiền hoàn trả ${formatUSDC(selectedRefundRecord?.eligibleRefundUSDC || 0)} Mock USDC sẽ được hợp đồng chuyển trực tiếp về địa chỉ ví của bạn (${truncateAddress(wallet.address, 6, 4)}).`,
          'Quyền biểu quyết gắn liền với phần vốn rút này trong dự án sẽ bị hủy bỏ vĩnh viễn.',
          'Giao dịch được ghi nhận bất biến trên mạng Sepolia Testnet.'
        ]}
        confirmLabel="Xác nhận ký lệnh rút hoàn tiền"
      />
    </div>
  );
};
