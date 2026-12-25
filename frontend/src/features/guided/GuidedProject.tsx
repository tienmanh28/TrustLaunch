import {ReviewerTrustNotice} from './ReviewerTrustNotice';
import {AdvancedDetails, BeginnerTooltip} from './Guidance';
import {ObservedProgress} from '../taskFlow/ProjectContextHeader';
import {DeadlineDisplay} from './DeadlineDisplay';
import type {ProjectReviewSnapshot} from '../../blockchain/reviewModel';
import type {OnchainSnapshot} from '../../blockchain/types';
import {getProjectNextAction} from './model';
import {Button} from '../../components/ui/Button';
import type {ReactNode} from 'react';
import {messages} from '../../i18n';

const t = () => messages('sepolia').guidedProject;
/** `fundBlocked`: why contributing is closed (known issue G2-H1). Shown to every role; disables only the contribute step. */
export function GuidedProject({snapshot, wallet, correctNetwork, verified, onAction, review, actionOpen = false, fundBlocked}: {snapshot: OnchainSnapshot; wallet?: string; correctNetwork: boolean; verified: boolean; onAction: (type: string) => void; review?: ProjectReviewSnapshot; actionOpen?: boolean; fundBlocked?: ReactNode}) {
  const next = getProjectNextAction(snapshot, wallet, correctNetwork, review);
  const blocked = next.type === 'fund' && Boolean(fundBlocked);
  return <section className="guided-card space-y-4" aria-label={t().label}><p>{t().role(next.role === 'Viewer' ? t().viewer : next.role, wallet ? `${wallet.slice(0,6)}…${wallet.slice(-4)}` : t().notConnected)}</p>
    <ObservedProgress snapshot={snapshot}/>
    {snapshot.projectState === 2 && <p role="status">{t().refundsOpen}</p>}
    {snapshot.projectState === 0 && <p>{t().fundingDeadline}<DeadlineDisplay timestamp={snapshot.fundingDeadline} now={snapshot.blockTimestamp}/></p>}
    {snapshot.projectState === 0 && typeof snapshot.activationDeadline === 'bigint' && <p>{t().activationDeadline}<DeadlineDisplay timestamp={snapshot.activationDeadline} now={snapshot.blockTimestamp}/></p>}
    {snapshot.projectState === 1 && snapshot.milestones[Number(snapshot.currentMilestoneId)] && <p>{t().milestoneDeadline(Number(snapshot.currentMilestoneId)+1, snapshot.milestones.length)}<DeadlineDisplay timestamp={snapshot.milestones[Number(snapshot.currentMilestoneId)].state === 2 ? snapshot.milestones[Number(snapshot.currentMilestoneId)].reviewDeadline : snapshot.milestones[Number(snapshot.currentMilestoneId)].state === 4 ? snapshot.milestones[Number(snapshot.currentMilestoneId)].retryDeadline : snapshot.milestones[Number(snapshot.currentMilestoneId)].submissionDeadline} now={snapshot.blockTimestamp}/></p>}
    <div aria-live="polite"><p className="section-eyebrow">{t().nextStep}</p><h2 className="text-xl font-bold">{next.title}</h2><p>{next.description}</p></div>
    {fundBlocked}
    {next.type !== 'wait' && !actionOpen && <Button disabled={blocked || (!verified && !['connect','network'].includes(next.type))} onClick={() => onAction(next.type)} className="tl-action tl-action--primary task-primary">{next.title}</Button>}
    {next.type === 'wait' && <a className="tl-action tl-action--primary tl-link task-primary" href="#project-progress">{t().follow}</a>}
    {!verified && wallet && <p role="status">{t().verifying}</p>}
    <ReviewerTrustNotice/>
    <BeginnerTooltip term="Milestone"/><AdvancedDetails><p className="break-all">Creator: {snapshot.creator} · Reviewer: {snapshot.reviewer} · Block {snapshot.blockNumber.toString()}</p><p>{t().stateCode(snapshot.projectState, snapshot.currentMilestoneId.toString())}</p></AdvancedDetails><details><summary className="tl-action tl-action--disclosure">{t().protectionQuestion}</summary><p>{t().protection}</p></details>
  </section>;
}
