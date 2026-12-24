import {Link} from 'react-router-dom';
import {ArrowRight} from 'lucide-react';
import {BeKet} from './BeKet';
import {FLOWS} from './steps';
import {BEGINNER_PATH} from './policy';
import './beginner.css';
export function RoleCards() {
  return <ul className="bf-cards">{Object.values(FLOWS).map(({role, path, title, hook, icon: Icon, steps}) => <li key={role} data-role={role}><Link to={`${BEGINNER_PATH}/${path}`}>
    <span className="bf-tile"><Icon aria-hidden="true"/></span><strong>{title}</strong><span>{hook}</span><em>{steps.filter(step => !step.optional).length} bước <ArrowRight aria-hidden="true" style={{display: 'inline', verticalAlign: 'middle'}}/></em></Link></li>)}</ul>;
}
export function BeginnerHome({simulated = false}: {simulated?: boolean}) {
  return <div className="tl-page-surface bf-home"><header className="bf-home-head"><BeKet/><div><h1>Hôm nay bạn muốn làm gì?</h1>
      <p>Mình là bé Két. Mình giữ tiền cho tới khi công việc được làm xong thật. Chọn một việc, mình dẫn bạn đi từng bước.</p>
      {simulated && <p><strong>Đây là bản MÔ PHỎNG.</strong> Bạn không cần ví, không có tiền thật và không có gì được gửi lên blockchain.</p>}</div></header>
    <RoleCards/>
    <p><Link className="tl-link tl-link--inline" to="/sepolia/projects">Chỉ muốn xem, không cần ví</Link></p></div>;
}
