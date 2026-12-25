import {CircleCheck, ExternalLink} from 'lucide-react';
import {explorerTransaction} from '../../blockchain/config';
import journey from './v2DemoJourney.json';
import './v2DemoJourney.css';
import {messages} from '../../i18n';

const t = () => messages('core').v2DemoJourney;

const WHO: Record<string, string> = {get creator() {return t().creator;}, get reviewer() {return t().reviewer;}, get helper() {return t().helper;}};
export const V2_DEMO_PROJECT = journey.projectId;
export const isV2Demo = (projectId?: string) => projectId?.toLowerCase() === V2_DEMO_PROJECT;

/**
 * The real transactions of the v2 demo project, in the order they happened. Saved data: every row was read back from
 * finalized blocks through two RPC providers (docs/evidence/v2-deploy-20261223), so it stays readable when Sepolia is not.
 */
export function V2DemoJourney() {
  return <section id="hanh-trinh" className="v2-journey" aria-labelledby="v2-journey-title">
    <h2 id="v2-journey-title"><CircleCheck size={22} aria-hidden="true"/>{t().title(journey.steps.length)}</h2>
    <p>{t().intro(journey.checkedAtBlock)}</p>
    <ol>{journey.steps.map(({who, tx, block}, index) => {const {title, change} = t().steps[index]; return <li key={tx} data-who={who}>
      <span className="v2-journey-number" aria-hidden="true">{index + 1}</span>
      <div><strong>{title}</strong><span className="v2-journey-who">{WHO[who]}</span><p>{change}</p>
        <a className="tl-link tl-link--inline" href={explorerTransaction(tx as `0x${string}`)} target="_blank" rel="noreferrer" aria-label={t().viewTransaction(index + 1, title)}>{tx.slice(0, 10)}…{tx.slice(-6)} · block {block} <ExternalLink size={14} aria-hidden="true"/></a></div>
    </li>;})}</ol>
    <p>{t().honest}</p>
  </section>;
}
