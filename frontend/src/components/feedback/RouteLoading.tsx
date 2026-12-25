import {useEffect, useState} from 'react';
import {messages} from '../../i18n';

const t = () => messages('core').routeLoading;

/**
 * Suspense fallback for lazy routes. A chunk request that stalls (the server keeps
 * the connection open and never answers) neither resolves nor rejects the import,
 * so neither the route nor its error boundary would ever render. After
 * ROUTE_LOAD_TIMEOUT_MS we say so and offer a reload. The import keeps running:
 * if the chunk does arrive, Suspense replaces this fallback as usual.
 */
export const ROUTE_LOAD_TIMEOUT_MS = 10_000;

export function RouteLoading({timeoutMs = ROUTE_LOAD_TIMEOUT_MS, reload = () => window.location.reload()}:
  {timeoutMs?: number; reload?: () => void}) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSlow(true), timeoutMs);
    return () => window.clearTimeout(timer);
  }, [timeoutMs]);
  if (!slow) return <p role="status" className="p-5">{t().loading}</p>;
  return <div role="alert" data-testid="route-load-timeout" className="m-5 max-w-xl space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-50">
    <p>{t().slow}</p>
    <button type="button" className="tl-action tl-action--secondary" onClick={() => reload()}>{t().reload}</button>
  </div>;
}
