import {Link, useLocation} from 'react-router-dom';
import {messages} from '../../i18n';

const t = () => messages('core').ownerReviewNotice;

/** Per-page data-source label for the published website. Navigation only; never grants authority. */
export function siteNotice(pathname: string): {label: string; text: string} {
  if (pathname === '/sepolia/create') return {label: 'RESTRICTED', text: t().restricted};
  if (pathname === '/credentials' || pathname === '/sepolia' || pathname.startsWith('/sepolia/'))
    return {label: 'SEPOLIA READ-ONLY', text: t().readOnly};
  if (pathname === '/phase5' || pathname === '/demo/journey')
    return {label: t().historyLabel, text: t().history};
  if (pathname === '/' || pathname === '/features') return {label: t().featuresLabel, text: t().features};
  if (pathname === '/about' || pathname === '/docs') return {label: t().aboutLabel, text: t().about};
  return {label: 'DEMO / SIMULATION', text: t().demo};
}

export function OwnerReviewNotice() {
  const {pathname} = useLocation();
  const {label, text} = siteNotice(pathname);
  return <aside role="note" aria-label={t().modeLabel} className="mx-auto max-w-6xl space-y-2 px-4 pt-5 text-sm">
    <strong className="inline-block rounded-full border border-sky-300 bg-sky-100 px-3 py-1 text-sky-900 dark:border-sky-700 dark:bg-sky-900 dark:text-sky-100">{label}</strong>
    <p>{text}</p>
    {pathname !== '/' && <Link className="tl-action tl-action--inline tl-link tl-link--inline" to="/">{t().chooseOther}</Link>}
  </aside>;
}
