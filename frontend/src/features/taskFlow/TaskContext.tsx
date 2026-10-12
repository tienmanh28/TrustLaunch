import type {ReactNode} from 'react';
import {Link, useInRouterContext, useLocation} from 'react-router-dom';
import {type Crumb, routeOrigin, routeTask, withTaskOrigin} from './navigation';
import './task-flow.css';
import {HOME_ESCROW_RETURN, isHomeActivityContext} from './HomeActivityLink';

export function Breadcrumbs({items}: {items: Crumb[]}) {
  return <nav aria-label="Đường dẫn ngữ cảnh" className="task-breadcrumbs"><ol>{items.map((item, index) => <li key={`${index}:${item.label}`}>{index > 0 && <span aria-hidden="true">›</span>}{item.to ? <ContextLink to={item.to}>{item.label}</ContextLink> : <span aria-current={index === items.length - 1 ? 'page' : undefined}>{item.label}</span>}</li>)}</ol></nav>;
}
export function ContextLink({to, children, className = '', title}: {to: string; children: ReactNode; className?: string; title?: string}) {
  return useInRouterContext() ? <Link title={title} className={`tl-action tl-action--secondary tl-link ${className}`} to={to}>{children}</Link> : <a title={title} className={`tl-action tl-action--secondary tl-link ${className}`} href={to}>{children}</a>;
}
export function ContextProjectLink({to, children, className, title}: {to: string; children: ReactNode; className?: string; title?: string}) {
  const location = useLocation();
  return <ContextLink title={title} className={className} to={withTaskOrigin(to, routeOrigin(location.pathname, location.search))}>{children}</ContextLink>;
}
export function RouteTaskNavigation() {
  const location = useLocation(), task = routeTask(location.pathname);
  if (!task) return null;
  const back = task.crumbs.at(-2);
  return <section className="route-task-navigation mx-auto max-w-6xl px-4" aria-label="Ngữ cảnh trang">{location.pathname === '/activity' && isHomeActivityContext(location.state) && <ContextLink to={HOME_ESCROW_RETURN} className="home-contextual-return">← Quay lại Smart Contract Escrow</ContextLink>}<Breadcrumbs items={task.crumbs}/><p>{task.objective}</p>{back?.to && back.to !== '/' && <ContextLink to={back.to}>← Quay lại {back.label}</ContextLink>}</section>;
}
