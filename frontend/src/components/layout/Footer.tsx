import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShieldCheck, ExternalLink, AlertTriangle } from 'lucide-react';
import {ANVIL_CHAIN_ID, configuredChainId} from '../../blockchain/config';

export const Footer: React.FC = () => {
  const location = useLocation();
  const isOnchainMode = location.pathname === '/sepolia' || location.pathname.startsWith('/sepolia/');
  const isAnvil = isOnchainMode && configuredChainId() === ANVIL_CHAIN_ID;
  const createPath = isOnchainMode ? '/sepolia/create' : '/create';
  return (
    <footer className="w-full bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 transition-colors mt-auto">
      {/* Testnet Disclaimer Banner */}
      <div className="bg-amber-500/10 border-b border-amber-500/20 py-2.5 px-4 text-center">
        <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          <span>
            <strong>Môi trường thử nghiệm {isAnvil ? 'Anvil local' : 'Sepolia Testnet'}:</strong> Toàn bộ dữ liệu, dự án, token Mock USDC và giao dịch đều mang tính chất mô phỏng minh họa kiến trúc Escrow Web3. Tuyệt đối không sử dụng tiền thật.
          </span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-8">
          {/* Brand Col */}
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5 text-slate-900 dark:text-slate-100">
              <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center text-white">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <span className="text-lg font-bold">TrustLaunch</span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-sm">
              Nền tảng gọi vốn theo từng cột mốc minh bạch bằng smart contract escrow trên {isAnvil ? 'Anvil local' : 'Ethereum Sepolia testnet'}. Bảo vệ quyền lợi nhà tài trợ và thúc đẩy founder thực hiện cam kết.
            </p>
            <div className="pt-2 text-xs text-slate-400">
              Contract chuẩn RFC-Escrow v1.0 · Open Source
            </div>
          </div>

          {/* Navigation links */}
          <div>
            <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 uppercase tracking-wider mb-3">
              Khám phá
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              <li><Link to="/explore" className="hover:text-teal-600 dark:hover:text-teal-400 transition-colors">Tất cả chiến dịch</Link></li>
              <li><Link to="/explore?status=VOTING" className="hover:text-teal-600 dark:hover:text-teal-400 transition-colors">Đang biểu quyết</Link></li>
              <li><Link to="/explore?status=FUNDING" className="hover:text-teal-600 dark:hover:text-teal-400 transition-colors">Đang gọi vốn</Link></li>
              <li><Link to="/activity" className="hover:text-teal-600 dark:hover:text-teal-400 transition-colors">Dòng sự kiện On-chain</Link></li>
            </ul>
          </div>

          {/* Founder & Contributor */}
          <div>
            <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 uppercase tracking-wider mb-3">
              Dành cho Founder
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              <li><Link to={createPath} className="hover:text-teal-600 dark:hover:text-teal-400 transition-colors">Tạo chiến dịch mới</Link></li>
              <li><Link to="/founder/projects/opentrace" className="hover:text-teal-600 dark:hover:text-teal-400 transition-colors">Founder Portal mẫu</Link></li>
              <li><Link to="/dashboard" className="hover:text-teal-600 dark:hover:text-teal-400 transition-colors">Bảng điều khiển cá nhân</Link></li>
              {!isAnvil && <li>
                <a 
                  href="https://sepolia.etherscan.io" 
                  target="_blank" 
                  rel="noreferrer" 
                  className="inline-flex items-center gap-1 hover:text-teal-600 dark:hover:text-teal-400 transition-colors"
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
              Lộ trình mở rộng
            </h4>
            <ul className="space-y-2 text-xs text-slate-500 dark:text-slate-400">
              <li className="flex items-center justify-between">
                <span>Vesting Protocol</span>
                <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 px-1.5 py-0.5 rounded">Phase 2</span>
              </li>
              <li className="flex items-center justify-between">
                <span>Reviewer Staking</span>
                <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 px-1.5 py-0.5 rounded">Phase 2</span>
              </li>
              <li className="flex items-center justify-between">
                <span>DAO Governance</span>
                <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 px-1.5 py-0.5 rounded">Phase 3</span>
              </li>
              <li className="flex items-center justify-between">
                <span>NFT Access Passes</span>
                <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 px-1.5 py-0.5 rounded">Phase 3</span>
              </li>
              <li className="flex items-center justify-between">
                <span>Consensus Lab</span>
                <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 px-1.5 py-0.5 rounded">Research</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            © 2026 TrustLaunch Protocol. Mẫu thử nghiệm kiến trúc Web3 Portfolio.
          </div>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>{isAnvil ? 'Anvil Local Active' : 'Sepolia Network Active'}</span>
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
};
