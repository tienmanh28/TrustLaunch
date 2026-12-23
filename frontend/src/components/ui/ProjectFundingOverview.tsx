import {Coins, Layers, FileCheck2, Clock3, ArrowDownRight} from 'lucide-react';
import {ProgressBar} from './ProgressBar';
export function ProjectFundingOverview({state, funded, goal, percentage, milestone, milestoneState, evidence, deadline, deadlineLabel, credit, refund}: {
  state: string; funded: string; goal: string; percentage: number; milestone: string; milestoneState: string; evidence: boolean; deadline: string; deadlineLabel: string; credit: string; refund: string;
}) {
  return <section className="funding-overview" aria-label="Tổng quan vốn và milestone">
    <div className="funding-overview-main"><div className="section-eyebrow"><Coins size={15}/>ĐÃ GÓP / MỤC TIÊU</div><div className="funding-total">{funded}<span> / {goal} mUSDC</span></div><ProgressBar percentage={percentage}/><div className="funding-state"><span>Trạng thái: <strong>{state}</strong></span><span>{percentage.toLocaleString('vi-VN', {maximumFractionDigits: 2})}% mục tiêu</span></div></div>
    <div className="funding-summary-grid">
      <div><Layers size={18}/><small>Milestone hiện tại</small><strong>{milestone} · {milestoneState}</strong></div>
      <div><FileCheck2 size={18}/><small>Bằng chứng</small><strong>{evidence ? 'Đã ghi nhận on-chain' : 'Chưa nộp bằng chứng'}</strong></div>
      <div><Clock3 size={18}/><small>{deadlineLabel}</small><strong>{deadline}</strong></div>
      <div><ArrowDownRight size={18}/><small>Khoản giải ngân đã ghi nhận</small><strong>{credit} mUSDC</strong><span>{refund} mUSDC quỹ hoàn tiền còn lại</span></div>
    </div>
  </section>;
}
