import {Award, Coins, FileCheck, Gift, HandCoins, HandHeart, Hourglass, MailOpen, Map as MapIcon, PiggyBank, Play, Rocket, SearchCheck, Send, ShieldCheck, Undo2, Users, Wallet, type LucideIcon} from 'lucide-react';
import type {Address} from 'viem';
import {amountLabel, getAccountNextAction, getProjectNextAction, stakeNeeded, type BeginnerFacts} from '../guided/model';
import {invitationStatus, sameAddress} from '../../blockchain/reviewModel';
import {formatChainTime} from '../../utils/chainTime';
import type {Mood} from './BeKet';
import type {Act, Retry, Role, World} from './types';
import {messages} from '../../i18n';

const t = () => messages('core').steps;

export interface StepDef {id: string; icon: LucideIcon; title: string; optional?: boolean; wait?: boolean}
export interface FlowDef {role: Role; path: string; title: string; person: string; hook: string; icon: LucideIcon; steps: StepDef[]; endTitle: string; endText: string}

export const FLOWS: Record<Role, FlowDef> = {
  creator: {role: 'creator', path: 'tao-du-an', get title() {return t().createTitle;}, get person() {return t().creatorPerson;}, get hook() {return t().createHook;}, icon: Rocket,
    get endTitle() {return t().createEndTitle;}, get endText() {return t().createEndText;},
    steps: [
      {id: 'tell', icon: Rocket, get title() {return t().stepTerms;}},
      {id: 'budget', icon: PiggyBank, get title() {return t().stepReviewFees;}},
      {id: 'funding', icon: Users, get title() {return t().stepWaitFunding;}, wait: true},
      {id: 'start', icon: Play, get title() {return t().stepStart;}},
      {id: 'evidence', icon: FileCheck, get title() {return t().stepEvidence;}},
      {id: 'invite', icon: Send, get title() {return t().stepInvite;}},
      {id: 'result', icon: Hourglass, get title() {return t().stepWaitResult;}, wait: true},
      {id: 'money', icon: HandCoins, get title() {return t().stepGetPaid;}},
      {id: 'badge', icon: Award, get title() {return t().stepBadge;}},
      {id: 'unused', icon: Undo2, get title() {return t().stepUnusedFees;}, optional: true},
    ]},
  contributor: {role: 'contributor', path: 'gop-von', get title() {return t().backTitle;}, get person() {return t().backerPerson;}, get hook() {return t().backHook;}, icon: HandHeart,
    get endTitle() {return t().backEndTitle;}, get endText() {return t().backEndText;},
    steps: [
      {id: 'token', icon: Gift, get title() {return t().stepTokens;}},
      {id: 'fund', icon: HandHeart, get title() {return t().stepBack;}},
      {id: 'track', icon: MapIcon, get title() {return t().stepFollow;}, wait: true},
      {id: 'refund', icon: Undo2, get title() {return t().stepRefund;}, optional: true},
    ]},
  reviewer: {role: 'reviewer', path: 'tham-dinh', get title() {return t().reviewTitle;}, get person() {return t().reviewerPerson;}, get hook() {return t().reviewHook;}, icon: SearchCheck,
    get endTitle() {return t().reviewEndTitle;}, get endText() {return t().reviewEndText;},
    steps: [
      {id: 'token', icon: Gift, get title() {return t().stepTokens;}},
      {id: 'stake', icon: ShieldCheck, get title() {return t().stepStake;}},
      {id: 'invitation', icon: MailOpen, get title() {return t().stepAccept;}},
      {id: 'decide', icon: SearchCheck, get title() {return t().stepDecide;}},
      {id: 'reward', icon: Coins, get title() {return t().stepReviewFee;}},
      {id: 'leave', icon: Wallet, get title() {return t().stepWithdrawStake;}, optional: true},
    ]},
};
export const flowByPath = (path?: string) => Object.values(FLOWS).find(flow => flow.path === path);

/** The one place that asks the chain what comes next. The rules themselves live in guided/model.ts. */
export function currentTask(role: Role, world: World, account: Address | undefined, leaving = false): string {
  const facts: BeginnerFacts = {intent: role, account: world.me, badge: world.badge, leaving};
  if (!world.project) return account ? getAccountNextAction(facts) : role === 'creator' ? 'create' : 'connect';
  // The creator flow follows the project, whichever wallet is open; the wrong-wallet card then names the right one.
  const wallet = role === 'creator' ? world.project.creator : account;
  return wallet ? getProjectNextAction(world.project, wallet, true, world.review, facts).type : 'connect';
}

