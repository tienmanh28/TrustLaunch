import {useId, type CSSProperties} from 'react';
import {Coins, FileCheck2, Network, ShieldCheck, CheckCheck, RotateCcw, Layers} from 'lucide-react';

/** Deterministic artwork only; state labels and protocol mappings remain with callers. */
export function ProjectVisual({id, state, category, className = ''}: {id: string; state?: string; category?: string; className?: string}) {
  const uid = useId().replace(/:/g, '');
  const seed = [...id].reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const hue = state === 'COMPLETED' || state === 'Completed' ? 160 + seed % 30
    : state === 'TERMINATED' || state === 'Refundable' ? 8 + seed % 25 : 225 + seed % 45;
  const Icon = state === 'FUNDING' || state === 'Funding' ? Coins
    : state === 'VOTING' || state === 'Reviewing' ? ShieldCheck
    : state === 'Submitted' ? FileCheck2
    : state === 'COMPLETED' || state === 'Completed' ? CheckCheck
    : state === 'TERMINATED' || state === 'Refundable' ? RotateCcw
    : state === 'IN_PROGRESS' || state === 'Active' ? Network : Layers;
  return <div className={`project-visual ${className}`} style={{'--art-hue': hue} as CSSProperties} aria-hidden="true">
    <svg viewBox="0 0 420 220" preserveAspectRatio="xMidYMid slice">
      <defs><linearGradient id={`${uid}-plate`} x2="1" y2="1"><stop stopColor="#ece5ff" stopOpacity=".8"/><stop offset="1" stopColor="#46d5ff" stopOpacity=".15"/></linearGradient><radialGradient id={`${uid}-glow`}><stop stopColor="#6ad7ff" stopOpacity=".3"/><stop offset="1" stopColor="#6ad7ff" stopOpacity="0"/></radialGradient></defs>
      <circle cx={210 + seed % 50} cy="110" r="175" fill={`url(#${uid}-glow)`}/>
      <g stroke="#b4c9ff" strokeOpacity=".14" fill="none">{[35,75,115,155,195,235,275,315,355,395].map(x => <path key={x} d={`M${x} 0v220M0 ${x / 2}h420`}/>)}<ellipse cx="210" cy="135" rx="145" ry="53"/><ellipse cx="210" cy="135" rx="115" ry="42"/></g>
      <g fill="none" stroke="#88cfff" strokeOpacity=".45"><path d="M35 130H92L147 100M385 75H322L273 104M72 185H140L190 157M350 180H300L255 149"/>{[[35,130],[385,75],[72,185],[350,180]].map(([x,y]) => <circle key={x} cx={x} cy={y} r="4" fill="#b9edff"/>)}</g>
      <g transform={`translate(${seed % 17 - 8},0)`}><path d="M135 128L210 100L285 128L210 161Z" fill="#7960ff" fillOpacity=".24" stroke="#917cff"/><path d="M135 145L210 173L285 145" fill="none" stroke="#7c82ff" strokeOpacity=".4"/><path d="M135 76L210 48L285 76L210 104Z" fill={`url(#${uid}-plate)`} stroke="#ded7ff" strokeOpacity=".7"/><path d="M135 76V128L210 156V104Z" fill="#8d79ff" fillOpacity=".18" stroke="#b4a7ff" strokeOpacity=".55"/><path d="M285 76V128L210 156V104Z" fill="#5dcfff" fillOpacity=".16" stroke="#93dcff" strokeOpacity=".55"/></g>
    </svg>
    <div className="project-visual-icon"><Icon size={30} strokeWidth={1.5}/></div>
    <span className="project-visual-code">{category ?? 'VERIFIABLE FUNDING'}<span>#{id.slice(-6)}</span></span>
  </div>;
}
