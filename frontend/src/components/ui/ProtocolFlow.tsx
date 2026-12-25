import {useGuidedMode} from '../../features/guided/GuidedMode';
import {Coins, FileCheck2, ShieldCheck, ArrowUpRight} from 'lucide-react';
import {messages} from '../../i18n';

const t = () => messages('sepolia').protocolFlow;
export function ProtocolFlow() {
  const {advanced} = useGuidedMode();
  const steps = [
    {icon: Coins, title: t().fundTitle, body: t().fundText, state: t().fundState},
    {icon: FileCheck2, title: t().workTitle, body: t().workText, state: t().workState},
    {icon: ShieldCheck, title: t().reviewTitle, body: t().reviewText, state: t().reviewState},
    {icon: ArrowUpRight, title: t().payTitle, body: t().payText, state: t().payState},
  ];
  return <div className="protocol-flow" aria-label={t().label}>{steps.map(({icon: Icon,title,body,state},i) => <div className="flow-stage" key={title}><div className="flow-node"><Icon size={24} aria-hidden="true"/><span>0{i+1}</span></div><h3>{title}</h3><p>{body}</p>{advanced && <small>{state}</small>}</div>)}</div>;
}
