import {useEffect} from 'react';
import {useLocation} from 'react-router-dom';
import {fullTitle, PAGE_META, SITE} from '../../app/pageMeta';
import {isOwnerReview} from '../../app/presentation';

/**
 * Main pages of the public website have a fixed title and description. A page that shows something particular (a query,
 * a project, a research case) is named by its own visible heading, which lazy pages supply after navigation.
 */
export function RoutePageTitle() {
  const {pathname, search} = useLocation();
  useEffect(() => {
    const meta = isOwnerReview() ? PAGE_META[pathname] : undefined;
    if (isOwnerReview()) document.querySelector('meta[name="description"]')?.setAttribute('content', (meta ?? PAGE_META['/']).description);
    if (meta && !search) {document.title = fullTitle(meta.title); return;}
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
  }, [pathname, search]);
  return null;
}
