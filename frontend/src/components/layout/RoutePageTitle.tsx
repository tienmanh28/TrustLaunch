import {useEffect} from 'react';
import {useLocation} from 'react-router-dom';

/** Lazy pages supply their own visible heading after navigation. */
export function RoutePageTitle() {
  const {pathname} = useLocation();
  useEffect(() => {
    document.title = 'TrustLaunch';
    const workspace = document.querySelector('main.workspace');
    if (!workspace) return;
    const update = () => {
      const heading = workspace.querySelector('h1')?.textContent?.trim();
      document.title = heading ? `${heading} | TrustLaunch` : 'TrustLaunch';
    };
    const observer = new MutationObserver(update);
    observer.observe(workspace, {childList: true, characterData: true, subtree: true});
    update();
    return () => observer.disconnect();
  }, [pathname]);
  return null;
}