const STEP_OF: Record<Role, Record<string, string>> = {
  creator: {create: 'tell', token: 'budget', enroll: 'budget', waitFunding: 'funding', triggerFundingRefund: 'funding', activate: 'start', evidence: 'evidence',
    invite: 'invite', expireInvitation: 'invite', waitAcceptance: 'result', waitDecision: 'result', waitReviewDeadline: 'result', settleTimeout: 'result', processTimeout: 'result',
    finalize: 'money', withdraw: 'money', badge: 'badge', closeBudget: 'unused', claimBudgetRefund: 'unused', claimCompensation: 'unused', done: 'end', failed: 'end'},
  contributor: {connect: 'token', token: 'token', choose: 'fund', fund: 'fund', waitOpening: 'fund', closed: 'fund', ownProject: 'fund', track: 'track', triggerFundingRefund: 'track',
    settleTimeout: 'track', processTimeout: 'track', claimRefund: 'refund', refunded: 'end', completed: 'end'},
  reviewer: {connect: 'token', token: 'token', stake: 'stake', waitInvitation: 'invitation', accept: 'invitation', decide: 'decide', missedDeadline: 'decide', reward: 'reward',
    requestWithdraw: 'leave', waitStake: 'leave', withdrawStake: 'leave'},
};
/** 'loading' (and anything unknown) has no step: the screen keeps the previous one. */
export function stepOf(role: Role, task: string, world: World): string | undefined {
  // Missing the submission deadline is still the evidence step; missing the review deadline is the result step.
  if (role === 'creator' && task === 'processTimeout' && current(world)?.state !== 2) return 'evidence';
  // After the project ended, closing an old invitation only frees the unused budget.
  if (role === 'creator' && task === 'expireInvitation' && world.project!.projectState !== 1) return 'unused';
  return STEP_OF[role][task];
}
/** Simulation only: the words of a refusal are known there, so a missed deadline can be told from a refusal. */
export const retryOf = (rejections: number, refusal?: string): Retry => !rejections ? undefined : refusal ? 'refused' : 'unanswered';
export const current = (world: World) => world.project?.milestones[Number(world.project.currentMilestoneId)];
/** Closing a milestone moves the contract to the next one while its money still waits, so that money belongs to the last released milestone. */
const milestoneIndex = ({task, world}: Position) => !world.project ? 0 : task === 'withdraw' ? world.project.milestones.reduce((last, item, index) => item.state === 5 ? index : last, 0) : Number(world.project.currentMilestoneId);
/** A reviewer's wallet steps (token, deposit, reward) belong to no project; only an invitation and a review do. */
export const aboutProject = (role: Role, {task, step}: Position) => role !== 'reviewer' || step === 'decide' || task === 'accept';
export const milestoneText = (position: Position) => position.world.project && position.world.project.milestones.length > 1 ? t().milestoneOf(milestoneIndex(position) + 1, position.world.project.milestones.length) : undefined;
/** Two positions with the same key are the same step, even when the data was read again in between. */
export const settled = (position: Position) => {const index = milestoneIndex(position); return `${position.step}:${index}:${position.world.project?.milestones[index]?.rejectionCount ?? 0}`;};
export const short = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;
const time = (value: bigint, round: 'up' | 'down' = 'down') => formatChainTime(value, round);

export interface Fact {kind: 'due' | 'risk' | 'info'; text: string}
/** `detail` is the choice being signed, when the operation name alone does not tell it. */
export interface WalletLine {operation: string; money: string; detail?: string}
/** Wallets show the English function name, so the box keeps it and says in the reader's language what it does. */
const MEANING: Record<string, string> = {get Approve() {return t().opApprove;}, get Faucet() {return t().opFaucet;}, get 'Create Project'() {return t().opCreateProject;}, get 'Register Project'() {return t().opRegisterProject;}, get Contribute() {return t().opContribute;}, get 'Activate Project'() {return t().opActivateProject;},
  get 'Submit Evidence'() {return t().opSubmitEvidence;}, get 'Propose Review'() {return t().opProposeReview;}, get 'Cancel Proposal'() {return t().opCancelProposal;}, get 'Expire Proposal'() {return t().opExpireProposal;}, get 'Accept Review'() {return t().opAcceptReview;}, get 'Record Decision'() {return t().opRecordDecision;},
  get 'Settle Timeout'() {return t().opSettleTimeout;}, get 'Process Milestone Timeout'() {return t().opProcessMilestoneTimeout;}, get 'Trigger Funding Refund'() {return t().opTriggerFundingRefund;}, get 'Finalize Milestone'() {return t().opFinalizeMilestone;}, get 'Withdraw Released Funds'() {return t().opWithdrawReleasedFunds;}, get 'Claim Refund'() {return t().opClaimRefund;},
  get Issue() {return t().opIssue;}, get 'Close Project Budget'() {return t().opCloseProjectBudget;}, get 'Claim Project Refund'() {return t().opClaimProjectRefund;}, get 'Claim Slash Credit'() {return t().opClaimSlashCredit;}, get Stake() {return t().opStake;}, get 'Claim Rewards'() {return t().opClaimRewards;}, get 'Request Withdraw'() {return t().opRequestWithdraw;}, get Withdraw() {return t().opWithdraw;}};
