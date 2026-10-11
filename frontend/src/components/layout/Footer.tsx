import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ExternalLink, Info } from 'lucide-react';
import {ANVIL_CHAIN_ID, configuredChainId} from '../../blockchain/config';

export const Footer: React.FC = () => {
  const location = useLocation();
  const isOnchainMode = location.pathname === '/sepolia' || location.pathname.startsWith('/sepolia/');
  const isAnvil = isOnchainMode && configuredChainId() === ANVIL_CHAIN_ID;
  const createPath = isOnchainMode ? '/sepolia/create' : '/create';
  return (
    <footer className={`${location.pathname === '/' ? 'site-footer' : 'compact-footer'} w-full bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 transition-colors mt-auto`}>
      {/* Testnet Disclaimer Banner */}
      <div className="footer-testnet-info bg-amber-500/10 border-b border-amber-500/20 py-2.5 px-4 text-center">
        <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
          <Info className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <span>
            <strong>Môi trường thử nghiệm {isAnvil ? 'Anvil local' : 'Sepolia Testnet'}:</strong> Token và giao dịch trên trang này chỉ dùng cho thử nghiệm.
          </span>
        </div>
      </div>

      <div className="footer-content max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <div className="footer-marketing grid grid-cols-1 md:grid-cols-5 gap-8">
          {/* Brand Col */}
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5 text-slate-900 dark:text-slate-100">
              <img src="/assets/trustlaunch-logo.png" alt="" width={32} height={32} className="w-8 h-8 aspect-square shrink-0 rounded-full overflow-hidden object-cover" />
              <span className="text-lg font-bold">TrustLaunch</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-sm">
              Nền tảng gọi vốn theo từng cột mốc minh bạch bằng smart contract escrow trên {isAnvil ? 'Anvil local' : 'Ethereum Sepolia testnet'}. Bảo vệ quyền lợi nhà tài trợ và thúc đẩy founder thực hiện cam kết.
            </p>
            <div className="pt-2 text-xs text-slate-400">
              Escrow theo milestone · Mã nguồn mở
            </div>
          </div>

          {/* Navigation links */}
          <div>
            <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 uppercase tracking-wider mb-3">
              Khám phá
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              <li><Link to="/explore" className="tl-action tl-action--navigation tl-link tl-link--navigation tl-link--muted hover:text-teal-600 dark:hover:text-teal-400 transition-colors">Chiến dịch demo</Link></li>
              <li><Link to="/explore?status=VOTING" className="tl-action tl-action--navigation tl-link tl-link--navigation tl-link--muted hover:text-teal-600 dark:hover:text-teal-400 transition-colors">Đang biểu quyết</Link></li>
              <li><Link to="/explore?status=FUNDING" className="tl-action tl-action--navigation tl-link tl-link--navigation tl-link--muted hover:text-teal-600 dark:hover:text-teal-400 transition-colors">Đang gọi vốn</Link></li>
              <li><Link to="/activity" className="tl-action tl-action--navigation tl-link tl-link--navigation tl-link--muted hover:text-teal-600 dark:hover:text-teal-400 transition-colors">Hoạt động demo</Link></li>
            </ul>
          </div>

          {/* Founder & Contributor */}
          <div>
            <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 uppercase tracking-wider mb-3">
              Dành cho Founder
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              <li><Link to={createPath} className="tl-action tl-action--navigation tl-link tl-link--navigation tl-link--muted hover:text-teal-600 dark:hover:text-teal-400 transition-colors">Tạo chiến dịch mới</Link></li>
              <li><Link to="/founder/projects/opentrace" className="tl-action tl-action--navigation tl-link tl-link--navigation tl-link--muted hover:text-teal-600 dark:hover:text-teal-400 transition-colors">Founder Portal mẫu</Link></li>
              <li><Link to="/dashboard" className="tl-action tl-action--navigation tl-link tl-link--navigation tl-link--muted hover:text-teal-600 dark:hover:text-teal-400 transition-colors">Bảng điều khiển cá nhân</Link></li>
              {!isAnvil && <li>
                <a
                  href="https://sepolia.etherscan.io"
                  target="_blank"
                  rel="noreferrer"
                  className="tl-action tl-action--navigation tl-link tl-link--navigation tl-link--muted tl-link--external inline-flex items-center gap-1 hover:text-teal-600 dark:hover:text-teal-400 transition-colors"
                >
                  <span>Sepolia Explorer</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </li>}
            </ul>
          </div>

          {/* Extended features coming later */}
          <div>
            <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 uppercase tracking-wider mb-3">
              Tính năng ứng dụng
            </h4>
            <ul className="space-y-2 text-xs text-slate-500 dark:text-slate-400"><li>Escrow theo milestone</li><li>Reviewer staking</li><li>Lịch sử tài chính đã xác minh</li><li>Hướng dẫn theo vai trò</li></ul>
          </div>
        </div>

        <div className="footer-bottom mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            © 2026 TrustLaunch Protocol. Mẫu thử nghiệm kiến trúc Web3 Portfolio.
          </div>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>{isAnvil ? 'Anvil local · Testnet' : 'Sepolia · Testnet'}</span>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
