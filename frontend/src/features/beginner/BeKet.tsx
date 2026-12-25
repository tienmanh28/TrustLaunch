import {messages} from '../../i18n';

const t = () => messages('core').beKet;
export type Mood = 'hi' | 'wait' | 'yay' | 'oops';
/** Bé Két, the little vault that guides beginners. Decorative: the text next to it carries the meaning. */
export function BeKet({mood = 'hi', className = 'beket'}: {mood?: Mood; className?: string}) {
  const ink = '#0b1c49', line = {fill: 'none', stroke: ink, strokeLinecap: 'round' as const}, arm = {fill: 'none', stroke: 'var(--bf-role)', strokeWidth: 7, strokeLinecap: 'round' as const};
  return <svg className={className} viewBox="0 0 120 116" aria-hidden="true" focusable="false" data-mood={mood}>
    <ellipse cx="60" cy="108" rx="38" ry="5" fill="currentColor" opacity=".12"/>
    <path {...arm} d={mood === 'yay' ? 'M98 62q12-4 11-18M22 62q-12-4-11-18' : `${mood === 'hi' ? 'M98 66q13-4 11-18' : 'M98 70q9 4 8 13'}M22 70q-9 4-8 13`}/>
    <rect x="35" y="94" width="15" height="12" rx="5" fill="var(--bf-role)"/><rect x="70" y="94" width="15" height="12" rx="5" fill="var(--bf-role)"/>
    <rect x="20" y="28" width="80" height="72" rx="22" fill="var(--bf-role)"/><rect x="49" y="31.5" width="22" height="4.4" rx="2.2" fill={ink} opacity=".55"/>
    <rect x="30" y="41" width="60" height="50" rx="16" fill="#fff"/>
    {mood === 'hi' && <><circle cx="48" cy="58" r="4.6" fill={ink}/><circle cx="72" cy="58" r="4.6" fill={ink}/><path {...line} strokeWidth="3.2" d="M52 69q8 8 16 0"/>
      <circle cx="60" cy="14" r="9" fill="#ffc83d"/><circle cx="60" cy="14" r="5.4" fill="none" stroke="#d99300" strokeWidth="2"/></>}
    {mood === 'wait' && <><path {...line} strokeWidth="3" d="M43 58q5 4 10 0M67 58q5 4 10 0"/><circle cx="60" cy="71" r="3" fill={ink}/>
      <path fill="none" stroke="var(--bf-role)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" d="M92 20h9l-9 10h9M104 6h6l-6 7h6"/></>}
    {mood === 'yay' && <><path {...line} strokeWidth="3.4" d="M43 60q5-8 10 0M67 60q5-8 10 0"/><path fill={ink} d="M50 68h20q-2 12-10 12t-10-12z"/>
      <circle cx="22" cy="22" r="5" fill="#ffc83d"/><circle cx="98" cy="18" r="6" fill="#ffc83d"/><circle cx="60" cy="10" r="7" fill="#ffc83d"/>
      <path fill="none" stroke="var(--bf-role)" strokeWidth="3" strokeLinecap="round" d="M38 12l3 6M82 8l-3 6M10 44l6 2M110 42l-6 2"/></>}
    {mood === 'oops' && <><circle cx="48" cy="60" r="4" fill={ink}/><circle cx="72" cy="60" r="4" fill={ink}/><path {...line} strokeWidth="3" d="M42 54l9-3M78 54l-9-3"/><path {...line} strokeWidth="3.2" d="M53 74q7-6 14 0"/></>}
    <circle cx="40" cy="69" r="4.5" fill="#ff9fb2" opacity=".7"/><circle cx="80" cy="69" r="4.5" fill="#ff9fb2" opacity=".7"/>
  </svg>;
}
/** The badge a finished project gives its creator. The words next to it say the same. */
export function Badge({title}: {title?: string}) {
  return <figure className="bf-badge"><svg viewBox="0 0 120 132" aria-hidden="true" focusable="false">
    <path d="M40 78 28 126l18-8 10 13 10-46zM80 78l12 48-18-8-10 13-10-46z" fill="var(--bf-role)" opacity=".55"/>
    <circle cx="60" cy="52" r="46" fill="var(--bf-role)"/><circle cx="60" cy="52" r="37" fill="#ffc83d"/><circle cx="60" cy="52" r="37" fill="none" stroke="#0b1c49" strokeOpacity=".25" strokeWidth="2"/>
    <path d="m43 53 12 12 23-25" fill="none" stroke="#0b1c49" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round"/></svg>
    <figcaption><strong>{title ?? t().yourProject}</strong><span>{t().completionBadge}</span></figcaption></figure>;
}
