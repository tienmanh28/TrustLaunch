import {formatTokenAmount} from '../../blockchain/tokenAmount';
import type {OnchainMilestone, OnchainSnapshot} from '../../blockchain/types';
import {activationOverdue} from '../../blockchain/actionAvailability';
import {Term} from '../../components/ui/Term';
import {DeadlineDisplay, formatDeadline} from '../guided/DeadlineDisplay';
import {MILESTONE_LABELS} from './projectLabels';
import './project-schedule.css';
import {messages} from '../../i18n';

const t = () => messages('sepolia').projectSchedule;

const isFull = (snapshot: OnchainSnapshot) => snapshot.fundingGoal > 0n && snapshot.totalContributed >= snapshot.fundingGoal;

/** The one deadline that matters now, for the project overview. */
export function keyDeadline(snapshot: OnchainSnapshot): {label: string; value: string} {
  if (snapshot.projectState === 0) return isFull(snapshot) && typeof snapshot.activationDeadline === 'bigint'
    ? {label: t().activationDeadline, value: formatDeadline(snapshot.activationDeadline)}
    : {label: t().fundingDeadline, value: formatDeadline(snapshot.fundingDeadline)};
  const milestone = snapshot.projectState === 1 ? snapshot.milestones[Number(snapshot.currentMilestoneId)] : undefined;
  if (milestone?.state === 1) return {label: t().submissionDeadline, value: formatDeadline(milestone.submissionDeadline)};
  if (milestone?.state === 2) return {label: t().reviewDeadline, value: formatDeadline(milestone.reviewDeadline)};
  if (milestone?.state === 4) return {label: t().retryDeadline, value: formatDeadline(milestone.retryDeadline)};
  return {label: t().currentDeadline, value: t().noDeadline};
}

function FundingWindow({snapshot}: {snapshot: OnchainSnapshot}) {
  const {activationDeadline, fundingDeadline, blockTimestamp: now} = snapshot;
  const full = isFull(snapshot), overdue = activationOverdue(snapshot);
  return <section className="schedule-window" aria-label={t().windowLabel} data-overdue={full && overdue}>
    <dl>
      <div><dt>{t().fundingDeadline}</dt><dd><DeadlineDisplay timestamp={fundingDeadline} now={now}/></dd></div>
      {typeof activationDeadline === 'bigint' && <>
        <div><dt><Term termKey="activation-window">{t().activateUntil}</Term></dt><dd><DeadlineDisplay timestamp={activationDeadline} now={now}/></dd></div>
        <div><dt>{t().refundFrom}</dt><dd>{full ? <>{t().afterActivation(formatDeadline(activationDeadline))}</> : <>{t().afterFunding(formatDeadline(fundingDeadline))}</>}</dd></div>
      </>}
    </dl>
    {activationDeadline === null && <p>{t().noActivationDeadline}</p>}
    {activationDeadline === undefined && <p>{t().activationUnread}</p>}
    {full && overdue && <p className="schedule-overdue" data-testid="activation-overdue">{t().overdue}</p>}
  </section>;
}

function milestoneDates(milestone: OnchainMilestone, active: boolean, now: bigint) {
  const when = (timestamp: bigint, running: boolean) => running ? <DeadlineDisplay timestamp={timestamp} now={now}/> : <span>{formatDeadline(timestamp)}</span>;
  return <dl>
    <div><dt>{t().submissionDeadline}</dt><dd>{when(milestone.submissionDeadline, active && milestone.state === 1)}</dd></div>
    <div><dt>{t().reviewDeadline}</dt><dd>{milestone.reviewDeadline > 0n ? when(milestone.reviewDeadline, active && milestone.state === 2) : t().fromSubmission}</dd></div>
    {milestone.retryDeadline > 0n && <div><dt>{t().retryDeadline}</dt><dd>{when(milestone.retryDeadline, active && milestone.state === 4)}</dd></div>}
  </dl>;
}

/** Every deadline of the project, from one pinned block. Needs no wallet. */
export function ProjectSchedule({snapshot}: {snapshot: OnchainSnapshot}) {
  return <section className="project-schedule" aria-label={t().label}>
    {snapshot.projectState === 0 && <FundingWindow snapshot={snapshot}/>}
    <h2>{t().heading}</h2>
    <p className="schedule-note">{t().timeNote(snapshot.blockNumber.toString())}</p>
    <ol>{snapshot.milestones.map((milestone, index) => {
      const active = snapshot.projectState === 1 && BigInt(index) === snapshot.currentMilestoneId;
      return <li key={index} aria-current={active ? 'step' : undefined}>
        <div className="schedule-milestone-head"><strong>Milestone {index + 1}</strong><span>{MILESTONE_LABELS[milestone.state] ?? t().unknown} · {formatTokenAmount(milestone.allocation)} mUSDC</span></div>
        {milestoneDates(milestone, active, snapshot.blockTimestamp)}
      </li>;
    })}</ol>
  </section>;
}
