import './sidebar-glass.css';
import {isOwnerReview} from '../../app/presentation';
import {sectionOf, siteSections} from '../../features/publication/featureCatalog';
import {useEffect, useRef, useState} from 'react';
import {Link, useLocation} from 'react-router-dom';
import {Home, Compass, FolderKanban, ShieldCheck, Plus, BookOpen, ArrowUpRight, Menu, X, Activity, Radio} from 'lucide-react';
import {configuredChainId, chainLabel, readRegistryConfig} from '../../blockchain/config';
import {messages} from '../../i18n';

const t = () => messages('core').sidebar;

export function Sidebar() {
  const {pathname} = useLocation();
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
    {to: '/', label: t().home, icon: Home},
    {to: registry ? '/sepolia/projects' : '/sepolia', label: t().exploreProjects, icon: Compass},
    {to: registry ? '/sepolia/create' : '/sepolia', label: t().createProject, icon: Plus},
    {to: '/sepolia/dashboard', label: t().myProjects, icon: FolderKanban},
    {to: '/sepolia/reviewer', label: t().review, icon: ShieldCheck},
    ...(import.meta.env.DEV ? [{to: '/sepolia/vesting', label: t().vesting, icon: FolderKanban}] : []),
    ...(import.meta.env.DEV ? [{to: '/governance', label: t().governance, icon: FolderKanban}] : []),
    {to: '/research', label: t().research, icon: BookOpen},
    {to: '/lab', label: t().lab, icon: BookOpen},
  ];
  return <>
    <button ref={toggleRef} className="tl-action tl-action--secondary sidebar-toggle" aria-label={open ? t().close : t().open} aria-expanded={open} aria-controls="app-sidebar" onClick={() => setOpen(!open)}>{open ? <X size={20}/> : <Menu size={20}/>}</button>
    {open && <button className="tl-action tl-action--overlay sidebar-scrim" aria-label={t().close} onClick={() => setOpen(false)}/>}
    <aside inert={mobile && !open} aria-hidden={mobile && !open ? true : undefined} id="app-sidebar" className={`app-sidebar sidebar-glass ${open ? 'is-open' : ''}`}>
      <Link to="/" className="tl-action tl-action--navigation tl-link tl-link--navigation sidebar-brand" onClick={() => setOpen(false)}><img src="/assets/trustlaunch-logo.png" alt=""/><span>TrustLaunch<small>VERIFIABLE FUNDING</small></span></Link>
      {site ? <SiteNavigation pathname={pathname} close={() => setOpen(false)}/> : <>
      <p className="sidebar-caption">{t().workspaceCaption}</p>
      <nav aria-label={t().workspace}>{links.map(({to, label, icon: Icon}) => <Link key={`${to}:${label}`} to={to} onClick={() => setOpen(false)} aria-current={pathname === to || (to === '/research' && pathname.startsWith('/research/')) || (to === '/sepolia/projects' && pathname.startsWith('/sepolia/projects/')) ? 'page' : undefined} className={`tl-action tl-action--navigation tl-link tl-link--navigation sidebar-link ${pathname === to || (to === '/research' && pathname.startsWith('/research/')) || (to === '/sepolia/projects' && pathname.startsWith('/sepolia/projects/')) ? 'is-active' : ''}`}><Icon size={18}/>{label}{pathname === to && <span className="nav-dot"/>}</Link>)}<a className="tl-action tl-action--navigation tl-link tl-link--navigation sidebar-link" href="/about#how-it-works" onClick={() => setOpen(false)}><BookOpen size={18}/>{t().howItWorks}<ArrowUpRight size={14}/></a></nav>
      <details className="sidebar-demo"><summary className="tl-action tl-action--navigation">{t().oldSimulation}</summary><Link className="tl-action tl-action--navigation tl-link tl-link--navigation sidebar-link" to="/explore" onClick={() => setOpen(false)}><Compass size={18}/>{t().exploreDemo}</Link><Link className="tl-action tl-action--navigation tl-link tl-link--navigation sidebar-link" to="/dashboard" onClick={() => setOpen(false)}><FolderKanban size={18}/>{t().myDemoProjects}</Link><Link className="tl-action tl-action--navigation tl-link tl-link--navigation sidebar-link" to="/create" onClick={() => setOpen(false)}><Plus size={18}/>{t().createDemoProject}</Link><Link className="tl-action tl-action--navigation tl-link tl-link--navigation sidebar-link" to="/activity" onClick={() => setOpen(false)}><Activity size={18}/>{t().demoActivity}</Link></details></>}
      <div className="sidebar-bottom">
        <div className="sidebar-network"><div><Radio size={16}/><strong>{chain ? chainLabel(chain) : t().noNetwork}</strong></div><small>{t().testOnly}</small>{chain === 11155111 && <a href="https://sepolia.etherscan.io" target="_blank" rel="noreferrer" className="tl-action tl-action--navigation tl-link tl-link--navigation tl-link--external">{t().etherscan}<ArrowUpRight size={13}/></a>}</div>
      </div>
    </aside>
  </>;
}

/** Main menu of the published website. Pages below a section are tabs on that section's pages (SectionTabs). */
function SiteNavigation({pathname, close}: {pathname: string; close: () => void}) {
  const current = sectionOf(pathname);
  return <nav aria-label={t().siteNavigation} className="site-nav">
    {siteSections.map(({id, nav, href, icon: Icon}) => <Link key={id} to={href} onClick={close} aria-current={id !== current ? undefined : pathname === href ? 'page' : 'true'} className={`tl-action tl-action--navigation tl-link tl-link--navigation sidebar-link ${id === current ? 'is-active' : ''}`}><Icon size={18} aria-hidden="true"/>{nav}{id === current && <span className="nav-dot"/>}</Link>)}
  </nav>;
}
