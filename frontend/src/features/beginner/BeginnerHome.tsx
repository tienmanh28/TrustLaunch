import {Link} from 'react-router-dom';
import {ArrowRight} from 'lucide-react';
import {BeKet} from './BeKet';
import {FLOWS} from './steps';
import {BEGINNER_PATH} from './policy';
import './beginner.css';
import {messages} from '../../i18n';

const t = () => messages('core').beginnerHome;
export function RoleCards() {
  return <ul className="bf-cards">{Object.values(FLOWS).map(({role, path, title, hook, icon: Icon, steps}) => <li key={role} data-role={role}><Link to={`${BEGINNER_PATH}/${path}`}>
    <span className="bf-tile"><Icon aria-hidden="true"/></span><strong>{title}</strong><span>{hook}</span><em>{t().stepCount(steps.filter(step => !step.optional).length)}<ArrowRight aria-hidden="true" style={{display: 'inline', verticalAlign: 'middle'}}/></em></Link></li>)}</ul>;
}
export function BeginnerHome({simulated = false}: {simulated?: boolean}) {
  return <div className="tl-page-surface bf-home"><header className="bf-home-head"><BeKet/><div><h1>{t().whatToday}</h1>
      <p>{t().meetVaulty}</p>
      {simulated && <p>{t().onlySimulation}</p>}</div></header>
    <RoleCards/>
    <p><Link className="tl-link tl-link--inline" to="/sepolia/projects">{t().justLook}</Link></p></div>;
}
