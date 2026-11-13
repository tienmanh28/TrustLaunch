import './sidebar-glass.css';
import {isOwnerReview} from '../../app/presentation';
import {featureGroups, homeNavigation, isFeatureActive, publishedFeatures} from '../../features/publication/featureCatalog';
import {useEffect, useRef, useState} from 'react';
import {Link, useLocation} from 'react-router-dom';
import {Home, Compass, FolderKanban, ShieldCheck, Plus, BookOpen, ArrowUpRight, Menu, X, Activity, Radio} from 'lucide-react';
import {configuredChainId, chainLabel, readRegistryConfig} from '../../blockchain/config';

export function Sidebar() {
  const {pathname, search} = useLocation();
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 900px)').matches);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 900px)');
    const update = () => setMobile(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {if (event.key === 'Escape') {setOpen(false); toggleRef.current?.focus();}};
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);
  useEffect(() => setOpen(false), [pathname]);
  const registry = readRegistryConfig();
  const chain = configuredChainId();
  const site = isOwnerReview();
  const links = [
    {to: '/', label: 'Trang chủ', icon: Home},
    {to: registry ? '/sepolia/projects' : '/sepolia', label: 'Khám phá dự án', icon: Compass},
    {to: registry ? '/sepolia/create' : '/sepolia', label: 'Tạo dự án', icon: Plus},
    {to: '/sepolia/dashboard', label: 'Dự án của tôi', icon: FolderKanban},
    {to: '/sepolia/reviewer', label: 'Reviewer', icon: ShieldCheck},
    ...(import.meta.env.DEV ? [{to: '/sepolia/vesting', label: 'Token Vesting · local', icon: FolderKanban}] : []),
    ...(import.meta.env.DEV ? [{to: '/governance', label: 'Governance · local', icon: FolderKanban}] : []),
    {to: '/research', label: 'Nghiên cứu kinh doanh', icon: BookOpen},
    {to: '/lab', label: 'Phòng thí nghiệm hash', icon: BookOpen},
  ];
  return <>
    <button ref={toggleRef} className="tl-action tl-action--secondary sidebar-toggle" aria-label={open ? 'Đóng thanh điều hướng' : 'Mở thanh điều hướng'} aria-expanded={open} aria-controls="app-sidebar" onClick={() => setOpen(!open)}>{open ? <X size={20}/> : <Menu size={20}/>}</button>
    {open && <button className="tl-action tl-action--overlay sidebar-scrim" aria-label="Đóng thanh điều hướng" onClick={() => setOpen(false)}/>}
    <aside inert={mobile && !open} aria-hidden={mobile && !open ? true : undefined} id="app-sidebar" className={`app-sidebar sidebar-glass ${open ? 'is-open' : ''}`}>
      <Link to="/" className="tl-action tl-action--navigation tl-link tl-link--navigation sidebar-brand" onClick={() => setOpen(false)}><img src="/assets/trustlaunch-logo.png" alt=""/><span>TrustLaunch<small>VERIFIABLE FUNDING</small></span></Link>
      {site ? <SiteNavigation pathname={pathname} search={search} close={() => setOpen(false)}/> : <>
      <p className="sidebar-caption">KHÔNG GIAN LÀM VIỆC</p>
      <nav aria-label="Không gian làm việc">{links.map(({to, label, icon: Icon}) => <Link key={`${to}:${label}`} to={to} onClick={() => setOpen(false)} aria-current={pathname === to || (to === '/research' && pathname.startsWith('/research/')) || (to === '/sepolia/projects' && pathname.startsWith('/sepolia/projects/')) ? 'page' : undefined} className={`tl-action tl-action--navigation tl-link tl-link--navigation sidebar-link ${pathname === to || (to === '/research' && pathname.startsWith('/research/')) || (to === '/sepolia/projects' && pathname.startsWith('/sepolia/projects/')) ? 'is-active' : ''}`}><Icon size={18}/>{label}{pathname === to && <span className="nav-dot"/>}</Link>)}<a className="tl-action tl-action--navigation tl-link tl-link--navigation sidebar-link" href="/#how-it-works" onClick={() => setOpen(false)}><BookOpen size={18}/>Cách hoạt động<ArrowUpRight size={14}/></a></nav>
      <details className="sidebar-demo"><summary className="tl-action tl-action--navigation">Demo / Testnet</summary><Link className="tl-action tl-action--navigation tl-link tl-link--navigation sidebar-link" to="/explore" onClick={() => setOpen(false)}><Compass size={18}/>Khám phá demo</Link><Link className="tl-action tl-action--navigation tl-link tl-link--navigation sidebar-link" to="/dashboard" onClick={() => setOpen(false)}><FolderKanban size={18}/>Dự án demo của tôi</Link><Link className="tl-action tl-action--navigation tl-link tl-link--navigation sidebar-link" to="/create" onClick={() => setOpen(false)}><Plus size={18}/>Tạo dự án demo</Link><Link className="tl-action tl-action--navigation tl-link tl-link--navigation sidebar-link" to="/activity" onClick={() => setOpen(false)}><Activity size={18}/>Hoạt động demo</Link></details></>}
      <div className="sidebar-bottom">
        <div className="sidebar-network"><div><Radio size={16}/><strong>{chain ? chainLabel(chain) : 'Chưa cấu hình mạng'}</strong></div><small>Token và giao dịch chỉ dùng cho thử nghiệm.</small>{chain === 11155111 && <a href="https://sepolia.etherscan.io" target="_blank" rel="noreferrer" className="tl-action tl-action--navigation tl-link tl-link--navigation tl-link--external">Xem trên Etherscan <ArrowUpRight size={13}/></a>}</div>
      </div>
    </aside>
  </>;
}

/** Published website navigation: grouped, generated from the same catalog as feature discovery. */
function SiteNavigation({pathname, search, close}: {pathname: string; search: string; close: () => void}) {
  const linkClass = (active: boolean, child = false) => `tl-action tl-action--navigation tl-link tl-link--navigation sidebar-link ${child ? 'sidebar-sublink' : ''} ${active ? 'is-active' : ''}`;
  const Home = homeNavigation.icon, homeActive = pathname === '/' || pathname === '/features';
  return <nav aria-label="Điều hướng TrustLaunch" className="site-nav">
    <Link to="/" onClick={close} aria-current={homeActive ? 'page' : undefined} className={linkClass(homeActive)}><Home size={18} aria-hidden="true"/>{homeNavigation.nav}{homeActive && <span className="nav-dot"/>}</Link>
    {featureGroups.map(({group}) => <div key={group} role="group" aria-labelledby={`nav-${group.replace(/\W+/g, '-')}`} className="site-nav-group">
      <p id={`nav-${group.replace(/\W+/g, '-')}`} className="sidebar-caption">{group}</p>
      {publishedFeatures.filter(f => f.group === group && f.nav).map(f => {
        const active = isFeatureActive(f, pathname, search), Icon = f.icon;
        return <Link key={f.id} to={f.href} onClick={close} aria-current={active && (f.parent || !publishedFeatures.some(c => c.parent === f.id)) ? 'page' : undefined} className={linkClass(active, !!f.parent)}><Icon size={f.parent ? 15 : 18} aria-hidden="true"/>{f.nav}{active && !f.parent && <span className="nav-dot"/>}</Link>;
      })}
    </div>)}
  </nav>;
}