const plainWords = (text: string) => text.toLowerCase().replace(/\b(?:the|an?) /g, '');
/** The name the wallet shows, plus what it means when that says something more: not "Submit Evidence (submit the evidence)". */
export const operationText = (operation: string) => MEANING[operation] && plainWords(MEANING[operation]) !== plainWords(operation) ? `${operation} (${MEANING[operation]})` : operation;
export interface TaskView {
  title: string; why: string; mood: Mood; wait?: boolean;
  facts: Fact[]; note?: string; box?: {strong: string; text: string};
  /** Signature n of m, and what the wallet will show for it. */
  sign?: {index: number; total: number; later?: boolean}; wallet?: WalletLine; button?: string; act?: Act;
  form?: 'create' | 'evidence' | 'invite' | 'choose' | 'fund' | 'decide' | 'invitation' | 'share';
  /** The only wallet that can do this step. */
  signer?: {address: Address; name: string};
  /** A way back while waiting, never the main button. Only the signer may use it. */
  cancel?: {label: string; act: Act; wallet: WalletLine};
}
const free = () => t().noMoneySent;
/** The last moment at which a review may still be accepted: the contract keeps the reviewer's minimum time free. */
const lastInvite = (review: NonNullable<World['review']>) => review.milestone.reviewDeadline - review.minimumReviewTime;
/** An invitation addressed to this wallet that it cannot take yet, because the stake is still missing. */
function waitingInvitation({review, me, info}: World): Fact[] {
  if (!review || !me || invitationStatus(review) !== 'pending' || !sameAddress(review.proposal.proposedReviewer, me.account)) return [];
  return [{kind: 'due', text: info?.title ? t().invitationWaitingAt(info.title, time(review.proposal.acceptBy))
    : t().invitationWaiting(time(review.proposal.acceptBy))}];
}

