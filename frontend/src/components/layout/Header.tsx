import {OnchainWalletControl} from '../../features/wallet/OnchainWalletControl';
import {WalletAvatar} from '../ui/WalletAvatar';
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
  PlusCircle, 
  Compass, 
  LayoutDashboard, 
  Activity, 
  Radio,
  Menu, 
  X,
  Coins,
  Check,
  FlaskConical
} from 'lucide-react';

export const Header: React.FC = () => {
  const { wallet, connectWallet, disconnectWallet, claimFaucetUSDC, toggleNetworkDemo } = useWallet();
  const { addToast } = useToast();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const isOnchainMode = location.pathname === '/sepolia' || location.pathname.startsWith('/sepolia/');
  const chainId = configuredChainId();
  const onchainPath = readRegistryConfig() ? '/sepolia/projects' : '/sepolia';
  const createPath = isOnchainMode && readRegistryConfig() ? '/sepolia/create' : '/create';
  const onchainLabel = chainId === ANVIL_CHAIN_ID ? 'Anvil local' : 'Sepolia thật';

  const navLinks = [
    { label: 'Khám phá', path: '/explore', icon: <Compass className="w-4 h-4" /> },
    { label: 'Tạo dự án', path: createPath, icon: <PlusCircle className="w-4 h-4" /> },
    { label: 'Dashboard', path: isOnchainMode ? '/sepolia/dashboard' : '/dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    ...(isOnchainMode ? [{ label: 'Reviewer', path: '/sepolia/reviewer', icon: <LayoutDashboard className="w-4 h-4" /> }] : []),
    { label: 'Hoạt động', path: '/activity', icon: <Activity className="w-4 h-4" /> },
    { label: onchainLabel, path: onchainPath, icon: <Radio className="w-4 h-4" /> }
  ];

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {if (event.key === 'Escape') {setDropdownOpen(false); setMobileMenuOpen(false);}};
    document.addEventListener('keydown', closeOnEscape);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {document.removeEventListener('mousedown', handleClickOutside); document.removeEventListener('keydown', closeOnEscape);};
  }, []);

  // Close mobile menu on route change
  useEffect(() => {
    setMobileMenuOpen(false);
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
      title: 'Nhận thành công 1,000 Mock USDC',
      message: 'Số dư ví demo đã được cộng thêm 1,000 Mock USDC.'
    });
  };

  return (
    <header className="app-topbar sticky top-0 z-40 w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
        {/* Brand Zone */}
        <div className="flex items-center gap-6">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-slate-900 dark:text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 rounded-lg group"
          >
            <img src="/assets/trustlaunch-logo.png" alt="" width={36} height={36} className="w-9 h-9 aspect-square shrink-0 rounded-full overflow-hidden object-cover" />
            <span className="text-base sm:text-xl font-bold tracking-tight">TrustLaunch</span>
          </Link>

          {/* Desktop Nav Links */}
          <nav className={`legacy-desktop-nav ${isOnchainMode ? 'hidden xl:flex' : 'hidden md:flex'} items-center space-x-1`} aria-label="Điều hướng chính">
            {navLinks.map(item => {
              const isActive = item.path === onchainPath
                ? isOnchainMode : location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`px-3.5 py-2 text-sm font-medium rounded-lg transition-colors duration-150 ${
                    isActive
                      ? 'text-teal-700 dark:text-teal-400 bg-teal-50/80 dark:bg-teal-950/50'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Action & Wallet Zone */}
        <div className="topbar-controls flex items-center gap-2 sm:gap-3">
          <div className="topbar-network" aria-label="Mạng ứng dụng đã cấu hình"><span className="ethereum-mark" aria-hidden="true">◆</span><div><strong>{chainId ? chainId === 11155111 ? 'Sepolia Testnet' : chainLabel(chainId) : 'Chưa cấu hình'}</strong><small>Môi trường thử nghiệm</small></div></div>
          <details className="testnet-tools"><summary aria-label="Công cụ testnet"><FlaskConical size={16} aria-hidden="true"/><span>Công cụ testnet</span></summary><div className="testnet-tools-menu">
            <Link to={isOnchainMode ? '/explore' : onchainPath}>{isOnchainMode ? 'Khám phá demo' : 'Khám phá dự án'}</Link>
            <Link to="/activity">Hoạt động demo</Link>
            {!isOnchainMode && wallet.isConnected && <button onClick={handleClaimFaucet}>Faucet +1,000 Mock USDC</button>}
            <a href="https://www.alchemy.com/faucets/ethereum-sepolia" target="_blank" rel="noreferrer">Faucet Sepolia ETH ↗</a>
          </div></details>

          {/* Wallet Button */}
          {isOnchainMode && <OnchainWalletControl/>}
          {!isOnchainMode && (!wallet.isConnected ? (
            <Button
              onClick={connectWallet}
              variant="primary"
              size="sm"
              leftIcon={<Wallet className="w-4 h-4" />}
            >
              Kết nối ví
            </Button>
          ) : (
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setDropdownOpen(prev => !prev)}
                className={`topbar-wallet flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs sm:text-sm font-medium transition-all ${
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
                  <span className="font-mono">{truncateAddress(wallet.address, 4, 4)}</span>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              </button>

              {/* Wallet Dropdown Menu */}
              {dropdownOpen && (
                <div
                  role="region"
                  aria-label="Thông tin ví demo"
                  className="absolute right-0 mt-2 w-72 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xl py-2 z-50 animate-in fade-in zoom-in-95 duration-150"
                >
                  <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      Ví mô phỏng (Testnet)
                    </p>
                    <div className="flex items-center justify-between mt-1">
                      <span className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                        {truncateAddress(wallet.address, 6, 6)}
                      </span>
                      <button
                        onClick={handleCopy}
                        className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1 rounded"
                        title="Sao chép địa chỉ"
                        aria-label="Sao chép địa chỉ ví"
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
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-teal-700 dark:text-teal-400 hover:bg-teal-50 dark:hover:bg-teal-950/50 rounded-lg transition-colors"
                    >
                      <Coins className="w-4 h-4" />
                      <span>Nhận 1,000 Mock USDC (Faucet)</span>
                    </button>

                    <button
                      onClick={toggleNetworkDemo}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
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
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                    >
                      <ExternalLink className="w-4 h-4 text-slate-400" />
                      <span>Mở {onchainLabel} Mode</span>
                    </Link>

                    <button
                      onClick={() => {
                        disconnectWallet();
                        setDropdownOpen(false);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Ngắt kết nối ví</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}

          {/* Mobile Hamburger Button */}
          <button
            onClick={() => setMobileMenuOpen(prev => !prev)}
            aria-label={mobileMenuOpen ? 'Đóng menu' : 'Mở menu điều hướng'}
            className={`${isOnchainMode ? 'xl:hidden' : 'md:hidden'} legacy-menu-toggle p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors`}
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className={`${isOnchainMode ? 'xl:hidden' : 'md:hidden'} border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 pt-3 pb-5 space-y-1 shadow-lg animate-in slide-in-from-top-2 duration-150`}>
          {navLinks.map(item => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg ${
                  isActive
                    ? 'text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/60 font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            );
          })}

          {!isOnchainMode && wallet.isConnected && (
            <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs px-2 text-slate-500">
                <span>Số dư ví:</span>
                <span className="font-sans tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {formatUSDC(wallet.balanceUSDC)} Mock USDC
                </span>
              </div>
              <Button
                variant="subtle"
                size="sm"
                onClick={handleClaimFaucet}
                leftIcon={<Coins className="w-4 h-4 text-teal-600" />}
              >
                Faucet +1,000 Mock USDC
              </Button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
