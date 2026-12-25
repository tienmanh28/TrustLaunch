import React from 'react';
import {isOwnerReview} from '../../app/presentation';
import { Link, useLocation } from 'react-router-dom';
import { BarChart3, ChevronRight, Code2, Compass, ExternalLink, FileText, Globe, Info, LayoutGrid, Play, Plus, ShieldCheck, TrendingUp, UserRound, Users, type LucideIcon } from 'lucide-react';
import {ANVIL_CHAIN_ID, configuredChainId} from '../../blockchain/config';
import {messages} from '../../i18n';

const t = () => messages('core').footer;

const FooterNavContent = ({icon: Icon, children, external = false}: {icon: LucideIcon; children: React.ReactNode; external?: boolean}) => (
  <>
    <span className="footer-nav-icon"><Icon size={20} aria-hidden="true" /></span>
    <span className="footer-nav-label">{children}</span>
    {external ? <ExternalLink className="footer-nav-arrow" size={17} aria-hidden="true" /> : <ChevronRight className="footer-nav-arrow" size={18} aria-hidden="true" />}
  </>
);

const footerLink = 'footer-nav-link tl-action tl-action--navigation tl-link tl-link--navigation';

export const Footer: React.FC = () => {
  const location = useLocation();
  const isOnchainMode = location.pathname === '/sepolia' || location.pathname.startsWith('/sepolia/');
  const isAnvil = isOnchainMode && configuredChainId() === ANVIL_CHAIN_ID;
  const site = isOwnerReview();
  const createPath = isOnchainMode ? '/sepolia/create' : '/create';
  return (
    <footer className={`${location.pathname === '/' ? 'site-footer' : 'compact-footer'} footer-premium w-full bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 transition-colors mt-auto`}>
      {/* Testnet Disclaimer Banner */}
      <div className="footer-testnet-info bg-amber-500/10 border-b border-amber-500/20 py-2.5 px-4 text-center">
        <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 text-xs font-medium text-amber-800 dark:text-amber-300">
          <span className="footer-info-icon"><Info className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" /></span>
          <span>
            {t().testnetNotice(isAnvil ? 'Anvil local' : 'Sepolia Testnet')}
          </span>
        </div>
      </div>

      <div className="footer-content max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <svg className="footer-orbits" viewBox="0 0 1600 520" preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <g fill="none" stroke="white" strokeWidth="1.4" opacity=".8">
            <ellipse cx="-90" cy="380" rx="185" ry="210" />
            <ellipse cx="-25" cy="575" rx="255" ry="245" />
            <ellipse cx="1605" cy="72" rx="140" ry="145" />
            <ellipse cx="1715" cy="452" rx="240" ry="225" />
            <path d="M1435 520C1330 330 1450 245 1600 190" opacity=".45" />
          </g>
        </svg>
        <div className="footer-marketing grid grid-cols-1 gap-8">
          {/* Brand Col */}
          <div className="footer-brand-block">
            <div className="footer-brand flex items-center gap-2.5 text-slate-900 dark:text-slate-100">
              <img src="/assets/trustlaunch-logo.png" alt="" width={32} height={32} className="w-8 h-8 aspect-square shrink-0 rounded-full overflow-hidden object-cover" />
              <span className="text-lg font-bold">TrustLaunch</span>
            </div>
            <p className="footer-description text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-sm">
              {t().description(isAnvil ? 'Anvil local' : 'Ethereum Sepolia testnet')}
            </p>
            <div className="footer-metadata">
              <span><ShieldCheck size={17} aria-hidden="true" />{t().milestoneEscrow}</span>
              <span><Code2 size={17} aria-hidden="true" />{t().openSource}</span>
            </div>
          </div>

          {/* Navigation links */}
          <nav className="footer-navigation" aria-label={t().explore}>
            <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 uppercase tracking-wider mb-3">
              <Compass size={18} aria-hidden="true" />{t().explore}
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {site ? <>
                <li><Link to="/" className={footerLink}><FooterNavContent icon={Play}>{t().tryRound}</FooterNavContent></Link></li>
                <li><Link to="/bat-dau/gop-von" className={footerLink}><FooterNavContent icon={Users}>{t().tryBacking}</FooterNavContent></Link></li>
                <li><Link to="/bat-dau/tham-dinh" className={footerLink}><FooterNavContent icon={BarChart3}>{t().tryReviewing}</FooterNavContent></Link></li>
                <li><Link to="/sepolia/projects" className={footerLink}><FooterNavContent icon={FileText}>{t().realProjects}</FooterNavContent></Link></li>
              </> : <>
              <li><Link to="/explore" className={footerLink}><FooterNavContent icon={Play}>{t().demoCampaigns}</FooterNavContent></Link></li>
              <li><Link to="/explore?status=VOTING" className={footerLink}><FooterNavContent icon={BarChart3}>{t().voting}</FooterNavContent></Link></li>
              <li><Link to="/explore?status=FUNDING" className={footerLink}><FooterNavContent icon={Users}>{t().funding}</FooterNavContent></Link></li>
              <li><Link to="/activity" className={footerLink}><FooterNavContent icon={FileText}>{t().demoActivity}</FooterNavContent></Link></li>
              </>}
            </ul>
          </nav>

          {/* Founder & Contributor */}
          <nav className="footer-navigation" aria-label={site ? t().forCreators : t().forFounders}>
            <h4 className="text-xs font-semibold text-slate-900 dark:text-slate-100 uppercase tracking-wider mb-3">
              <UserRound size={18} aria-hidden="true" />{site ? t().forCreators : t().forFounders}
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {site ? <>
                <li><Link to="/bat-dau/tao-du-an" className={footerLink}><FooterNavContent icon={Plus}>{t().tryCreating}</FooterNavContent></Link></li>
                <li><Link to="/sepolia/dashboard" className={footerLink}><FooterNavContent icon={TrendingUp}>{t().myProjects}</FooterNavContent></Link></li>
              </> : <>
              <li><Link to={createPath} className={footerLink}><FooterNavContent icon={Plus}>{t().newCampaign}</FooterNavContent></Link></li>
              <li><Link to="/founder/projects/opentrace" className={footerLink}><FooterNavContent icon={LayoutGrid}>{t().founderPortal}</FooterNavContent></Link></li>
              <li><Link to="/dashboard" className={footerLink}><FooterNavContent icon={TrendingUp}>{t().dashboard}</FooterNavContent></Link></li>
              </>}
              {!isAnvil && <li>
                <a
                  href="https://sepolia.etherscan.io"
                  target="_blank"
                  rel="noreferrer"
                  className={`${footerLink} tl-link--external`}
                >
                  <FooterNavContent icon={Globe} external>Etherscan Sepolia</FooterNavContent>
                </a>
              </li>}
            </ul>
          </nav>
        </div>

        <div className="footer-bottom mt-8 pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            {t().copyright}
            {isOwnerReview() && <p className="footer-status mt-1">{t().siteStatus(x => <Link to="/about" className="tl-link tl-link--navigation underline">{x}</Link>, x => <Link to="/docs" className="tl-link tl-link--navigation underline">{x}</Link>)}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-4 whitespace-nowrap">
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
