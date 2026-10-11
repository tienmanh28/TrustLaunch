import {useEffect, useState} from 'react';
import {Link, useLocation} from 'react-router-dom';
import {Home, Compass, FolderKanban, ShieldCheck, Plus, BookOpen, ArrowUpRight, Menu, X, Activity, Radio} from 'lucide-react';
import {configuredChainId, chainLabel, readRegistryConfig} from '../../blockchain/config';

export function Sidebar() {
  const {pathname} = useLocation();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {if (event.key === 'Escape') setOpen(false);};
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);
  const registry = readRegistryConfig();
  const chain = configuredChainId();
  const links = [
    {to: '/', label: 'Trang chủ', icon: Home},
    {to: registry ? '/sepolia/projects' : '/sepolia', label: 'Khám phá dự án', icon: Compass},
    {to: '/sepolia/dashboard', label: 'Dự án của tôi', icon: FolderKanban},
    {to: '/sepolia/reviewer', label: 'Reviewer', icon: ShieldCheck},
    {to: registry ? '/sepolia/create' : '/sepolia', label: 'Tạo dự án', icon: Plus},
    {to: '/research', label: 'Nghiên cứu kinh doanh', icon: BookOpen},
  ];
  return <>
    <button className="sidebar-toggle" aria-label={open ? 'Đóng thanh điều hướng' : 'Mở thanh điều hướng'} aria-expanded={open} aria-controls="app-sidebar" onClick={() => setOpen(!open)}>{open ? <X size={20}/> : <Menu size={20}/>}</button>
    {open && <button className="sidebar-scrim" aria-label="Đóng thanh điều hướng" onClick={() => setOpen(false)}/>}
    <aside id="app-sidebar" className={`app-sidebar ${open ? 'is-open' : ''}`}>
      <Link to="/" className="sidebar-brand" onClick={() => setOpen(false)}><img src="/assets/trustlaunch-logo.png" alt=""/><span>TrustLaunch<small>VERIFIABLE FUNDING</small></span></Link>
      <p className="sidebar-caption">KHÔNG GIAN LÀM VIỆC</p>
      <nav aria-label="Không gian làm việc">{links.map(({to, label, icon: Icon}) => <Link key={to} to={to} onClick={() => setOpen(false)} className={`sidebar-link ${pathname === to || (to === '/research' && pathname.startsWith('/research/')) || (to === '/sepolia/projects' && pathname.startsWith('/sepolia/projects/')) ? 'is-active' : ''}`}><Icon size={18}/>{label}{pathname === to && <span className="nav-dot"/>}</Link>)}<a className="sidebar-link" href="/#how-it-works" onClick={() => setOpen(false)}><BookOpen size={18}/>Cách hoạt động<ArrowUpRight size={14}/></a></nav>
      <details className="sidebar-demo"><summary>Demo / Testnet</summary><Link className="sidebar-link" to="/explore" onClick={() => setOpen(false)}><Compass size={18}/>Khám phá demo</Link><Link className="sidebar-link" to="/dashboard" onClick={() => setOpen(false)}><FolderKanban size={18}/>Dự án demo của tôi</Link><Link className="sidebar-link" to="/create" onClick={() => setOpen(false)}><Plus size={18}/>Tạo dự án demo</Link><Link className="sidebar-link" to="/activity" onClick={() => setOpen(false)}><Activity size={18}/>Hoạt động demo</Link></details>
      <div className="sidebar-bottom">
        <div className="sidebar-network"><div><Radio size={16}/><strong>{chain ? chainLabel(chain) : 'Chưa cấu hình mạng'}</strong></div><small>Token và giao dịch chỉ dùng cho thử nghiệm.</small>{chain === 11155111 && <a href="https://sepolia.etherscan.io" target="_blank" rel="noreferrer">Xem trên Etherscan <ArrowUpRight size={13}/></a>}</div>
      </div>
    </aside>
  </>;
}
