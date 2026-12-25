import {Coins, Layers, FileCheck2, Clock3, ArrowDownRight} from 'lucide-react';
import {numberLocale} from '../../utils/format';
import {ProgressBar} from './ProgressBar';
import {messages} from '../../i18n';

const t = () => messages('sepolia').projectFundingOverview;
export function ProjectFundingOverview({state, funded, goal, percentage, milestone, milestoneState, evidence, deadline, deadlineLabel, credit, refund}: {
  state: string; funded: string; goal: string; percentage: number; milestone: string; milestoneState: string; evidence: boolean; deadline: string; deadlineLabel: string; credit: string; refund: string;
}) {
  return <section className="funding-overview" aria-label={t().label}>
    <div className="funding-overview-main"><div className="section-eyebrow"><Coins size={15}/>{t().heading}</div><div className="funding-total">{funded}<span> / {goal} mUSDC</span></div><ProgressBar percentage={percentage}/><div className="funding-state"><span>{t().state(state)}</span><span>{t().percent(percentage.toLocaleString(numberLocale(), {maximumFractionDigits: 2}))}</span></div></div>
    <div className="funding-summary-grid">
      <div><Layers size={18}/><small>{t().milestone}</small><strong>{milestone} · {milestoneState}</strong></div>
      <div><FileCheck2 size={18}/><small>{t().evidence}</small><strong>{evidence ? t().recorded : t().notSubmitted}</strong></div>
      <div><Clock3 size={18}/><small>{deadlineLabel}</small><strong>{deadline}</strong></div>
      <div><ArrowDownRight size={18}/><small>{t().credit}</small><strong>{credit} mUSDC</strong><span>{t().refundPool(refund)}</span></div>
    </div>
  </section>;
}