/** What the main card says. `amount` is the contribution typed by the contributor. */
export function taskView(role: Role, task: string, world: World, amount = 0n): TaskView {
  const {project: s, review, me} = world, m = current(world), creator = s && {address: s.creator, name: t().creatorName};
  const id = review?.projectId, milestoneId = s?.currentMilestoneId ?? 0n;
  const base = {facts: [] as Fact[], mood: 'hi' as Mood};
  const escrow = (action: Extract<Act, {via: 'escrow'}>['action']): Act => ({via: 'escrow', action});
  const act = (action: Extract<Act, {via: 'review'}>['action']): Act => ({via: 'review', action});
  const budget = review?.reviewerBudgetFunded ?? 0n, budgetText = amountLabel(budget);
  const faucet: Pick<TaskView, 'box' | 'button' | 'act' | 'sign' | 'wallet'> = {box: {strong: amountLabel(1_000_000_000n), text: t().faucetFree}, button: t().faucetButton,
    act: escrow({kind: 'faucet'}), sign: {index: 1, total: 1}, wallet: {operation: 'Faucet', money: t().faucetMoney}};
  const whatIsIt: Fact = {kind: 'info', text: t().whatIsMusdc};
  const openRefund: TaskView = {...base, mood: 'oops', title: t().openRefundsTitle, why: s && s.totalContributed >= s.fundingGoal
    ? t().missedStart : t().missedGoal,
    facts: [{kind: 'info', text: t().refundEachBacker}, {kind: 'risk', text: t().refundIrreversible}], button: t().openRefunds,
    act: escrow({kind: 'triggerFundingRefund'}), sign: {index: 1, total: 1}, wallet: {operation: 'Trigger Funding Refund', money: free()}};
  const settle = review ? act({kind: 'settleTimeout', projectId: review.projectId, reviewId: review.reviewId, snapshot: review.review.snapshot}) : undefined;
  const second = (m?.rejectionCount ?? 0) > 0;
  // Anyone may record the missed deadline on the escrow first; then settling the review changes nothing for this attempt.
  const recorded = !!review && !!m && (m.state !== 2 || review.review.snapshot.attempt <= m.rejectionCount);
  const afterTimeout = s && s.projectState !== 1 ? t().alreadyStopped : recorded ? t().alreadyCounted
    : second ? t().secondFailure : t().firstFailure;
  if (role === 'creator') switch (task) {
    case 'create': return {...base, title: t().stepTerms, why: t().createWhy, form: 'create',
      facts: [{kind: 'risk', text: t().createRisk}, {kind: 'info', text: t().createFeesAhead}], button: t().createTitle, sign: {index: 1, total: 1}, wallet: {operation: 'Create Project', money: free()}};
    case 'token': return {...base, title: t().tokensFirstTitle, why: t().tokensFirstWhy(budgetText), ...faucet, facts: [whatIsIt], signer: creator};
    case 'enroll': {
      const ready = (review?.coordinatorAllowance ?? 0n) >= budget;
      return {...base, title: t().stepReviewFees, why: t().feesWhy,
        box: {strong: budgetText, text: t().feesCover(budget / 10_000_000n)}, signer: creator, sign: {index: ready ? 2 : 1, total: 2},
        facts: [{kind: 'info', text: t().feesNeeded}],
        button: ready ? t().payIn(budgetText) : t().allowBudget(budgetText), wallet: ready ? {operation: 'Register Project', money: t().sendBudget(budgetText)} : {operation: 'Approve', money: t().allowBudgetMoney(budgetText)},
        act: id && act({kind: ready ? 'registerProject' : 'approveReviewBudget', projectId: id, amount: budget})};
    }
    case 'waitFunding': return {...base, mood: 'wait', wait: true, title: t().stepWaitFunding, why: t().waitFundingWhy, form: 'share',
      box: s && {strong: t().raisedOf(amountLabel(s.totalContributed), amountLabel(s.fundingGoal)), text: t().raisedInVault},
      facts: s ? [{kind: 'due', text: t().fundingOpenUntil(time(s.fundingDeadline))}, {kind: 'risk', text: t().fundingRisk}] : []};
    case 'triggerFundingRefund': return {...openRefund, signer: creator};
    case 'activate': return {...base, title: t().stepStart, why: t().startWhy, button: t().start, signer: creator,
      facts: s?.activationDeadline ? [{kind: 'due', text: t().startBefore(time(s.activationDeadline))}, {kind: 'risk', text: t().startRisk}] : [],
      act: escrow({kind: 'activate'}), sign: {index: 1, total: 1}, wallet: {operation: 'Activate Project', money: free()}};
    case 'evidence': return {...base, title: second ? t().resubmitTitle : t().stepEvidence, form: 'evidence', button: t().submitEvidence, signer: creator,
      why: second ? t().resubmitWhy : t().fingerprintWhy,
      facts: m ? [{kind: 'due', text: t().submitBefore(time(second ? m.retryDeadline : m.submissionDeadline))}, {kind: 'risk', text: t().submitRisk},
        {kind: 'info', text: t().bookReviewer}] : [],
      sign: {index: 1, total: 1}, wallet: {operation: 'Submit Evidence', money: free()}};
    case 'invite': return {...base, title: t().stepInvite, why: t().inviteWhy, form: 'invite', button: t().sendInvitation, signer: creator,
      facts: m && review ? [{kind: 'due', text: t().inviteBefore(time(lastInvite(review)))}, {kind: 'risk', text: second ? t().inviteRiskLast : t().inviteRisk}] : [],
      sign: {index: 1, total: 1}, wallet: {operation: 'Propose Review', money: t().inviteMoney}};
    case 'expireInvitation': return {...base, mood: 'oops', title: s?.projectState === 1 ? t().invitationExpired : t().closeOldInvitation, button: t().closeOldInvitation, signer: creator,
      why: s?.projectState === 1 ? t().expiredWhy : t().expiredStoppedWhy,
      facts: s?.projectState === 1 && m && review ? [{kind: 'due', text: t().inviteUntil(time(lastInvite(review)))}] : [],
      act: review && act({kind: 'expireProposal', projectId: review.projectId, proposalId: review.proposal.id}), sign: {index: 1, total: 1}, wallet: {operation: 'Expire Proposal', money: free()}};
    case 'waitAcceptance': {
      const latest = lastInvite(review!), {proposal} = review!, again = proposal.acceptBy < latest, replaceable = (s?.blockTimestamp ?? latest) < latest;
      return {...base, mood: 'wait', wait: true, title: t().stepWaitResult, form: 'share', why: t().waitAcceptWhy(short(proposal.proposedReviewer)),
        facts: [{kind: 'due', text: t().acceptNeededBefore(time(proposal.acceptBy))},
          again ? {kind: 'info', text: t().inviteAnotherUntil(time(latest))} : {kind: 'risk', text: second ? t().noTimeLast : t().noTimeAgain},
          ...replaceable ? [{kind: 'info', text: t().cancelHint} as Fact] : []],
        signer: creator, cancel: replaceable ? {label: t().cancelInvitation, act: act({kind: 'cancelProposal', projectId: review!.projectId, proposalId: proposal.id}), wallet: {operation: 'Cancel Proposal', money: t().cancelMoney}} : undefined};
    }
    case 'waitDecision': return {...base, mood: 'wait', wait: true, title: t().stepWaitResult, why: t().waitDecisionWhy(short(review!.review.assignedReviewer)),
      facts: [{kind: 'due', text: t().answerNeededBefore(time(review!.review.snapshot.deadline))}, {kind: 'info', text: t().lateReviewerPays},
        {kind: 'risk', text: second ? t().lastTryRisk : t().resubmitOnce}]};
    case 'waitReviewDeadline': return {...base, mood: 'oops', wait: true, title: t().noTimeTitle, why: t().noTimeWhy,
      facts: m ? [{kind: 'due', text: t().reviewEndsAt(time(m.reviewDeadline, 'up'))}, {kind: 'info', text: second ? t().thenStops : t().thenResubmit}] : []};
    case 'settleTimeout': return {...base, mood: 'oops', title: t().lateReviewTitle, why: t().lateReviewWhy, button: t().recordLate, signer: creator,
      facts: [{kind: 'info', text: t().lateReviewerPaid}, {kind: 'info', text: afterTimeout}],
      act: settle, sign: {index: 1, total: 1}, wallet: {operation: 'Settle Timeout', money: free()}};
    case 'processTimeout': {
      const reviewing = m?.state === 2, again = reviewing && !second;
      return {...base, mood: 'oops', title: reviewing ? t().reviewWindowOver : t().evidenceDeadlineOver, button: t().recordOverdue, signer: creator,
        why: again ? t().nobodyReviewedWhy : t().cannotContinueWhy,
        facts: [{kind: 'risk', text: again ? t().oneTryLeft : t().stopsForGood}],
        act: escrow({kind: 'processTimeout', milestoneId}), sign: {index: 1, total: 1}, wallet: {operation: 'Process Milestone Timeout', money: free()}};
    }
    case 'finalize': return {...base, title: t().stepGetPaid, why: t().finalizeWhy, button: t().finalizeMilestone, signer: creator, facts: [],
      box: m && {strong: amountLabel(m.allocation), text: t().yoursAfterTwo}, act: escrow({kind: 'finalize', milestoneId}), sign: {index: 1, total: 2}, wallet: {operation: 'Finalize Milestone', money: free()}};
    case 'withdraw': return {...base, title: t().stepGetPaid, why: t().withdrawWhy, button: t().collectPayout(amountLabel(s!.creatorWithdrawable)), signer: creator, facts: [],
      box: {strong: amountLabel(s!.creatorWithdrawable), text: t().waitingInVault}, act: escrow({kind: 'withdraw'}), sign: {index: 2, total: 2}, wallet: {operation: 'Withdraw Released Funds', money: t().receivePayout(amountLabel(s!.creatorWithdrawable))}};
    case 'badge': return {...base, mood: 'yay', title: t().stepBadge, why: t().badgeWhy, button: t().getBadge, signer: creator,
      act: {via: 'badge'}, sign: {index: 1, total: 1}, wallet: {operation: 'Issue', money: t().badgeMoney}};
    case 'closeBudget': case 'claimBudgetRefund': {
      const closed = task === 'claimBudgetRefund', left = closed ? review!.project.refundable : review!.project.available;
      return {...base, title: t().stepUnusedFees, why: t().unusedWhy(budget / 10_000_000n), signer: creator,
        box: {strong: amountLabel(left), text: t().toYourWallet}, button: closed ? t().takeBackLeft(amountLabel(left)) : t().closeBudget, act: act({kind: closed ? 'claimProjectRefund' : 'closeProjectBudget', projectId: id!, amount: left}),
        sign: {index: closed ? 2 : 1, total: 2}, wallet: closed ? {operation: 'Claim Project Refund', money: t().receiveLeft(amountLabel(left))} : {operation: 'Close Project Budget', money: free()}};
    }
    case 'claimCompensation': {const owed = me?.compensationAvailable ?? 0n; return {...base, title: t().compensationTitle, why: t().compensationWhy, signer: creator,
      box: {strong: amountLabel(owed), text: t().waitingForYou}, button: t().collectOwed(amountLabel(owed)), act: act({kind: 'claimSlashCredit', amount: owed}), sign: {index: 1, total: 1}, wallet: {operation: 'Claim Slash Credit', money: t().receiveOwed(amountLabel(owed))}};}
  }
  if (role === 'contributor') switch (task) {
    case 'connect': case 'token': return {...base, title: t().stepTokens, why: t().testSiteWhy, ...faucet, facts: [whatIsIt]};
    case 'choose': return {...base, title: t().chooseTitle, why: t().chooseWhy, form: 'choose'};
    case 'fund': {
      const ready = amount > 0n && (s?.accountAllowance ?? 0n) >= amount;
      return {...base, title: t().stepBack, why: t().backWhy, form: 'fund',
        facts: s ? [{kind: 'due', text: t().backBefore(time(s.fundingDeadline))}, {kind: 'risk', text: t().backRisk}] : [],
        button: amount > 0n ? ready ? t().putIn(amountLabel(amount)) : t().allowAmount(amountLabel(amount)) : t().typeAmountFirst, sign: {index: ready ? 2 : 1, total: 2},
        act: amount > 0n ? escrow({kind: ready ? 'contribute' : 'approve', amount}) : undefined,
        wallet: amount <= 0n ? undefined : ready ? {operation: 'Contribute', money: t().sendAmount(amountLabel(amount))} : {operation: 'Approve', money: t().allowAmountMoney(amountLabel(amount))}};
    }
    case 'waitOpening': return {...base, mood: 'wait', wait: true, title: t().notOpenTitle, why: t().notOpenWhy(short(s!.creator)),
      facts: [{kind: 'due', text: t().fundingEndsAt(time(s!.fundingDeadline))}]};
    case 'ownProject': return {...base, mood: 'oops', title: t().ownProjectTitle, why: t().ownProjectWhy, facts: []};
    case 'closed': return {...base, mood: 'oops', title: t().closedTitle, why: t().closedWhy, facts: []};
    case 'track': {
      const waiting = !s || s.projectState === 0 ? s && s.totalContributed >= s.fundingGoal ? t().waitingStart : s ? t().waitingBackersFor(amountLabel(s.fundingGoal - s.totalContributed)) : t().waitingBackers
        : m?.state === 1 ? t().waitingWork : m?.state === 2 ? t().waitingReviewer : m?.state === 4 ? t().waitingResubmit : t().evidenceApproved;
      const due = !s ? undefined : s.projectState === 0 ? s.totalContributed >= s.fundingGoal ? s.activationDeadline : s.fundingDeadline : m?.state === 1 ? m.submissionDeadline : m?.state === 2 ? m.reviewDeadline : m?.state === 4 ? m.retryDeadline : undefined;
      return {...base, mood: 'wait', wait: true, title: t().stepFollow, why: t().followWhy(waiting), box: s && {strong: amountLabel(s.accountContribution), text: t().youPutIn},
        facts: due ? s!.projectState === 0 && s!.totalContributed < s!.fundingGoal ? [{kind: 'due', text: t().fundingOpenUntil(time(due))}, {kind: 'info', text: t().fundingRisk}] : [{kind: 'due', text: t().stepDue(time(due))}, {kind: 'info', text: m?.state === 2 && !second ? t().noReviewRisk : t().notDoneRisk}] : []};
    }
    case 'triggerFundingRefund': return openRefund;
    case 'settleTimeout': case 'processTimeout': return {...base, mood: 'oops', title: t().overdueTitle, why: t().overdueWhy, button: t().recordOverdue, facts: [],
      act: task === 'settleTimeout' ? settle : escrow({kind: 'processTimeout', milestoneId}), sign: {index: 1, total: 1}, wallet: {operation: task === 'settleTimeout' ? 'Settle Timeout' : 'Process Milestone Timeout', money: free()}};
    case 'claimRefund': return {...base, title: t().stepRefund, why: t().refundWhy, button: t().stepRefund,
      facts: s && s.totalReleaseCredited > 0n ? [{kind: 'info', text: t().refundLess}] : [],
      box: s && {strong: amountLabel(refundShare(world)), text: t().toYourWallet}, act: escrow({kind: 'claimRefund'}), sign: {index: 1, total: 1}, wallet: {operation: 'Claim Refund', money: t().receiveRefund(amountLabel(refundShare(world)))}};
  }
  if (role === 'reviewer') switch (task) {
    case 'connect': case 'token': return {...base, title: t().stepTokens, why: t().stakeTokensWhy, ...faucet, facts: [whatIsIt, ...waitingInvitation(world)]};
    case 'stake': {
      const need = me ? stakeNeeded(me) : 100_000_000n, ready = (me?.allowance ?? 0n) >= need, more = (me?.principal ?? 0n) > 0n;
      return {...base, title: more ? t().stakeMoreTitle(amountLabel(need)) : t().stakeNeedTitle(amountLabel(need)), why: more ? t().stakeMoreWhy : t().stakeWhy,
        facts: [...waitingInvitation(world), {kind: 'info', text: t().feePerReview}, {kind: 'risk', text: t().lateCosts}, {kind: 'info', text: t().withdrawWait}], button: ready ? t().stakeButton(amountLabel(need)) : t().allowStake(amountLabel(need)),
        act: act({kind: ready ? 'stake' : 'approve', amount: need}), sign: {index: ready ? 2 : 1, total: 2},
        wallet: ready ? {operation: 'Stake', money: t().stakeMoney(amountLabel(need))} : {operation: 'Approve', money: t().allowStakeMoney(amountLabel(need))}};
    }
    case 'waitInvitation': return {...base, mood: 'wait', wait: true, title: t().waitInvitationTitle, why: t().waitInvitationWhy, form: 'invitation', facts: [{kind: 'info', text: t().stakeFree}]};
    case 'accept': return {...base, title: t().stepAccept, why: t().acceptWhy, form: 'invitation', button: t().acceptReview,
      facts: [{kind: 'due', text: t().acceptBefore(time(review!.proposal.acceptBy))}, {kind: 'due', text: t().answerBefore(time(review!.proposal.snapshot.deadline))}, {kind: 'risk', text: t().acceptRisk},
        {kind: 'info', text: t().acceptFee}, {kind: 'info', text: t().acceptSkip}],
      act: act({kind: 'acceptReview', projectId: review!.projectId, proposalId: review!.proposal.id}), sign: {index: 1, total: 1}, wallet: {operation: 'Accept Review', money: t().acceptMoney}};
    case 'decide': return {...base, title: t().stepDecide, why: t().decideWhy, form: 'decide', button: t().sendDecision,
      facts: [{kind: 'due', text: t().decideBefore(time(review!.review.snapshot.deadline))}, {kind: 'risk', text: t().decideFinal},
        ...second ? [{kind: 'risk', text: t().lastSubmission} as Fact] : [], {kind: 'info', text: t().feeEitherWay}],
      sign: {index: 1, total: 1}, wallet: {operation: 'Record Decision', money: t().decideMoney}};
    case 'missedDeadline': return {...base, mood: 'oops', title: t().missedTitle, why: t().missedWhy, button: t().unlockStake,
      facts: [{kind: 'risk', text: t().missedCost}, {kind: 'info', text: t().missedKeep}], act: settle, sign: {index: 1, total: 1}, wallet: {operation: 'Settle Timeout', money: t().missedMoney}};
    case 'reward': {const owed = me?.rewardAvailable ?? 0n; return {...base, title: t().stepReviewFee, why: t().feeWhy, box: {strong: amountLabel(owed), text: t().waitingForYou}, button: t().collectFee(amountLabel(owed)),
      act: act({kind: 'claimRewards', amount: owed}), sign: {index: 1, total: 1}, wallet: {operation: 'Claim Rewards', money: t().receiveFee(amountLabel(owed))}};}
    case 'requestWithdraw': return {...base, title: t().stepWithdrawStake, why: t().withdrawStakeWhy, box: {strong: amountLabel(me!.available), text: t().canWithdraw}, button: t().requestWithdrawal,
      facts: [{kind: 'info', text: t().noNewReviews}], act: act({kind: 'requestWithdraw', amount: me!.available}), sign: {index: 1, total: 2, later: true}, wallet: {operation: 'Request Withdraw', money: t().requestMoney}};
    case 'waitStake': return {...base, mood: 'wait', wait: true, title: t().wait48Title, why: t().wait48Why, box: {strong: amountLabel(me!.pending), text: t().waitingWithdrawal},
      facts: [{kind: 'due', text: t().withdrawFrom(time(me!.readyAt, 'up'))}]};
    case 'withdrawStake': return {...base, title: t().stepWithdrawStake, why: t().wait48OverWhy, box: {strong: amountLabel(me!.pending), text: t().toYourWallet}, button: t().withdrawPending(amountLabel(me!.pending)),
      act: act({kind: 'withdraw'}), sign: {index: 2, total: 2}, wallet: {operation: 'Withdraw', money: t().receivePending(amountLabel(me!.pending))}};
  }
  return {...base, mood: 'wait', wait: true, title: t().loadingTitle, why: t().loadingWhy};
}

