import {useState} from 'react';
import {Link, Navigate, useParams} from 'react-router-dom';
import {FlaskConical, RotateCcw} from 'lucide-react';
import {BEGINNER_PATH, BeginnerFlow} from './BeginnerFlow';
import {FLOWS, flowByPath} from './steps';
import type {Role} from './types';
import {getLocale, messages} from '../../i18n';
import {resetSimulation, SimWallet, useSimBackend} from './sim/useSimBackend';

const t = () => messages('core').simBeginnerPage;

const TIME = {
  vi: new Intl.DateTimeFormat('vi-VN', {day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit'}),
  en: new Intl.DateTimeFormat('en-GB', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'}),
};
function Simulated({role}: {role: Role}) {
  const {backend, prompt, now} = useSimBackend(role), [leaving, setLeaving] = useState(false);
  const banner = <aside className="bf-sim" aria-label={t().simulation}>
    <p><FlaskConical aria-hidden="true"/>{t().noWallet}</p>
    <p>{t().simulatedTime(<time dateTime={new Date(Number(now) * 1000).toISOString()}>{TIME[getLocale()].format(Number(now) * 1000)}</time>)}</p>
    <button type="button" className="tl-action tl-action--utility" aria-label={t().startOver} disabled={backend.busy} onClick={() => {setLeaving(false); resetSimulation();}}><RotateCcw aria-hidden="true"/><span>{t().startOver}</span></button>
    <nav aria-label={t().switchRole}>{Object.values(FLOWS).map(flow => <Link key={flow.role} data-role={flow.role} aria-current={flow.role === role ? 'page' : undefined} to={`${BEGINNER_PATH}/${flow.path}`}><flow.icon aria-hidden="true"/>{flow.person}</Link>)}</nav>
    {backend.note && <p className="bf-sim-note">{backend.note}</p>}</aside>;
  return <><BeginnerFlow role={role} backend={backend} leaving={leaving} onLeaving={setLeaving} banner={banner}/><SimWallet prompt={prompt}/></>;
}
export function SimBeginnerPage() {
  const flow = flowByPath(useParams().flow);
  return flow ? <Simulated key={flow.role} role={flow.role}/> : <Navigate to={BEGINNER_PATH} replace/>;
}
