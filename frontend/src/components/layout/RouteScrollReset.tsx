import {useEffect, useLayoutEffect, useRef} from 'react';
import {useLocation, useNavigationType} from 'react-router-dom';
type Reading = {x: number; y: number; details: boolean[]};
/** Entry-keyed reading metadata; the browser/router owns the navigation stack. */
export function RouteScrollReset() {
  const {pathname, hash, key} = useLocation(),
    action = useNavigationType();
  const current = useRef(key),
    previousPath = useRef('');
  const positions = useRef<Record<string, Reading>>(
    (() => {
      try {
        return JSON.parse(
          sessionStorage.getItem('trustlaunch:reading:v1') || '{}',
        );
      } catch {
        return {};
      }
    })(),
  );
  useEffect(() => {
    const old = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    const save = () => {
      if (document.body.style.position === 'fixed') return;
      positions.current[current.current] = {
        x: scrollX,
        y: scrollY,
        details: Array.from(
          document.querySelectorAll<HTMLDetailsElement>('main details'),
        ).map((d) => d.open),
      };
      const keys = Object.keys(positions.current);
      if (keys.length > 80) delete positions.current[keys[0]];
      try {
        sessionStorage.setItem(
          'trustlaunch:reading:v1',
          JSON.stringify(positions.current),
        );
      } catch {
        /* private browser storage */
      }
    };
    window.addEventListener('scroll', save, {passive: true});
    window.addEventListener('pagehide', save);
    document.addEventListener('toggle', save, true);
    return () => {
      history.scrollRestoration = old;
      window.removeEventListener('scroll', save);
      window.removeEventListener('pagehide', save);
      document.removeEventListener('toggle', save, true);
    };
  }, []);
  useLayoutEffect(() => {
    const samePath = previousPath.current === pathname + hash;
    previousPath.current = pathname + hash;
    current.current = key;
    const saved = action === 'POP' ? positions.current[key] : undefined;
    let id = '';
    try {
      id = decodeURIComponent(hash.slice(1));
    } catch {
      /* malformed hash */
    }
    if (!saved && !id) {
      if (!samePath) window.scrollTo({top: 0, left: 0, behavior: 'instant'});
      return;
    }
    let frame: number | undefined,
      stopped = false;
    const seek = () => {
      if (stopped) return;
      if (frame !== undefined) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (saved) {
          document
            .querySelectorAll<HTMLDetailsElement>('main details')
            .forEach((d, i) => {
              if (saved.details[i] !== undefined && d.open !== saved.details[i])
                d.open = saved.details[i];
            });
          window.scrollTo({top: saved.y, left: saved.x, behavior: 'instant'});
        } else
          document
            .getElementById(id)
            ?.scrollIntoView?.({block: 'start', behavior: 'instant'});
      });
    };
    const observer = new MutationObserver(seek);
    observer.observe(document.body, {childList: true, subtree: true});
    const resize =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(seek);
    resize?.observe(document.body);
    const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;
    const stop = () => {
      stopped = true;
      observer.disconnect();
      resize?.disconnect();
      if (frame !== undefined) cancelAnimationFrame(frame);
      events.forEach((e) => window.removeEventListener(e, stop));
    };
    events.forEach((e) => window.addEventListener(e, stop, {passive: true}));
    const timeout = setTimeout(stop, 10000);
    seek();
    return () => {
      stop();
      clearTimeout(timeout);
    };
  }, [pathname, hash, key, action]);
  return null;
}