/** What claimRefund pays this wallet now: its share of what is left in the vault. */
export function refundShare({project: s}: World): bigint {
  if (!s || s.accountRefundClaimed || s.totalContributed === 0n) return 0n;
  // pool / remaining principal stays (contributed − released) / contributed while others claim, up to rounding.
  return s.accountContribution * (s.totalContributed - s.totalReleaseCredited) / s.totalContributed;
}

export type StepState = {state: 'done' | 'now' | 'next'; note: string};
/** What the list of steps says about each one. A tick means that the chain shows it happened. */
export function stepStates(flow: FlowDef, step: string, world: World): StepState[] {
  const {project: s, review, me} = world, end = step === 'end', now = end ? flow.steps.length : flow.steps.findIndex(item => item.id === step);
  const failed = s?.projectState === 2, done: StepState = {state: 'done', note: t().noteDone}, next = (note: string): StepState => ({state: 'next', note});
  // A stopped project never went through the steps after the one that failed.
  const reached: Record<string, boolean> = !s ? {} : {tell: true, budget: !!review?.project.exists, funding: s.totalContributed >= s.fundingGoal, start: s.milestones.some(item => item.state !== 0)};
  return flow.steps.map((item, index) => {
    if (index === now) return {state: 'now', note: t().noteHere};
    if (flow.role === 'creator' && failed && !item.optional) return reached[item.id] ? done : next(t().noteStopped);
    if (item.id === 'refund') return s?.accountRefundClaimed ? done : next(s?.projectState === 3 ? t().noteNotNeeded : t().noteOnlyIfFails);
    if (item.id === 'unused' && index < now) return review?.project.closed && !review.project.refundable ? done : next(review && !review.project.available && !review.project.refundable ? t().noteNotNeeded : t().noteLater);
    if (item.id === 'leave' && index < now) return me && !me.principal && !me.pending ? done : next(t().noteLater);
    return index < now ? done : next(item.optional ? t().noteOptional : item.wait ? t().noteJustWait : '');
  });
}

