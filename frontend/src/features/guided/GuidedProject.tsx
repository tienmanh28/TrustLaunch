import {AdvancedDetails, BeginnerTooltip, StepProgress} from './Guidance';
import {DeadlineDisplay} from './DeadlineDisplay';
import type {ProjectReviewSnapshot} from '../../blockchain/reviewModel';
import type {OnchainSnapshot} from '../../blockchain/types';
import {getProjectNextAction, projectJourney} from './model';
import {Button} from '../../components/ui/Button';
export function GuidedProject({snapshot, wallet, correctNetwork, verified, onAction, review, actionOpen = false}: {snapshot: OnchainSnapshot; wallet?: string; correctNetwork: boolean; verified: boolean; onAction: (type: string) => void; review?: ProjectReviewSnapshot; actionOpen?: boolean}) {
  const next = getProjectNextAction(snapshot, wallet, correctNetwork, review);
  return <section className="guided-card space-y-4" aria-label="Hướng dẫn dự án"><p>Vai trò của bạn: <strong>{next.role}</strong> · {wallet ? `${wallet.slice(0,6)}…${wallet.slice(-4)}` : 'Chưa kết nối ví'}</p>
    <StepProgress current={projectJourney(snapshot).some(s=>s.status==='current') ? projectJourney(snapshot).findIndex(s=>s.status==='current')+1 : 5} total={5} label={next.title}/><ol className="guided-journey">{projectJourney(snapshot).map(step => <li key={step.label} data-state={step.status} aria-current={step.status === 'current' ? 'step' : undefined}><strong>{step.status === 'completed' ? '✓' : step.status === 'attention' ? '!' : step.status === 'current' ? '●' : '○'} {step.label}</strong><small>{step.explanation}</small></li>)}</ol>
    {snapshot.projectState === 2 && <p role="status">Dự án đã mở hoàn tiền cho contributor.</p>}
    {snapshot.projectState === 0 && <p>Hạn huy động: <DeadlineDisplay timestamp={snapshot.fundingDeadline} now={snapshot.blockTimestamp}/></p>}
    {snapshot.projectState === 1 && snapshot.milestones[Number(snapshot.currentMilestoneId)] && <p>Milestone {Number(snapshot.currentMilestoneId)+1} / {snapshot.milestones.length} · Hạn: <DeadlineDisplay timestamp={snapshot.milestones[Number(snapshot.currentMilestoneId)].state === 2 ? snapshot.milestones[Number(snapshot.currentMilestoneId)].reviewDeadline : snapshot.milestones[Number(snapshot.currentMilestoneId)].state === 4 ? snapshot.milestones[Number(snapshot.currentMilestoneId)].retryDeadline : snapshot.milestones[Number(snapshot.currentMilestoneId)].submissionDeadline} now={snapshot.blockTimestamp}/></p>}
    <div aria-live="polite"><p className="section-eyebrow">BƯỚC TIẾP THEO</p><h2 className="text-xl font-bold">{next.title}</h2><p>{next.description}</p></div>
    {next.type !== 'wait' && !actionOpen && <Button disabled={!verified && !['connect','network'].includes(next.type)} onClick={() => onAction(next.type)} className="tl-action tl-action--primary">{next.title}</Button>}
    {!verified && wallet && <p role="status">Đang xác minh trạng thái và ví. Thao tác tài chính tạm khóa.</p>}
    <BeginnerTooltip term="Milestone"/><AdvancedDetails><p className="break-all">Creator: {snapshot.creator} · Reviewer: {snapshot.reviewer} · Block {snapshot.blockNumber.toString()}</p><p>Project state: {snapshot.projectState} · Milestone ID: {snapshot.currentMilestoneId.toString()}</p></AdvancedDetails><details><summary className="tl-action tl-action--disclosure">Điều gì bảo vệ khoản đóng góp?</summary><p>Tiền được giữ trong escrow và giải ngân theo milestone. Dấu vân tay bằng chứng và quyết định được ghi trên chain để đối chiếu. Hoàn tiền chỉ khả dụng khi hợp đồng chuyển dự án sang trạng thái hoàn tiền; dự án vẫn có rủi ro thực hiện.</p></details>
  </section>;
}
