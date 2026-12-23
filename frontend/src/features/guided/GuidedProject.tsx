import {ReviewerTrustNotice} from './ReviewerTrustNotice';
import {AdvancedDetails, BeginnerTooltip} from './Guidance';
import {ObservedProgress} from '../taskFlow/ProjectContextHeader';
import {DeadlineDisplay} from './DeadlineDisplay';
import type {ProjectReviewSnapshot} from '../../blockchain/reviewModel';
import type {OnchainSnapshot} from '../../blockchain/types';
import {getProjectNextAction} from './model';
import {Button} from '../../components/ui/Button';
import type {ReactNode} from 'react';
/** `fundBlocked`: why contributing is closed (known issue G2-H1). Shown to every role; disables only the contribute step. */
export function GuidedProject({snapshot, wallet, correctNetwork, verified, onAction, review, actionOpen = false, fundBlocked}: {snapshot: OnchainSnapshot; wallet?: string; correctNetwork: boolean; verified: boolean; onAction: (type: string) => void; review?: ProjectReviewSnapshot; actionOpen?: boolean; fundBlocked?: ReactNode}) {
  const next = getProjectNextAction(snapshot, wallet, correctNetwork, review);
  const blocked = next.type === 'fund' && Boolean(fundBlocked);
  return <section className="guided-card space-y-4" aria-label="Hướng dẫn dự án"><p>Vai trò của ví: <strong>{next.role === 'Viewer' ? 'Khách xem' : next.role}</strong> · {wallet ? `${wallet.slice(0,6)}…${wallet.slice(-4)}` : 'Chưa kết nối ví'}</p>
    <ObservedProgress snapshot={snapshot}/>
    {snapshot.projectState === 2 && <p role="status">Dự án đã mở hoàn tiền cho contributor.</p>}
    {snapshot.projectState === 0 && <p>Hạn huy động: <DeadlineDisplay timestamp={snapshot.fundingDeadline} now={snapshot.blockTimestamp}/></p>}
    {snapshot.projectState === 0 && typeof snapshot.activationDeadline === 'bigint' && <p>Hạn kích hoạt: <DeadlineDisplay timestamp={snapshot.activationDeadline} now={snapshot.blockTimestamp}/></p>}
    {snapshot.projectState === 1 && snapshot.milestones[Number(snapshot.currentMilestoneId)] && <p>Milestone {Number(snapshot.currentMilestoneId)+1} / {snapshot.milestones.length} · Hạn: <DeadlineDisplay timestamp={snapshot.milestones[Number(snapshot.currentMilestoneId)].state === 2 ? snapshot.milestones[Number(snapshot.currentMilestoneId)].reviewDeadline : snapshot.milestones[Number(snapshot.currentMilestoneId)].state === 4 ? snapshot.milestones[Number(snapshot.currentMilestoneId)].retryDeadline : snapshot.milestones[Number(snapshot.currentMilestoneId)].submissionDeadline} now={snapshot.blockTimestamp}/></p>}
    <div aria-live="polite"><p className="section-eyebrow">BƯỚC TIẾP THEO</p><h2 className="text-xl font-bold">{next.title}</h2><p>{next.description}</p></div>
    {fundBlocked}
    {next.type !== 'wait' && !actionOpen && <Button disabled={blocked || (!verified && !['connect','network'].includes(next.type))} onClick={() => onAction(next.type)} className="tl-action tl-action--primary task-primary">{next.title}</Button>}
    {next.type === 'wait' && <a className="tl-action tl-action--primary tl-link task-primary" href="#project-progress">Theo dõi trạng thái dự án</a>}
    {!verified && wallet && <p role="status">Đang xác minh trạng thái và ví. Thao tác tài chính tạm khóa.</p>}
    <ReviewerTrustNotice/>
    <BeginnerTooltip term="Milestone"/><AdvancedDetails><p className="break-all">Creator: {snapshot.creator} · Reviewer: {snapshot.reviewer} · Block {snapshot.blockNumber.toString()}</p><p>Mã trạng thái dự án: {snapshot.projectState} · Milestone ID: {snapshot.currentMilestoneId.toString()}</p></AdvancedDetails><details><summary className="tl-action tl-action--disclosure">Điều gì bảo vệ khoản đóng góp?</summary><p>Tiền được giữ trong escrow và giải ngân theo milestone. Dấu vân tay bằng chứng và quyết định được ghi trên chain để đối chiếu. Hoàn tiền chỉ khả dụng khi hợp đồng chuyển dự án sang trạng thái hoàn tiền; dự án vẫn có rủi ro thực hiện.</p></details>
  </section>;
}