/** `badge` draws the badge itself: it is the one thing in the flow that is a picture and not a number. */
export interface DoneView {mood: Mood; title: string; text: string; badge?: true}
export interface Position {task: string; step: string; world: World}
/** How the attempt that has just ended was ended: by a decision, by a late reviewer, or by nobody taking it. */
export function lastReview(world: World): 'rejected' | 'late' | 'nobody' {
  const review = world.review?.review, m = current(world);
  if (!review || !m || review.snapshot.milestoneId !== world.project!.currentMilestoneId || review.snapshot.attempt !== m.rejectionCount) return 'nobody';
  return review.state === 3 ? 'rejected' : review.state === 4 ? 'late' : 'nobody';
}
/** The message between two steps, or undefined when nothing worth stopping for has happened. */
export function doneView(role: Role, before: Position, after: Position): DoneView | undefined {
  const yay = (title: string, text: string): DoneView => ({mood: 'yay', title, text}), oops = (title: string, text: string): DoneView => ({mood: 'oops', title, text}), note = (title: string, text: string): DoneView => ({mood: 'hi', title, text});
  const s = after.world.project, was = before.world.project;
  if (role === 'creator') {
    if (!s) return undefined;
    if (s.projectState === 2 && was?.projectState !== 2) return oops(t().stoppedTitle, t().stoppedText);
    if (before.step === 'tell') return yay(t().vaultReadyTitle, t().vaultReadyText);
    if (before.step === 'budget') return yay(t().openTitle, t().openText);
    if (before.step === 'funding' && after.step === 'start') return yay(t().fundedTitle, t().fundedText(amountLabel(s.totalContributed)));
    if (before.step === 'start') return yay(t().startedTitle, t().startedText);
    if (before.step === 'evidence' && after.step === 'invite') return yay(t().evidenceLockedTitle, t().evidenceLockedText);
    if (before.step === 'invite' && after.step === 'result' && after.task === 'waitAcceptance') return yay(t().invitationSentTitle, t().invitationSentText);
    if (before.step === 'result' && after.step === 'money') return yay(t().approvedTitle, t().approvedText);
    if (after.step === 'evidence' && current(after.world)?.state === 4) {
      const ended = lastReview(after.world);
      return ended === 'rejected' ? oops(t().rejectedTitle, t().rejectedText)
        : oops(t().noResultTitle, ended === 'late' ? t().noResultLate : t().noResultNobody);
    }
    if (before.step === 'money' && after.step !== 'money') {
      const got = t().inYourWallet(amountLabel(s.totalCreatorWithdrawn - (was?.totalCreatorWithdrawn ?? 0n)));
      return s.projectState === 3 ? yay(got, t().vaultEmpty) : yay(got, t().milestoneDone(milestoneIndex(before) + 1));
    }
    if (before.step === 'badge') return {...yay(t().badgeTitle, t().badgeText), badge: true};
    if (before.step === 'unused' && after.step === 'end') return yay(t().moneyBackTitle, s.projectState === 3 ? t().moneyRestReviewer : t().moneyRestBack);
    return undefined;
  }
  if (role === 'contributor') {
    if (before.step === 'token') return yay(t().haveTokens, t().haveTokensBack);
    if (before.step === 'fund' && after.step === 'track') return yay(t().thankYou, t().backedText(amountLabel(s!.accountContribution)));
    if (before.step === 'track' && after.task === 'completed') return yay(t().backedDoneTitle, t().backedDoneText);
    if (before.step === 'track' && after.step === 'refund') return oops(t().backedFailedTitle, t().backedFailedText);
    if (before.step === 'refund' && s) return yay(t().refundedTitle(amountLabel(refundShare(before.world))), t().refundedText);
    return undefined;
  }
  if (before.step === 'token') return yay(t().haveTokens, t().haveTokensStake);
  if (before.step === 'stake' && after.step === 'invitation') return yay(t().stakedTitle, t().stakedText);
  if (before.step === 'invitation' && after.step === 'decide') return yay(t().acceptedTitle, t().acceptedText);
  if (before.step === 'decide' && before.task === 'missedDeadline') return oops(t().lateRecordedTitle, t().lateRecordedText);
  if (before.step === 'decide' && after.step === 'reward') return after.world.review?.review.state === 3
    ? note(t().decidedNoTitle, s?.projectState === 2 ? t().decidedNoLast : t().decidedNoAgain)
    : yay(t().decidedYesTitle, t().decidedYesText);
  // An invitation can take the place of these two steps before anything was collected.
  if (before.step === 'reward' && (after.world.me?.rewardAvailable ?? 0n) < (before.world.me?.rewardAvailable ?? 0n)) return yay(t().feeInWallet(amountLabel(before.world.me?.rewardAvailable ?? 0n)), t().feeInWalletText);
  if (before.step === 'leave' && after.step !== 'leave' && (after.world.me?.principal ?? 0n) < (before.world.me?.principal ?? 0n)) return yay(t().stakeInWallet, t().stakeInWalletText);
  return undefined;
}

/** "Tiền đang ở đâu?": three places, every number read from the chain. */
export function moneyCells(role: Role, {project: s, review, me}: World, account?: Address): {id: string; label: string; value?: bigint}[] {
  const vault = s && s.totalContributed - s.totalCreatorWithdrawn - s.totalRefunded;
  const wallet = {id: 'wallet', label: t().moneyYourWallet, value: me && sameAddress(me.account, account) ? me.balance : undefined};
  if (role === 'creator') return [wallet, {id: 'vault', label: t().moneyVault, value: vault}, {id: 'budget', label: t().moneyFees, value: review && review.project.available + review.project.reserved + review.project.refundable}];
  if (role === 'contributor') return [wallet, {id: 'vault', label: t().moneyVault, value: vault}, {id: 'creator', label: t().moneyCreatorPaid, value: s?.totalCreatorWithdrawn}];
  return [wallet, {id: 'stake', label: t().moneyStake, value: me?.principal}, {id: 'reward', label: t().moneyFeeWaiting, value: me?.rewardAvailable}];
}
