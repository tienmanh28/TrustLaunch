import {isBeginnerPath} from '../../features/beginner/policy';
import {useGuidedMode} from '../../features/guided/GuidedMode';
import {useBoundedPopover} from './useBoundedPopover';
import {ThemeToggle} from '../../features/theme/ThemeToggle';
import {HeaderPopover, HeaderPopoverGroup} from './HeaderPopovers';
import {isOwnerReview} from '../../app/presentation';
import {WalletAvatar} from '../ui/WalletAvatar';
import {OnchainWalletControl} from '../../features/wallet/OnchainWalletControl';
import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useWallet } from '../../features/wallet/WalletContext';
import { useToast } from '../feedback/ToastContext';
import { truncateAddress, formatUSDC, copyToClipboard } from '../../utils/format';
import { Button } from '../ui/Button';
import {ANVIL_CHAIN_ID, chainLabel, configuredChainId, readRegistryConfig} from '../../blockchain/config';
import {
  Wallet,
  ChevronDown,
  Copy,
  ExternalLink,
  LogOut,
  RefreshCw,
  FlaskConical,
  Coins,
  Check
} from 'lucide-react';

/** Published website mode label; the page notice repeats it with details. */
export function siteModeLabel(pathname: string) {
  if (pathname === '/sepolia' || pathname.startsWith('/sepolia/') || pathname === '/credentials' || pathname === '/phase5' || pathname === '/demo/journey') return 'Dữ liệu Sepolia (chỉ đọc)';
  if (pathname === '/' || isBeginnerPath(pathname)) return 'Mô phỏng';
  if (pathname === '/lab' || pathname === '/research' || pathname.startsWith('/research/')) return 'Phòng thí nghiệm';
  return 'Thử bằng mô phỏng';
}

