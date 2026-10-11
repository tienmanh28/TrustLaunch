import {useId} from 'react';
import {Coins, FileCheck2, ShieldCheck, Link2} from 'lucide-react';
export function ProtocolVisual() {
  const uid = useId().replace(/:/g, '');
  return <div className="protocol-visual protocol-visual-premium" role="img" aria-label="Vốn trong escrow, bằng chứng milestone, xác minh bởi reviewer độc lập">
    <svg className="protocol-scene" viewBox="0 0 400 340" aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-top`} x2="1" y2="1"><stop stopColor="#d5c9ff"/><stop offset="1" stopColor="#8753ff"/></linearGradient>
        <linearGradient id={`${uid}-left`} x2="1" y2="1"><stop stopColor="#a18aff" stopOpacity=".8"/><stop offset="1" stopColor="#5f2cff" stopOpacity=".65"/></linearGradient>
        <linearGradient id={`${uid}-right`} x2="0" y2="1"><stop stopColor="#6740ff" stopOpacity=".9"/><stop offset="1" stopColor="#bfd7ff" stopOpacity=".8"/></linearGradient>
        <radialGradient id={`${uid}-aura`}><stop stopColor="#8966ff" stopOpacity=".35"/><stop offset="1" stopColor="#8966ff" stopOpacity="0"/></radialGradient>
      </defs>
      <ellipse cx="200" cy="210" rx="180" ry="125" fill={`url(#${uid}-aura)`}/>
      <path d="M26 208Q18 197 31 188L185 95Q199 87 215 96L371 188Q386 198 372 208L215 307Q201 318 185 308Z" fill="#bbd4ff" fillOpacity=".4"/>
      <path d="M63 225L200 306L337 225" fill="none" stroke="#fff" strokeWidth="2" strokeOpacity=".45"/>
      {[[107,126,54,.65],[250,126,54,.65],[161,194,54,.8],[161,82,78,1]].map(([x,y,w,opacity],i) => <g key={i} opacity={opacity} stroke="#ede7ff" strokeWidth="1" strokeLinejoin="round">
        <path d={`M${x} ${y}l${w/2} -${w*.58}l${w} ${w*.58}l-${w/2} ${w*.58}Z`} fill={`url(#${uid}-top)`}/>
        <path d={`M${x} ${y}l${w} ${w*.58}v${w}l-${w} -${w*.58}Z`} fill={`url(#${uid}-left)`}/>
        <path d={`M${x+w} ${y+w*.58}l${w/2} -${w*.58}v${w}l-${w/2} ${w*.58}Z`} fill={`url(#${uid}-right)`}/>
      </g>)}
      <path d="M200 144L224 155V181Q224 208 200 224Q176 208 176 181V155Z" fill="#e7efff" fillOpacity=".9" stroke="#fff" strokeWidth="3"/>
      <path d="M188 181l9 9l16 -21" fill="none" stroke="#6546ff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
    {[{icon: ShieldCheck, title: 'Secure Escrow'}, {icon: Coins, title: 'Milestone Release'}, {icon: FileCheck2, title: 'On-chain Verify'}, {icon: Link2, title: 'Transparent'}].map(({icon: Icon, title}, i) => <div className={`cube-caption cube-caption-${i}`} key={title}><Icon size={14}/><strong>{title}</strong></div>)}
  </div>;
}
