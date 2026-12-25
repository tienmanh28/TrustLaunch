import {useEffect} from 'react';
import {useLocation} from 'react-router-dom';
import {fullTitle, SITE, type PageMeta} from '../../app/pageMeta';
import {isOwnerReview} from '../../app/presentation';
import {messages, useLocale} from '../../i18n';

/**
 * Main pages of the public website have a fixed title and description. A page that shows something particular (a query,
 * a project, a research case) is named by its own visible heading, which lazy pages supply after navigation.
 */
export function RoutePageTitle() {
  const {pathname, search} = useLocation(), locale = useLocale();
  useEffect(() => {
    const pages: Record<string, PageMeta> = messages('core').pageMeta;
    const extra = new URLSearchParams(search); extra.delete('lang');
    const meta = isOwnerReview() ? pages[pathname] : undefined;
    if (isOwnerReview()) document.querySelector('meta[name="description"]')?.setAttribute('content', (meta ?? pages['/']).description);
    if (meta && !extra.size) {document.title = fullTitle(meta.title); return;}
    document.title = SITE;
    const workspace = document.querySelector('main.workspace');
    if (!workspace) return;
    const update = () => {
      const heading = workspace.querySelector('h1')?.textContent?.trim();
      document.title = heading ? `${heading} | ${SITE}` : SITE;
    };
    const observer = new MutationObserver(update);
    observer.observe(workspace, {childList: true, characterData: true, subtree: true});
    update();
    return () => observer.disconnect();
  }, [pathname, search, locale]);
  return null;
}
