import {formatTokenAmount} from '../../blockchain/tokenAmount';
import type {OnchainMilestone, OnchainSnapshot} from '../../blockchain/types';
import {activationOverdue} from '../../blockchain/actionAvailability';
import {Term} from '../../components/ui/Term';
import {DeadlineDisplay, formatDeadline} from '../guided/DeadlineDisplay';
import {MILESTONE_LABELS} from './projectLabels';
import './project-schedule.css';

const isFull = (snapshot: OnchainSnapshot) => snapshot.fundingGoal > 0n && snapshot.totalContributed >= snapshot.fundingGoal;

/** The one deadline that matters now, for the project overview. */
export function keyDeadline(snapshot: OnchainSnapshot): {label: string; value: string} {
  if (snapshot.projectState === 0) return isFull(snapshot) && typeof snapshot.activationDeadline === 'bigint'
    ? {label: 'Hạn kích hoạt', value: formatDeadline(snapshot.activationDeadline)}
    : {label: 'Hạn góp vốn', value: formatDeadline(snapshot.fundingDeadline)};
  const milestone = snapshot.projectState === 1 ? snapshot.milestones[Number(snapshot.currentMilestoneId)] : undefined;
  if (milestone?.state === 1) return {label: 'Hạn nộp bằng chứng', value: formatDeadline(milestone.submissionDeadline)};
  if (milestone?.state === 2) return {label: 'Hạn đánh giá', value: formatDeadline(milestone.reviewDeadline)};
  if (milestone?.state === 4) return {label: 'Hạn nộp lại', value: formatDeadline(milestone.retryDeadline)};
  return {label: 'Hạn hiện tại', value: 'Không có hạn đang chạy'};
}

function FundingWindow({snapshot}: {snapshot: OnchainSnapshot}) {
  const {activationDeadline, fundingDeadline, blockTimestamp: now} = snapshot;
  const full = isFull(snapshot), overdue = activationOverdue(snapshot);
  return <section className="schedule-window" aria-label="Hạn góp vốn và kích hoạt" data-overdue={full && overdue}>
    <dl>
      <div><dt>Hạn góp vốn</dt><dd><DeadlineDisplay timestamp={fundingDeadline} now={now}/></dd></div>
      {typeof activationDeadline === 'bigint' && <>
        <div><dt><Term termKey="activation-window">Có thể kích hoạt tới</Term></dt><dd><DeadlineDisplay timestamp={activationDeadline} now={now}/></dd></div>
        <div><dt>Có thể mở hoàn tiền từ</dt><dd>{full ? <>sau {formatDeadline(activationDeadline)}, nếu dự án vẫn chưa được kích hoạt</> : <>sau {formatDeadline(fundingDeadline)}, nếu chưa góp đủ vốn</>}</dd></div>
      </>}
    </dl>
    {activationDeadline === null && <p>Bản contract này không có hạn kích hoạt.</p>}
    {activationDeadline === undefined && <p>Chưa đọc được hạn kích hoạt.</p>}
    {full && overdue && <p className="schedule-overdue" data-testid="activation-overdue"><strong>Đã quá hạn kích hoạt.</strong> Dự án không thể bắt đầu nữa. Bất kỳ ví nào cũng có thể mở hoàn tiền; sau đó mỗi người góp tự nhận lại tiền của mình.</p>}
  </section>;
}

function milestoneDates(milestone: OnchainMilestone, active: boolean, now: bigint) {
  const when = (timestamp: bigint, running: boolean) => running ? <DeadlineDisplay timestamp={timestamp} now={now}/> : <span>{formatDeadline(timestamp)}</span>;
  return <dl>
    <div><dt>Hạn nộp bằng chứng</dt><dd>{when(milestone.submissionDeadline, active && milestone.state === 1)}</dd></div>
    <div><dt>Hạn đánh giá</dt><dd>{milestone.reviewDeadline > 0n ? when(milestone.reviewDeadline, active && milestone.state === 2) : 'Tính từ lúc nộp bằng chứng'}</dd></div>
    {milestone.retryDeadline > 0n && <div><dt>Hạn nộp lại</dt><dd>{when(milestone.retryDeadline, active && milestone.state === 4)}</dd></div>}
  </dl>;
}

/** Every deadline of the project, from one pinned block. Needs no wallet. */
export function ProjectSchedule({snapshot}: {snapshot: OnchainSnapshot}) {
  return <section className="project-schedule" aria-label="Lịch dự án">
    {snapshot.projectState === 0 && <FundingWindow snapshot={snapshot}/>}
    <h2>Các milestone và hạn chót</h2>
    <p className="schedule-note">Thời gian hiển thị theo giờ Việt Nam, đọc từ block {snapshot.blockNumber.toString()}.</p>
    <ol>{snapshot.milestones.map((milestone, index) => {
      const active = snapshot.projectState === 1 && BigInt(index) === snapshot.currentMilestoneId;
      return <li key={index} aria-current={active ? 'step' : undefined}>
        <div className="schedule-milestone-head"><strong>Milestone {index + 1}</strong><span>{MILESTONE_LABELS[milestone.state] ?? 'Chưa xác định'} · {formatTokenAmount(milestone.allocation)} mUSDC</span></div>
        {milestoneDates(milestone, active, snapshot.blockTimestamp)}
      </li>;
    })}</ol>
  </section>;
}
