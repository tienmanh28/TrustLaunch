import {HOME_ESCROW_RETURN} from './HomeActivityLink';
import type {ReactNode} from 'react';
import {Link, useInRouterContext, useLocation} from 'react-router-dom';
import {type Crumb, routeOrigin, routeTask, withTaskOrigin} from './navigation';
import './task-flow.css';
import {ContextualBack} from './ContextualBack';
import {useReleasePath} from '../release/ReleaseContext';
import {messages} from '../../i18n';

const t = () => messages('core').taskContext;

export function Breadcrumbs({items}: {items: Crumb[]}) {
  return <nav aria-label={t().breadcrumbs} className="task-breadcrumbs"><ol>{items.map((item, index) => <li key={`${index}:${item.label}`}>{index > 0 && <span aria-hidden="true">›</span>}{item.to ? <ContextLink to={item.to}>{item.label}</ContextLink> : <span aria-current={index === items.length - 1 ? 'page' : undefined}>{item.label}</span>}</li>)}</ol></nav>;
}
export function ContextLink({to, children, className = '', title}: {to: string; children: ReactNode; className?: string; title?: string}) {
  return useInRouterContext() ? <Link title={title} className={`tl-action tl-action--secondary tl-link ${className}`} to={to}>{children}</Link> : <a title={title} className={`tl-action tl-action--secondary tl-link ${className}`} href={to}>{children}</a>;
}
export function ContextProjectLink({to, children, className, title}: {to: string; children: ReactNode; className?: string; title?: string}) {
  const location = useLocation(), releasePath = useReleasePath();
  return <ContextLink title={title} className={className} to={releasePath(withTaskOrigin(to, routeOrigin(location.pathname, location.search)))}>{children}</ContextLink>;
}
export function RouteTaskNavigation() {
  const location = useLocation(), task = routeTask(location.pathname);
  if (!task) return null;
  const parent = task.crumbs.at(-2);
  const fallback = location.pathname === '/demo/journey' ? HOME_ESCROW_RETURN : parent?.to ?? '/sepolia/projects';
  // Detail pages supply their own control beside their actual page context.
  const detail = /^\/(?:projects|founder\/projects)\//.test(location.pathname);
  return <section className="route-task-navigation mx-auto max-w-6xl px-4" aria-label={t().pageContext}>{!detail && <ContextualBack fallback={fallback} fallbackInBreadcrumb={task.crumbs.some(crumb => crumb.to === fallback)} label={location.pathname === '/demo/journey' ? t().escrowExplained : parent?.label ?? t().projectList}/>}<Breadcrumbs items={task.crumbs}/>{location.pathname !== '/demo/journey' && <p>{task.objective}</p>}</section>;
}
