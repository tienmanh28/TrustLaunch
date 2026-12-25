import {useEffect, useRef} from 'react';
import {Link, useLocation} from 'react-router-dom';
import {isFeatureActive, sectionOf, sectionTabs, siteSections} from './featureCatalog';
import {messages} from '../../i18n';

const t = () => messages('core').sectionTabs;

/** Pages of the current menu section. They are links, because each one is a page with its own address. */
export function SectionTabs() {
  const {pathname, search} = useLocation(), section = sectionOf(pathname), list = useRef<HTMLUListElement>(null);
  const tabs = section ? sectionTabs[section] : [];
  // On a phone the row scrolls sideways; keep the current page in view without moving the page itself.
  useEffect(() => {
    const row = list.current, active = row?.querySelector<HTMLElement>('[aria-current]');
    if (row && active) row.scrollLeft = active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2;
  }, [pathname]);
  if (tabs.length < 2) return null;
  return <nav className="section-tabs" aria-label={t().label(siteSections.find(x => x.id === section)!.nav)}>
    <ul ref={list}>{tabs.map(tab => {
      const active = isFeatureActive(tab, pathname, search), Icon = tab.icon;
      return <li key={tab.id}><Link to={tab.href} aria-current={active ? pathname === tab.href ? 'page' : 'true' : undefined}><Icon size={16} aria-hidden="true"/>{tab.nav}</Link></li>;
    })}</ul>
  </nav>;
}
