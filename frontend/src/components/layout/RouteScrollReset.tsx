import { useEffect, useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

/** The workspace uses document scrolling, shared by every route in AppLayout. */
export function RouteScrollReset() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    const previous = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    return () => { window.history.scrollRestoration = previous; };
  }, []);

  useLayoutEffect(() => {
    // React Router changes hashes with pushState; the browser does not scroll
    // automatically. Lazy pages may mount the destination after navigation.
    if (hash) {
      let id: string;
      try {id = decodeURIComponent(hash.slice(1));} catch {return;}
      let frame: number | undefined;
      let stopped = false;
      const seek = () => {
        if (stopped) return;
        if (frame !== undefined) cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          document.getElementById(id)?.scrollIntoView?.({block: 'start', behavior: 'instant'});
        });
      };
      // Registry/escrow reads can resize content above an existing destination.
      // Follow those initial shifts, but stop immediately when the user interacts.
      const observer = new MutationObserver(seek);
      observer.observe(document.body, {childList: true, subtree: true});
      const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(seek);
      resize?.observe(document.body);
      const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
      const stop = () => {
        stopped = true;
        observer.disconnect(); resize?.disconnect();
        if (frame !== undefined) cancelAnimationFrame(frame);
        events.forEach(event => window.removeEventListener(event, stop));
      };
      events.forEach(event => window.addEventListener(event, stop, {passive: true}));
      const timeout = setTimeout(stop, 10000);
      seek();
      return () => {stop(); clearTimeout(timeout);};
    }

    // `auto` otherwise inherits the document's CSS smooth-scroll behavior.
    const root = document.documentElement;
    const previous = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    root.style.scrollBehavior = previous;
  }, [pathname, hash]);

  return null;
}