/** One header for every presentation; an unconfigured presentation never mounts it (PresentationGate). */
export const Header: React.FC = () => {
  const { wallet, connectWallet, disconnectWallet, claimFaucetUSDC, toggleNetworkDemo } = useWallet();
  const { addToast } = useToast();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  useBoundedPopover(dropdownRef, dropdownOpen);
  const location = useLocation();
  const {advanced} = useGuidedMode(), beginner = isBeginnerPath(location.pathname), simulation = beginner && isOwnerReview();
  const isOnchainMode = !isOwnerReview() && (beginner || location.pathname === '/' && !advanced) || location.pathname === '/sepolia' || location.pathname.startsWith('/sepolia/') || isOwnerReview() && location.pathname === '/credentials';
  const chainId = configuredChainId();
  const onchainPath = readRegistryConfig() ? '/sepolia/projects' : '/sepolia';
  const networkLabel = !chainId ? 'Chưa cấu hình' : chainId === 11155111 ? 'Sepolia Testnet' : chainLabel(chainId);
  const onchainLabel = chainId === ANVIL_CHAIN_ID ? 'Anvil local' : 'Sepolia thật';

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {if (event.key === 'Escape' && dropdownRef.current?.querySelector('[role=region]')) {setDropdownOpen(false); dropdownRef.current?.querySelector('button')?.focus();}};
    document.addEventListener('keydown', closeOnEscape);
    document.addEventListener('pointerdown', handleClickOutside);
    return () => {document.removeEventListener('pointerdown', handleClickOutside); document.removeEventListener('keydown', closeOnEscape);};
  }, []);

  // Close wallet dropdown on route change
  useEffect(() => {
    setDropdownOpen(false);
  }, [location.pathname]);

  const handleCopy = async () => {
    const success = await copyToClipboard(wallet.address);
    if (success) {
      setCopied(true);
      addToast({
        type: 'success',
        title: 'Đã sao chép địa chỉ ví',
        message: wallet.address
      });
      setTimeout(() => setCopied(false), 2000);
    } else {
      addToast({type: 'error', title: 'Chưa sao chép được địa chỉ ví', message: 'Clipboard không khả dụng. Hãy chọn và sao chép địa chỉ đầy đủ.'});
    }
  };

  const handleClaimFaucet = () => {
    claimFaucetUSDC(1000);
    addToast({
      type: 'success',
      title: 'Nhận thành công 1.000 Mock USDC',
      message: 'Số dư ví demo đã được cộng thêm 1.000 Mock USDC.'
    });
  };

  return (
    <header className="app-topbar sticky top-0 z-40 w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand Zone */}
        <div className="flex items-center gap-6">
          <Link
            to="/"
            aria-label="TrustLaunch · Trang chủ"
            className="tl-action tl-action--navigation tl-link tl-link--navigation flex items-center gap-2.5 text-slate-900 dark:text-slate-100 focus-visible:ring-2 focus-visible:ring-teal-600 rounded-lg group"
          >
            <img src="/assets/trustlaunch-logo.png" alt="" width={36} height={36} className="w-9 h-9 aspect-square shrink-0 rounded-full overflow-hidden object-cover" />
            <span className="text-base sm:text-xl font-bold tracking-tight">TrustLaunch</span>
          </Link>

        </div>

        {/* Action & Wallet Zone */}
        <HeaderPopoverGroup resetKey={location.pathname} className="topbar-controls flex items-center gap-2 sm:gap-3">
          {isOwnerReview() && <span className="topbar-mode" data-testid="site-mode">{siteModeLabel(location.pathname)}</span>}
          <div className="topbar-network" role="group" aria-label="Mạng ứng dụng đã cấu hình"><span className="ethereum-mark" aria-hidden="true">◆</span><div><strong>{networkLabel}</strong><small>Mạng ứng dụng</small></div></div>
          <HeaderPopover name="testnet-tools" className="testnet-tools"><summary aria-label="Công cụ testnet" className="tl-action tl-action--navigation"><FlaskConical size={16} aria-hidden="true"/><span>Công cụ testnet</span></summary><div className="testnet-tools-menu">
            <p className="topbar-network-inline">Mạng ứng dụng: {networkLabel}</p>
            <Link to={isOnchainMode ? isOwnerReview() ? '/' : '/explore' : onchainPath} className="tl-action tl-action--navigation tl-link tl-link--navigation">{isOnchainMode ? isOwnerReview() ? 'Thử bản mô phỏng' : 'Khám phá demo' : 'Khám phá dự án'}</Link>
            {!isOwnerReview() && <Link to="/activity" className="tl-action tl-action--navigation tl-link tl-link--navigation">Hoạt động demo</Link>}
            {!isOnchainMode && !simulation && wallet.isConnected && <button onClick={handleClaimFaucet} className="tl-action tl-action--secondary">Faucet +1.000 Mock USDC</button>}
            <a href="https://www.alchemy.com/faucets/ethereum-sepolia" target="_blank" rel="noreferrer" className="tl-action tl-action--navigation tl-link tl-link--navigation tl-link--external">Faucet Sepolia ETH ↗</a>
          </div></HeaderPopover>

          <ThemeToggle />

          {/* Wallet Button */}
          {isOnchainMode && <OnchainWalletControl/>}
          {/* The simulation has its own made-up wallets. A second one up here would only confuse. */}
          {!isOnchainMode && !simulation && (!wallet.isConnected ? (
            <Button
              onClick={connectWallet}
              variant="primary"
              size="sm"
              leftIcon={<Wallet className="w-4 h-4" />}
             className="tl-action tl-action--wallet">
              Kết nối ví demo
            </Button>
          ) : (
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setDropdownOpen(prev => !prev)}
                className={`tl-action tl-action--primary topbar-wallet flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium transition-all ${
                  wallet.isCorrectNetwork
                    ? 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700'
                    : 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-300'
                }`}
                aria-expanded={dropdownOpen}
                aria-haspopup="true"
              >
                <div className="flex items-center gap-1.5">
                  <WalletAvatar address={wallet.address}/>
                  <span
                    className={`w-2 h-2 rounded-full ${
                      wallet.isCorrectNetwork ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="whitespace-nowrap">Ví demo <span className="demo-wallet-address font-mono">{truncateAddress(wallet.address, 4, 4)}</span></span>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              </button>

              {/* Wallet Dropdown Menu */}
              {dropdownOpen && (
                <div
                  role="region"
                  aria-label="Thông tin ví demo"
                  className="bounded-header-panel absolute right-0 mt-2 w-72 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl py-2 z-50"
                >
                  <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      Ví demo · mô phỏng, không phải ví thật
                    </p>
                    <div className="flex items-center justify-between mt-1">
                      <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {truncateAddress(wallet.address, 6, 6)}
                      </span>
                      <button
                        onClick={handleCopy}
                        className="tl-action tl-action--utility tl-action--copy text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded"
                        title="Sao chép địa chỉ"
                        aria-label="Sao chép địa chỉ ví demo"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">Mạng lưới:</span>
                      <span className={`font-medium flex items-center gap-1.5 ${
                        wallet.isCorrectNetwork ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'
                      }`}>
                        <span className="w-1.5 h-1.5 rounded-full bg-current" />
                        {wallet.network}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">Số dư Mock USDC:</span>
                      <span className="font-sans font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatUSDC(wallet.balanceUSDC)} USDC
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400">Số dư Sepolia ETH:</span>
                      <span className="font-sans tabular-nums tabular-nums text-slate-700 dark:text-slate-300">
                        {wallet.balanceETH} ETH
                      </span>
                    </div>
                  </div>

                  {/* Actions inside menu */}
                  <div className="p-1 space-y-0.5">
                    <button
                      onClick={handleClaimFaucet}
                      className="tl-action tl-action--primary w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/50 rounded-lg transition-colors"
                    >
                      <Coins className="w-4 h-4" />
                      <span>Nhận 1.000 Mock USDC (Faucet)</span>
                    </button>

                    <button
                      onClick={toggleNetworkDemo}
                      className="tl-action tl-action--secondary w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                      title="Chuyển mạng để kiểm tra trạng thái Wrong Network"
                    >
                      <span className="flex items-center gap-2">
                        <RefreshCw className="w-4 h-4 text-slate-400" />
                        <span>Mô phỏng đổi mạng</span>
                      </span>
                      <span className="text-[10px] text-slate-400 font-sans tabular-nums">
                        {wallet.isCorrectNetwork ? 'Mainnet' : 'Sepolia'}
                      </span>
                    </button>

                    <Link
                      to={onchainPath}
                      className="tl-action tl-action--secondary tl-link tl-link--cta w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                    >
                      <ExternalLink className="w-4 h-4 text-slate-400" />
                      <span>Mở {onchainLabel} Mode</span>
                    </Link>

                    <button
                      onClick={() => {
                        disconnectWallet();
                        setDropdownOpen(false);
                      }}
                      className="tl-action tl-action--destructive w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Ngắt kết nối ví</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}

        </HeaderPopoverGroup>
      </div>

    </header>
  );
};
