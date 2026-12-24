import {Award, Coins, FileCheck, Gift, HandCoins, HandHeart, Hourglass, MailOpen, Map as MapIcon, PiggyBank, Play, Rocket, SearchCheck, Send, ShieldCheck, Undo2, Users, Wallet, type LucideIcon} from 'lucide-react';
import type {Address} from 'viem';
import {amountLabel, getAccountNextAction, getProjectNextAction, stakeNeeded, type BeginnerFacts} from '../guided/model';
import {invitationStatus, sameAddress} from '../../blockchain/reviewModel';
import {formatChainTime} from '../../utils/chainTime';
import type {Mood} from './BeKet';
import type {Act, Retry, Role, World} from './types';

export interface StepDef {id: string; icon: LucideIcon; title: string; optional?: boolean; wait?: boolean}
export interface FlowDef {role: Role; path: string; title: string; person: string; hook: string; icon: LucideIcon; steps: StepDef[]; endTitle: string; endText: string}

export const FLOWS: Record<Role, FlowDef> = {
  creator: {role: 'creator', path: 'tao-du-an', title: 'Tạo dự án', person: 'Chủ dự án', hook: 'Bạn có ý tưởng và cần người góp vốn.', icon: Rocket,
    endTitle: 'Dự án đã hoàn tất trọn vẹn!', endText: 'Bạn đã gọi vốn, làm xong việc, chứng minh được và nhận tiền. Tất cả đều có dấu vết để ai cũng kiểm tra được.',
    steps: [
      {id: 'tell', icon: Rocket, title: 'Kể về dự án của bạn'},
      {id: 'budget', icon: PiggyBank, title: 'Để sẵn tiền công thẩm định'},
      {id: 'funding', icon: Users, title: 'Chờ mọi người góp vốn', wait: true},
      {id: 'start', icon: Play, title: 'Khởi động dự án'},
      {id: 'evidence', icon: FileCheck, title: 'Nộp bằng chứng đã làm xong'},
      {id: 'invite', icon: Send, title: 'Mời người thẩm định'},
      {id: 'result', icon: Hourglass, title: 'Chờ kết quả thẩm định', wait: true},
      {id: 'money', icon: HandCoins, title: 'Nhận tiền về ví'},
      {id: 'badge', icon: Award, title: 'Nhận huy hiệu hoàn thành'},
      {id: 'unused', icon: Undo2, title: 'Lấy lại tiền công chưa dùng', optional: true},
    ]},
  contributor: {role: 'contributor', path: 'gop-von', title: 'Góp vốn', person: 'Người góp vốn', hook: 'Bạn muốn ủng hộ một dự án mình tin tưởng.', icon: HandHeart,
    endTitle: 'Cảm ơn bạn đã đồng hành!', endText: 'Tiền của bạn chỉ rời két khi công việc được kiểm tra và duyệt.',
    steps: [
      {id: 'token', icon: Gift, title: 'Nhận token thử'},
      {id: 'fund', icon: HandHeart, title: 'Góp vốn cho dự án'},
      {id: 'track', icon: MapIcon, title: 'Theo dõi dự án', wait: true},
      {id: 'refund', icon: Undo2, title: 'Nhận lại tiền', optional: true},
    ]},
  reviewer: {role: 'reviewer', path: 'tham-dinh', title: 'Thẩm định dự án', person: 'Người thẩm định', hook: 'Bạn kiểm tra dự án đã làm đúng như hứa chưa, và nhận tiền công.', icon: SearchCheck,
    endTitle: 'Xong một lượt thẩm định!', endText: 'Nhờ bạn, tiền chỉ được trả khi công việc đã làm thật.',
    steps: [
      {id: 'token', icon: Gift, title: 'Nhận token thử'},
      {id: 'stake', icon: ShieldCheck, title: 'Đặt cọc 100 mUSDC'},
      {id: 'invitation', icon: MailOpen, title: 'Nhận lời mời'},
      {id: 'decide', icon: SearchCheck, title: 'Xem bằng chứng và quyết định'},
      {id: 'reward', icon: Coins, title: 'Nhận tiền công'},
      {id: 'leave', icon: Wallet, title: 'Rút tiền cọc về', optional: true},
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
export const milestoneText = (position: Position) => position.world.project && position.world.project.milestones.length > 1 ? `Cột mốc ${milestoneIndex(position) + 1} trên ${position.world.project.milestones.length}` : undefined;
/** Two positions with the same key are the same step, even when the data was read again in between. */
export const settled = (position: Position) => {const index = milestoneIndex(position); return `${position.step}:${index}:${position.world.project?.milestones[index]?.rejectionCount ?? 0}`;};
export const short = (address: string) => `${address.slice(0, 6)}…${address.slice(-4)}`;
const time = (value: bigint, round: 'up' | 'down' = 'down') => formatChainTime(value, round);

export interface Fact {kind: 'due' | 'risk' | 'info'; text: string}
/** `detail` is the choice being signed, when the operation name alone does not tell it. */
export interface WalletLine {operation: string; money: string; detail?: string}
/** Wallets show the English function name, so the box keeps it and says in Vietnamese what it does. */
const MEANING: Record<string, string> = {Approve: 'cho phép dùng token', Faucet: 'nhận token thử', 'Create Project': 'tạo dự án', 'Register Project': 'nạp tiền công thẩm định', Contribute: 'góp vốn', 'Activate Project': 'khởi động dự án',
  'Submit Evidence': 'nộp bằng chứng', 'Propose Review': 'mời người thẩm định', 'Cancel Proposal': 'huỷ lời mời', 'Expire Proposal': 'đóng lời mời hết hạn', 'Accept Review': 'nhận việc thẩm định', 'Record Decision': 'ghi quyết định',
  'Settle Timeout': 'ghi nhận trễ hạn', 'Process Milestone Timeout': 'ghi nhận quá hạn', 'Trigger Funding Refund': 'mở hoàn tiền', 'Finalize Milestone': 'chốt cột mốc', 'Withdraw Released Funds': 'nhận tiền đã duyệt', 'Claim Refund': 'nhận lại tiền góp',
  Issue: 'cấp huy hiệu', 'Close Project Budget': 'đóng quỹ thẩm định', 'Claim Project Refund': 'lấy lại tiền công chưa dùng', 'Claim Slash Credit': 'nhận khoản bù', Stake: 'đặt cọc', 'Claim Rewards': 'nhận tiền công', 'Request Withdraw': 'yêu cầu rút cọc', Withdraw: 'rút tiền cọc'};
export const operationText = (operation: string) => MEANING[operation] ? `${operation} (${MEANING[operation]})` : operation;
export interface TaskView {
  title: string; why: string; mood: Mood; wait?: boolean;
  facts: Fact[]; note?: string; box?: {strong: string; text: string};
  /** Signature n of m, and what the wallet will show for it. */
  sign?: {index: number; total: number}; wallet?: WalletLine; button?: string; act?: Act;
  form?: 'create' | 'evidence' | 'invite' | 'choose' | 'fund' | 'decide' | 'invitation' | 'share';
  /** The only wallet that can do this step. */
  signer?: {address: Address; name: string};
  /** A way back while waiting, never the main button. Only the signer may use it. */
  cancel?: {label: string; act: Act; wallet: WalletLine};
}
const free = 'Không gửi tiền';
/** The last moment at which a review may still be accepted: the contract keeps the reviewer's minimum time free. */
const lastInvite = (review: NonNullable<World['review']>) => review.milestone.reviewDeadline - review.minimumReviewTime;
/** An invitation addressed to this wallet that it cannot take yet, because the stake is still missing. */
function waitingInvitation({review, me, info}: World): Fact[] {
  if (!review || !me || invitationStatus(review) !== 'pending' || !sameAddress(review.proposal.proposedReviewer, me.account)) return [];
  return [{kind: 'due', text: `Bạn có một lời mời đang chờ${info?.title ? ` ở dự án "${info.title}"` : ''}. Đặt cọc xong thì nhận trước ${time(review.proposal.acceptBy)}`}];
}

/** What the main card says. `amount` is the contribution typed by the contributor. */
export function taskView(role: Role, task: string, world: World, amount = 0n): TaskView {
  const {project: s, review, me} = world, m = current(world), creator = s && {address: s.creator, name: 'chủ dự án'};
  const id = review?.projectId, milestoneId = s?.currentMilestoneId ?? 0n;
  const base = {facts: [] as Fact[], mood: 'hi' as Mood};
  const escrow = (action: Extract<Act, {via: 'escrow'}>['action']): Act => ({via: 'escrow', action});
  const act = (action: Extract<Act, {via: 'review'}>['action']): Act => ({via: 'review', action});
  const budget = review?.reviewerBudgetFunded ?? 0n, budgetText = amountLabel(budget);
  const faucet: Pick<TaskView, 'box' | 'button' | 'act' | 'sign' | 'wallet'> = {box: {strong: '1.000 mUSDC', text: 'Miễn phí, mỗi ngày nhận được một lần'}, button: 'Nhận 1.000 mUSDC',
    act: escrow({kind: 'faucet'}), sign: {index: 1, total: 1}, wallet: {operation: 'Faucet', money: 'Nhận về 1.000 mUSDC'}};
  const whatIsIt: Fact = {kind: 'info', text: 'mUSDC là token thử của trang này, đóng vai đô la. Nó không mua bán được'};
  const openRefund: TaskView = {...base, mood: 'oops', title: 'Mở hoàn tiền cho mọi người', why: s && s.totalContributed >= s.fundingGoal
    ? 'Dự án đủ vốn nhưng không khởi động kịp trong 7 ngày, nên không thể bắt đầu nữa.' : 'Đã hết hạn mà chưa góp đủ vốn, nên dự án dừng ở đây.',
    facts: [{kind: 'info', text: 'Sau bước này, mỗi người góp tự nhận lại tiền của mình.'}, {kind: 'risk', text: 'Mở hoàn tiền rồi không quay lại được'}], button: 'Mở hoàn tiền',
    act: escrow({kind: 'triggerFundingRefund'}), sign: {index: 1, total: 1}, wallet: {operation: 'Trigger Funding Refund', money: free}};
  const settle = review ? act({kind: 'settleTimeout', projectId: review.projectId, reviewId: review.reviewId, snapshot: review.review.snapshot}) : undefined;
  const second = (m?.rejectionCount ?? 0) > 0;
  // Anyone may record the missed deadline on the escrow first; then settling the review changes nothing for this attempt.
  const recorded = !!review && !!m && (m.state !== 2 || review.review.snapshot.attempt <= m.rejectionCount);
  const afterTimeout = s && s.projectState !== 1 ? 'Dự án đã dừng từ trước, bước này chỉ ghi nhận việc trễ hạn' : recorded ? 'Lần nộp đó đã tính là chưa đạt, bạn vẫn được nộp lại một lần'
    : second ? 'Lần nộp này tính là chưa đạt, dự án dừng và hoàn tiền' : 'Lần nộp này tính là chưa đạt, bạn được nộp lại một lần';
  if (role === 'creator') switch (task) {
    case 'create': return {...base, title: 'Kể về dự án của bạn', why: 'Mỗi dự án có một két tiền riêng. Quy tắc giữ và trả tiền được khoá từ lúc tạo, sau đó không ai sửa được, kể cả bạn.', form: 'create',
      facts: [{kind: 'risk', text: 'Tạo rồi không sửa được số tiền, hạn chót và lời hứa'}, {kind: 'info', text: 'Bước sau cần 20 mUSDC tiền công thẩm định cho mỗi cột mốc, lấy từ token thử miễn phí'}], button: 'Tạo dự án', sign: {index: 1, total: 1}, wallet: {operation: 'Create Project', money: free}};
    case 'token': return {...base, title: 'Lấy token thử trước đã', why: `Bước này cần ${budgetText} làm tiền công thẩm định, mà ví bạn chưa đủ. Đây là token miễn phí, không phải tiền thật.`, ...faucet, facts: [whatIsIt], signer: creator};
    case 'enroll': {
      const ready = (review?.coordinatorAllowance ?? 0n) >= budget;
      return {...base, title: 'Để sẵn tiền công thẩm định', why: 'Khoản này trả cho người kiểm tra công việc của bạn. Phần không dùng tới, bạn lấy lại được.',
        box: {strong: budgetText, text: `Đủ cho ${budget / 10_000_000n} lượt thẩm định, mỗi lượt 10 mUSDC`}, signer: creator, sign: {index: ready ? 2 : 1, total: 2},
        facts: [{kind: 'info', text: 'Chưa nạp thì chưa ai góp vốn được'}],
        button: ready ? `Nạp ${budgetText}` : `Cho phép dùng ${budgetText}`, wallet: ready ? {operation: 'Register Project', money: `Gửi đi ${budgetText}`} : {operation: 'Approve', money: `Cho phép dùng tối đa ${budgetText}, chưa gửi đi`},
        act: id && act({kind: ready ? 'registerProject' : 'approveReviewBudget', projectId: id, amount: budget})};
    }
    case 'waitFunding': return {...base, mood: 'wait', wait: true, title: 'Chờ mọi người góp vốn', why: 'Bạn không cần làm gì. Trang tự cập nhật khi có người góp.', form: 'share',
      box: s && {strong: `${amountLabel(s.totalContributed)} trên ${amountLabel(s.fundingGoal)}`, text: 'đã góp vào két'},
      facts: s ? [{kind: 'due', text: `Nhận góp vốn tới ${time(s.fundingDeadline)}`}, {kind: 'risk', text: 'Hết hạn mà chưa đủ vốn thì mọi người được nhận lại tiền'}] : []};
    case 'triggerFundingRefund': return {...openRefund, signer: creator};
    case 'activate': return {...base, title: 'Khởi động dự án', why: 'Báo cho mọi người biết bạn bắt đầu làm. Tiền vẫn nằm yên trong két.', button: 'Khởi động', signer: creator,
      facts: s?.activationDeadline ? [{kind: 'due', text: `Khởi động trước ${time(s.activationDeadline)}`}, {kind: 'risk', text: 'Quá hạn này mà chưa khởi động thì dự án phải hoàn tiền'}] : [],
      act: escrow({kind: 'activate'}), sign: {index: 1, total: 1}, wallet: {operation: 'Activate Project', money: free}};
    case 'evidence': return {...base, title: second ? 'Nộp lại bằng chứng' : 'Nộp bằng chứng đã làm xong', form: 'evidence', button: 'Nộp bằng chứng', signer: creator,
      why: second ? 'Lần trước chưa được duyệt. Bạn sửa lại rồi nộp thêm một lần nữa, đây là lần cuối.' : 'Trang tự tính "dấu vân tay" của file. Sau này ai sửa dù một chữ cũng bị phát hiện.',
      facts: m ? [{kind: 'due', text: `Nộp trước ${time(second ? m.retryDeadline : m.submissionDeadline)}`}, {kind: 'risk', text: 'Nộp rồi không sửa lại được. Quá hạn thì dự án dừng và tiền còn trong két trả lại người góp'},
        {kind: 'info', text: 'Nộp xong bạn chỉ có khoảng 24 giờ để mời người thẩm định, nên hãy hẹn trước một người'}] : [],
      sign: {index: 1, total: 1}, wallet: {operation: 'Submit Evidence', money: free}};
    case 'invite': return {...base, title: 'Mời người thẩm định', why: 'Họ sẽ xem bằng chứng và quyết định bạn đã làm xong hay chưa.', form: 'invite', button: 'Gửi lời mời', signer: creator,
      facts: m && review ? [{kind: 'due', text: `Mời và được nhận trước ${time(lastInvite(review))}`}, {kind: 'risk', text: 'Không ai nhận kịp thì lần nộp này tính là chưa đạt'}] : [],
      sign: {index: 1, total: 1}, wallet: {operation: 'Propose Review', money: 'Không gửi tiền, giữ sẵn 10 mUSDC tiền công'}};
    case 'expireInvitation': return {...base, mood: 'oops', title: s?.projectState === 1 ? 'Lời mời đã hết hạn' : 'Đóng lời mời cũ', button: 'Đóng lời mời cũ', signer: creator,
      why: s?.projectState === 1 ? 'Người được mời chưa nhận kịp. Bạn đóng lời mời cũ rồi mời người khác.' : 'Dự án đã dừng nhưng lời mời cũ vẫn đang giữ 10 mUSDC tiền công của bạn. Đóng nó lại rồi bạn lấy tiền về được.',
      facts: s?.projectState === 1 && m && review ? [{kind: 'due', text: `Còn mời được tới ${time(lastInvite(review))}`}] : [],
      act: review && act({kind: 'expireProposal', projectId: review.projectId, proposalId: review.proposal.id}), sign: {index: 1, total: 1}, wallet: {operation: 'Expire Proposal', money: free}};
    case 'waitAcceptance': {
      const latest = lastInvite(review!), {proposal} = review!, again = proposal.acceptBy < latest, replaceable = (s?.blockTimestamp ?? latest) < latest;
      return {...base, mood: 'wait', wait: true, title: 'Chờ kết quả thẩm định', form: 'share', why: `Đang chờ người thẩm định ${short(proposal.proposedReviewer)} bấm nhận việc.`,
        facts: [{kind: 'due', text: `Họ cần nhận trước ${time(proposal.acceptBy)}`},
          again ? {kind: 'info', text: `Quá hạn thì bạn mời được người khác, tới ${time(latest)}`} : {kind: 'risk', text: `Quá hạn này thì không còn kịp mời người khác, và lần nộp này tính là chưa đạt${second ? '. Đây là lần nộp cuối nên dự án sẽ dừng' : ''}`},
          ...replaceable ? [{kind: 'info', text: 'Lâu quá chưa thấy họ nhận thì bạn huỷ lời mời này và mời ví khác, miễn là còn trước hạn'} as Fact] : []],
        signer: creator, cancel: replaceable ? {label: 'Huỷ lời mời, mời ví khác', act: act({kind: 'cancelProposal', projectId: review!.projectId, proposalId: proposal.id}), wallet: {operation: 'Cancel Proposal', money: 'Không gửi tiền, 10 mUSDC giữ sẵn trở lại quỹ thẩm định'}} : undefined};
    }
    case 'waitDecision': return {...base, mood: 'wait', wait: true, title: 'Chờ kết quả thẩm định', why: `Đang chờ người thẩm định ${short(review!.review.assignedReviewer)} trả lời. Bạn không cần làm gì.`,
      facts: [{kind: 'due', text: `Họ cần trả lời trước ${time(review!.review.snapshot.deadline)}`}, {kind: 'info', text: 'Quá hạn thì họ mất 10 mUSDC tiền cọc, khoản đó về bạn'},
        {kind: 'risk', text: second ? 'Đây là lần cuối. Bị từ chối nữa thì tiền trong két trả lại người góp' : 'Nếu bị từ chối, bạn được nộp lại một lần'}]};
    case 'waitReviewDeadline': return {...base, mood: 'oops', wait: true, title: 'Không kịp mời thêm người', why: 'Mỗi người thẩm định cần ít nhất 24 giờ để xem, mà thời gian còn lại ít hơn thế.',
      facts: m ? [{kind: 'due', text: `Hết hạn thẩm định lúc ${time(m.reviewDeadline, 'up')}`}, {kind: 'info', text: second ? 'Sau đó dự án dừng, tiền trong két trả lại người góp' : 'Sau đó lần nộp này tính là chưa đạt và bạn được nộp lại một lần'}] : []};
    case 'settleTimeout': return {...base, mood: 'oops', title: 'Người thẩm định trả lời trễ', why: 'Họ không quyết định kịp hạn. Bạn ghi nhận việc trễ hạn để đi tiếp.', button: 'Ghi nhận trễ hạn', signer: creator,
      facts: [{kind: 'info', text: 'Họ mất 10 mUSDC tiền cọc, khoản đó về bạn'}, {kind: 'info', text: afterTimeout}],
      act: settle, sign: {index: 1, total: 1}, wallet: {operation: 'Settle Timeout', money: free}};
    case 'processTimeout': {
      const reviewing = m?.state === 2, again = reviewing && !second;
      return {...base, mood: 'oops', title: reviewing ? 'Hết hạn thẩm định' : 'Đã quá hạn nộp bằng chứng', button: 'Ghi nhận quá hạn', signer: creator,
        why: again ? 'Không có ai thẩm định kịp. Bạn ghi nhận để mở lần nộp lại.' : 'Dự án không thể đi tiếp. Bạn ghi nhận để mọi người nhận lại tiền còn trong két.',
        facts: [{kind: 'risk', text: again ? 'Bạn chỉ còn một lần nộp nữa' : 'Dự án dừng tại đây, không mở lại được'}],
        act: escrow({kind: 'processTimeout', milestoneId}), sign: {index: 1, total: 1}, wallet: {operation: 'Process Milestone Timeout', money: free}};
    }
    case 'finalize': return {...base, title: 'Nhận tiền về ví', why: 'Có hai lần ký: lần đầu chốt kết quả, lần sau chuyển tiền về ví bạn.', button: 'Chốt cột mốc', signer: creator, facts: [],
      box: m && {strong: amountLabel(m.allocation), text: 'sẽ về ví bạn sau hai lần ký'}, act: escrow({kind: 'finalize', milestoneId}), sign: {index: 1, total: 2}, wallet: {operation: 'Finalize Milestone', money: free}};
    case 'withdraw': return {...base, title: 'Nhận tiền về ví', why: 'Kết quả đã chốt. Còn một lần ký nữa để tiền về ví bạn.', button: `Nhận ${amountLabel(s!.creatorWithdrawable)}`, signer: creator, facts: [],
      box: {strong: amountLabel(s!.creatorWithdrawable), text: 'đang chờ bạn trong két'}, act: escrow({kind: 'withdraw'}), sign: {index: 2, total: 2}, wallet: {operation: 'Withdraw Released Funds', money: `Nhận về ${amountLabel(s!.creatorWithdrawable)}`}};
    case 'badge': return {...base, mood: 'yay', title: 'Nhận huy hiệu hoàn thành', why: 'Huy hiệu chứng minh bạn đã làm xong dự án. Nó gắn với ví của bạn, không mua bán hay chuyển đi được.', button: 'Nhận huy hiệu', signer: creator,
      act: {via: 'badge'}, sign: {index: 1, total: 1}, wallet: {operation: 'Issue', money: 'Không gửi tiền, nhận một huy hiệu'}};
    case 'closeBudget': case 'claimBudgetRefund': {
      const closed = task === 'claimBudgetRefund', left = closed ? review!.project.refundable : review!.project.available;
      return {...base, title: 'Lấy lại tiền công chưa dùng', why: `Bạn đã nạp cho ${budget / 10_000_000n} lượt mà chưa dùng hết. Phần còn lại vẫn là của bạn.`, signer: creator,
        box: {strong: amountLabel(left), text: 'sẽ về ví bạn'}, button: closed ? `Lấy lại ${amountLabel(left)}` : 'Đóng quỹ thẩm định', act: act({kind: closed ? 'claimProjectRefund' : 'closeProjectBudget', projectId: id!, amount: left}),
        sign: {index: closed ? 2 : 1, total: 2}, wallet: closed ? {operation: 'Claim Project Refund', money: `Nhận về ${amountLabel(left)}`} : {operation: 'Close Project Budget', money: free}};
    }
    case 'claimCompensation': {const owed = me?.compensationAvailable ?? 0n; return {...base, title: 'Nhận khoản bù vì thẩm định trễ', why: 'Người thẩm định trả lời trễ nên mất một phần tiền cọc. Phần đó là của bạn.', signer: creator,
      box: {strong: amountLabel(owed), text: 'đang chờ bạn'}, button: `Nhận ${amountLabel(owed)}`, act: act({kind: 'claimSlashCredit', amount: owed}), sign: {index: 1, total: 1}, wallet: {operation: 'Claim Slash Credit', money: `Nhận về ${amountLabel(owed)}`}};}
  }
  if (role === 'contributor') switch (task) {
    case 'connect': case 'token': return {...base, title: 'Nhận token thử', why: 'Đây là trang thử nghiệm nên bạn dùng token miễn phí, không phải tiền thật.', ...faucet, facts: [whatIsIt]};
    case 'choose': return {...base, title: 'Chọn dự án để góp', why: 'Xem họ hứa làm gì và cần bao nhiêu. Chưa có gì được gửi đi ở màn hình này.', form: 'choose'};
    case 'fund': {
      const ready = amount > 0n && (s?.accountAllowance ?? 0n) >= amount;
      return {...base, title: 'Góp vốn cho dự án', why: 'Tiền vào két của dự án, chủ dự án chưa lấy được. Có hai lần ký: lần đầu cho phép, lần sau mới chuyển.', form: 'fund',
        facts: s ? [{kind: 'due', text: `Góp trước ${time(s.fundingDeadline)}`}, {kind: 'risk', text: 'Góp rồi không tự rút ra được, trừ khi dự án thất bại'}] : [],
        button: amount > 0n ? ready ? `Góp ${amountLabel(amount)}` : `Cho phép dùng ${amountLabel(amount)}` : 'Nhập số tiền trước', sign: {index: ready ? 2 : 1, total: 2},
        act: amount > 0n ? escrow({kind: ready ? 'contribute' : 'approve', amount}) : undefined,
        wallet: amount <= 0n ? undefined : ready ? {operation: 'Contribute', money: `Gửi đi ${amountLabel(amount)}`} : {operation: 'Approve', money: `Cho phép dùng tối đa ${amountLabel(amount)}, chưa gửi đi`}};
    }
    case 'waitOpening': return {...base, mood: 'wait', wait: true, title: 'Dự án chưa mở nhận vốn', why: `Đang chờ chủ dự án ${short(s!.creator)} nạp tiền công thẩm định. Trang chặn góp vốn trước lúc đó để tiền của bạn không bị kẹt.`,
      facts: [{kind: 'due', text: `Hạn góp vốn là ${time(s!.fundingDeadline)}`}]};
    case 'ownProject': return {...base, mood: 'oops', title: 'Đây là dự án của chính bạn', why: 'Trang không cho chủ dự án góp vào dự án của mình. Bạn mở ví, đổi sang tài khoản khác, hoặc chọn dự án khác.', facts: []};
    case 'closed': return {...base, mood: 'oops', title: 'Dự án này không nhận góp vốn nữa', why: 'Đã đủ vốn, hết hạn hoặc đã kết thúc. Bạn chọn dự án khác nhé.', facts: []};
    case 'track': {
      const waiting = !s || s.projectState === 0 ? s && s.totalContributed >= s.fundingGoal ? `Két đã đủ vốn. Đang chờ chủ dự án khởi động.` : 'Két chưa đủ vốn. Đang chờ thêm người góp.'
        : m?.state === 1 ? 'Chủ dự án đang làm và sẽ nộp bằng chứng.' : m?.state === 2 ? 'Bằng chứng đã nộp. Đang chờ người thẩm định.' : m?.state === 4 ? 'Bằng chứng chưa đạt. Chủ dự án được nộp lại một lần.' : 'Bằng chứng đã được duyệt.';
      const due = !s ? undefined : s.projectState === 0 ? s.totalContributed >= s.fundingGoal ? s.activationDeadline : s.fundingDeadline : m?.state === 1 ? m.submissionDeadline : m?.state === 2 ? m.reviewDeadline : m?.state === 4 ? m.retryDeadline : undefined;
      return {...base, mood: 'wait', wait: true, title: 'Theo dõi dự án', why: `${waiting} Bạn không cần làm gì.`, box: s && {strong: amountLabel(s.accountContribution), text: 'bạn đã góp vào dự án này'},
        facts: due ? [{kind: 'due', text: `Hạn của bước này: ${time(due)}`}, {kind: 'info', text: m?.state === 2 && !second ? 'Quá hạn mà không ai thẩm định thì chủ dự án được nộp lại một lần. Dự án dừng hẳn thì bạn mới nhận lại tiền còn trong két' : 'Quá hạn mà không xong thì bạn nhận lại tiền còn trong két'}] : []};
    }
    case 'triggerFundingRefund': return openRefund;
    case 'settleTimeout': case 'processTimeout': return {...base, mood: 'oops', title: 'Dự án bị quá hạn', why: 'Có người không làm kịp hạn. Ai cũng có thể ghi nhận việc này để dự án đi tiếp hoặc mở hoàn tiền.', button: 'Ghi nhận quá hạn', facts: [],
      act: task === 'settleTimeout' ? settle : escrow({kind: 'processTimeout', milestoneId}), sign: {index: 1, total: 1}, wallet: {operation: task === 'settleTimeout' ? 'Settle Timeout' : 'Process Milestone Timeout', money: free}};
    case 'claimRefund': return {...base, title: 'Nhận lại tiền', why: 'Dự án không hoàn thành, đây không phải lỗi của bạn. Phần tiền còn trong két được trả lại cho người góp.', button: 'Nhận lại tiền',
      facts: s && s.totalReleaseCredited > 0n ? [{kind: 'info', text: 'Một phần đã trả cho cột mốc làm xong, nên số nhận lại ít hơn số đã góp'}] : [],
      box: s && {strong: amountLabel(refundShare(world)), text: 'sẽ về ví bạn'}, act: escrow({kind: 'claimRefund'}), sign: {index: 1, total: 1}, wallet: {operation: 'Claim Refund', money: `Nhận về ${amountLabel(refundShare(world))}`}};
  }
  if (role === 'reviewer') switch (task) {
    case 'connect': case 'token': return {...base, title: 'Nhận token thử', why: 'Bạn cần token để đặt cọc. Đây là token miễn phí, không phải tiền thật.', ...faucet, facts: [whatIsIt, ...waitingInvitation(world)]};
    case 'stake': {
      const need = me ? stakeNeeded(me) : 100_000_000n, ready = (me?.allowance ?? 0n) >= need, more = (me?.principal ?? 0n) > 0n;
      return {...base, title: more ? `Đặt thêm ${amountLabel(need)}` : `Đặt cọc ${amountLabel(need)}`, why: more ? 'Tiền cọc của bạn chưa đủ 100 mUSDC trống để nhận việc mới.' : 'Tiền cọc cho thấy bạn nghiêm túc. Nó vẫn là của bạn và rút lại được.',
        facts: [...waitingInvitation(world), {kind: 'info', text: 'Mỗi lượt thẩm định được 10 mUSDC tiền công, kết luận Đạt hay Chưa đạt đều như nhau'}, {kind: 'risk', text: 'Nhận việc mà trễ hạn thì mất 10 mUSDC'}, {kind: 'info', text: 'Muốn rút cọc phải chờ 48 giờ'}], button: ready ? `Đặt cọc ${amountLabel(need)}` : `Cho phép dùng ${amountLabel(need)}`,
        act: act({kind: ready ? 'stake' : 'approve', amount: need}), sign: {index: ready ? 2 : 1, total: 2},
        wallet: ready ? {operation: 'Stake', money: `Gửi đi ${amountLabel(need)} vào quỹ cọc`} : {operation: 'Approve', money: `Cho phép dùng tối đa ${amountLabel(need)}, chưa gửi đi`}};
    }
    case 'waitInvitation': return {...base, mood: 'wait', wait: true, title: 'Chờ lời mời', why: 'Bạn đã sẵn sàng. Gửi địa chỉ ví cho chủ dự án để họ mời bạn, lời mời sẽ hiện ngay tại đây.', form: 'invitation', facts: [{kind: 'info', text: 'Chưa nhận việc thì tiền cọc không bị khoá'}]};
    case 'accept': return {...base, title: 'Nhận lời mời', why: 'Đọc kỹ dự án và hạn chót rồi hãy nhận. Nhận rồi là có trách nhiệm phải trả lời.', form: 'invitation', button: 'Nhận việc',
      facts: [{kind: 'due', text: `Nhận trước ${time(review!.proposal.acceptBy)}`}, {kind: 'due', text: `Trả lời trước ${time(review!.proposal.snapshot.deadline)}`}, {kind: 'risk', text: '100 mUSDC tiền cọc bị khoá tới khi bạn trả lời. Trễ hạn thì mất 10 mUSDC'},
        {kind: 'info', text: 'Trả lời đúng hạn thì bạn nhận 10 mUSDC tiền công, dù đạt hay chưa đạt'}, {kind: 'info', text: 'Không muốn nhận thì cứ bỏ qua. Lời mời tự hết hạn, bạn không mất gì'}],
      act: act({kind: 'acceptReview', projectId: review!.projectId, proposalId: review!.proposal.id}), sign: {index: 1, total: 1}, wallet: {operation: 'Accept Review', money: 'Không gửi tiền, khoá 100 mUSDC tiền cọc'}};
    case 'decide': return {...base, title: 'Xem bằng chứng và quyết định', why: 'So bằng chứng với lời hứa ban đầu. Đạt hay chưa đạt đều được, miễn là có lý do rõ ràng.', form: 'decide', button: 'Gửi quyết định',
      facts: [{kind: 'due', text: `Trả lời trước ${time(review!.review.snapshot.deadline)}, trễ là mất 10 mUSDC`}, {kind: 'risk', text: 'Quyết định rồi không đổi lại được'},
        ...second ? [{kind: 'risk', text: 'Đây là lần nộp cuối. Chưa đạt nữa thì dự án dừng và tiền còn trong két trả lại người góp'} as Fact] : [], {kind: 'info', text: 'Đạt hay chưa đạt, bạn đều nhận 10 mUSDC tiền công'}],
      sign: {index: 1, total: 1}, wallet: {operation: 'Record Decision', money: 'Không gửi tiền, ghi có 10 mUSDC tiền công'}};
    case 'missedDeadline': return {...base, mood: 'oops', title: 'Bạn đã trễ hạn trả lời', why: 'Lượt này không còn ghi quyết định được. Bạn ghi nhận để mở khoá phần tiền cọc còn lại.', button: 'Mở khoá tiền cọc',
      facts: [{kind: 'risk', text: 'Bạn mất 10 mUSDC tiền cọc, khoản đó về chủ dự án'}, {kind: 'info', text: '90 mUSDC còn lại vẫn là của bạn'}], act: settle, sign: {index: 1, total: 1}, wallet: {operation: 'Settle Timeout', money: 'Không gửi tiền, trừ 10 mUSDC tiền cọc'}};
    case 'reward': {const owed = me?.rewardAvailable ?? 0n; return {...base, title: 'Nhận tiền công', why: 'Tiền công được để riêng cho bạn, lúc nào nhận cũng được.', box: {strong: amountLabel(owed), text: 'đang chờ bạn'}, button: `Nhận ${amountLabel(owed)}`,
      act: act({kind: 'claimRewards', amount: owed}), sign: {index: 1, total: 1}, wallet: {operation: 'Claim Rewards', money: `Nhận về ${amountLabel(owed)}`}};}
    case 'requestWithdraw': return {...base, title: 'Rút tiền cọc về', why: 'Không muốn nhận việc nữa thì rút cọc. Bạn gửi yêu cầu, chờ 48 giờ, rồi rút.', box: {strong: amountLabel(me!.available), text: 'rút được'}, button: 'Gửi yêu cầu rút',
      facts: [{kind: 'info', text: 'Trong lúc chờ, phần này không dùng để nhận việc mới được'}], act: act({kind: 'requestWithdraw', amount: me!.available}), sign: {index: 1, total: 2}, wallet: {operation: 'Request Withdraw', money: 'Không gửi tiền, bắt đầu chờ 48 giờ'}};
    case 'waitStake': return {...base, mood: 'wait', wait: true, title: 'Chờ 48 giờ', why: 'Yêu cầu rút đã được ghi nhận. Bạn đóng trang này được, khi quay lại trang vẫn nhớ đúng bước.', box: {strong: amountLabel(me!.pending), text: 'đang chờ rút'},
      facts: [{kind: 'due', text: `Rút được từ ${time(me!.readyAt, 'up')}`}]};
    case 'withdrawStake': return {...base, title: 'Rút tiền cọc về', why: 'Đã đủ 48 giờ. Còn một lần ký nữa để tiền về ví bạn.', box: {strong: amountLabel(me!.pending), text: 'sẽ về ví bạn'}, button: `Rút ${amountLabel(me!.pending)}`,
      act: act({kind: 'withdraw'}), sign: {index: 2, total: 2}, wallet: {operation: 'Withdraw', money: `Nhận về ${amountLabel(me!.pending)}`}};
  }
  return {...base, mood: 'wait', wait: true, title: 'Đang đọc blockchain', why: 'Chờ một chút, trang đang lấy thông tin mới nhất.'};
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
  const failed = s?.projectState === 2, done: StepState = {state: 'done', note: 'Đã xong'}, next = (note: string): StepState => ({state: 'next', note});
  // A stopped project never went through the steps after the one that failed.
  const reached: Record<string, boolean> = !s ? {} : {tell: true, budget: !!review?.project.exists, funding: s.totalContributed >= s.fundingGoal, start: s.milestones.some(item => item.state !== 0)};
  return flow.steps.map((item, index) => {
    if (index === now) return {state: 'now', note: 'Đang ở đây'};
    if (flow.role === 'creator' && failed && !item.optional) return reached[item.id] ? done : next('Đã dừng');
    if (item.id === 'refund') return s?.accountRefundClaimed ? done : next(s?.projectState === 3 ? 'Không cần tới' : 'Chỉ khi dự án thất bại');
    if (item.id === 'unused' && index < now) return review?.project.closed && !review.project.refundable ? done : next(review && !review.project.available && !review.project.refundable ? 'Không cần tới' : 'Để sau cũng được');
    if (item.id === 'leave' && index < now) return me && !me.principal && !me.pending ? done : next('Để sau cũng được');
    return index < now ? done : next(item.optional ? 'Không bắt buộc' : item.wait ? 'Chỉ cần chờ' : '');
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
  const yay = (title: string, text: string): DoneView => ({mood: 'yay', title, text}), oops = (title: string, text: string): DoneView => ({mood: 'oops', title, text});
  const s = after.world.project, was = before.world.project;
  if (role === 'creator') {
    if (!s) return undefined;
    if (s.projectState === 2 && was?.projectState !== 2) return oops('Dự án dừng ở đây', 'Tiền còn trong két được trả lại cho người góp vốn. Phần tiền công chưa dùng vẫn là của bạn.');
    if (before.step === 'tell') return yay('Két của dự án đã sẵn sàng!', 'Quy tắc đã khoá, không ai sửa được nữa. Còn một việc nữa thì mọi người mới góp vốn được.');
    if (before.step === 'budget') return yay('Dự án đã mở nhận vốn!', 'Gửi đường dẫn dự án cho bạn bè để họ xem và góp vốn.');
    if (before.step === 'funding' && after.step === 'start') return yay('Đủ vốn rồi!', `${amountLabel(s.totalContributed)} đang nằm trong két. Bạn chưa rút được, phải làm xong việc đã.`);
    if (before.step === 'start') return yay('Dự án đã bắt đầu!', 'Giờ là lúc làm việc thật. Nhớ chụp ảnh, giữ hoá đơn để làm bằng chứng, và hẹn trước một người thẩm định.');
    if (before.step === 'evidence' && after.step === 'invite') return yay('Đã khoá bằng chứng!', 'Tiếp theo, mời một người kiểm tra giúp bạn trong vòng 24 giờ.');
    if (before.step === 'invite' && after.step === 'result' && after.task === 'waitAcceptance') return yay('Đã gửi lời mời!', 'Người thẩm định cần bấm nhận trước hạn. Bạn có thể nhắn cho họ một tiếng.');
    if (before.step === 'result' && after.step === 'money') return yay('Tin vui: công việc được duyệt!', 'Giờ bạn có thể lấy tiền ra khỏi két.');
    if (after.step === 'evidence' && current(after.world)?.state === 4) {
      const ended = lastReview(after.world);
      return ended === 'rejected' ? oops('Lần này chưa được duyệt', 'Tiền vẫn nằm yên trong két. Bạn được sửa và nộp lại một lần nữa.')
        : oops('Lần này chưa có kết quả', `${ended === 'late' ? 'Người thẩm định không trả lời kịp hạn. 10 mUSDC tiền cọc của họ là khoản bù cho bạn, nhận ở cuối dự án.' : 'Không ai nhận thẩm định kịp hạn.'} Đây không phải là bị từ chối. Bạn được nộp lại một lần nữa.`);
    }
    if (before.step === 'money' && after.step !== 'money') {
      const got = `${amountLabel(s.totalCreatorWithdrawn - (was?.totalCreatorWithdrawn ?? 0n))} đã về ví!`;
      return s.projectState === 3 ? yay(got, 'Két của dự án giờ đã trống. Còn một món quà cho bạn.') : yay(got, `Xong cột mốc ${milestoneIndex(before) + 1}. Tiền của cột mốc tiếp theo vẫn nằm trong két.`);
    }
    if (before.step === 'badge') return {...yay('Huy hiệu đã về ví bạn!', 'Ai cũng có thể kiểm tra huy hiệu này trên blockchain.'), badge: true};
    if (before.step === 'unused' && after.step === 'end') return yay('Tiền đã về ví!', s.projectState === 3 ? 'Phần tiền công còn lại là của người thẩm định, họ sẽ tự nhận.' : 'Bạn đã nhận lại phần tiền công chưa dùng.');
    return undefined;
  }
  if (role === 'contributor') {
    if (before.step === 'token') return yay('Ví bạn đã có token thử!', 'Giờ chọn dự án và số tiền muốn góp.');
    if (before.step === 'fund' && after.step === 'track') return yay('Cảm ơn bạn!', `${amountLabel(s!.accountContribution)} đang nằm an toàn trong két. Chủ dự án chỉ lấy được khi làm xong và được duyệt.`);
    if (before.step === 'track' && after.task === 'completed') return yay('Dự án bạn góp vốn đã hoàn tất!', 'Bằng chứng được duyệt nên két đã mở cho chủ dự án.');
    if (before.step === 'track' && after.step === 'refund') return oops('Dự án không hoàn thành', 'Đây không phải lỗi của bạn. Tiền còn trong két là của người góp, bạn nhận lại được.');
    if (before.step === 'refund' && s) return yay(`${amountLabel(refundShare(before.world))} đã về ví!`, 'Đây chính là lý do tiền phải nằm trong két chứ không đưa thẳng cho chủ dự án.');
    return undefined;
  }
  if (before.step === 'token') return yay('Ví bạn đã có token thử!', 'Giờ đặt cọc để sẵn sàng nhận việc.');
  if (before.step === 'stake' && after.step === 'invitation') return yay('Bạn đã sẵn sàng nhận việc!', 'Khi có người mời, lời mời sẽ hiện ngay ở bước sau.');
  if (before.step === 'invitation' && after.step === 'decide') return yay('Bạn đã nhận việc!', 'Giờ mở bằng chứng và so với điều chủ dự án đã hứa.');
  if (before.step === 'decide' && before.task === 'missedDeadline') return oops('Đã ghi nhận trễ hạn', '10 mUSDC tiền cọc đã chuyển cho chủ dự án. Phần còn lại đã được mở khoá.');
  if (before.step === 'decide' && after.step === 'reward') return after.world.review?.review.state === 3
    ? yay('Đã ghi quyết định: chưa đạt', `${s?.projectState === 2 ? 'Đây là lần nộp cuối nên dự án dừng, tiền còn trong két trả lại người góp.' : 'Chủ dự án được sửa và nộp lại một lần nữa.'} Bạn vẫn nhận đủ tiền công, vì tiền công không phụ thuộc vào kết quả.`)
    : yay('Đã ghi quyết định: đạt!', 'Tiền cọc của bạn được mở khoá, và bạn có 10 mUSDC tiền công chờ nhận.');
  // An invitation can take the place of these two steps before anything was collected.
  if (before.step === 'reward' && (after.world.me?.rewardAvailable ?? 0n) < (before.world.me?.rewardAvailable ?? 0n)) return yay(`${amountLabel(before.world.me?.rewardAvailable ?? 0n)} đã về ví!`, 'Bạn có thể giữ tiền cọc để nhận việc tiếp, hoặc rút về.');
  if (before.step === 'leave' && after.step !== 'leave' && (after.world.me?.principal ?? 0n) < (before.world.me?.principal ?? 0n)) return yay('Tiền cọc đã về ví!', 'Muốn thẩm định tiếp thì đặt cọc lại bất cứ lúc nào.');
  return undefined;
}

/** "Tiền đang ở đâu?": three places, every number read from the chain. */
export function moneyCells(role: Role, {project: s, review, me}: World, account?: Address): {id: string; label: string; value?: bigint}[] {
  const vault = s && s.totalContributed - s.totalCreatorWithdrawn - s.totalRefunded;
  const wallet = {id: 'wallet', label: 'Ví của bạn', value: me && sameAddress(me.account, account) ? me.balance : undefined};
  if (role === 'creator') return [wallet, {id: 'vault', label: 'Két dự án', value: vault}, {id: 'budget', label: 'Quỹ thẩm định', value: review && review.project.available + review.project.reserved + review.project.refundable}];
  if (role === 'contributor') return [wallet, {id: 'vault', label: 'Két dự án', value: vault}, {id: 'creator', label: 'Chủ dự án đã nhận', value: s?.totalCreatorWithdrawn}];
  return [wallet, {id: 'stake', label: 'Tiền cọc', value: me?.principal}, {id: 'reward', label: 'Tiền công chờ nhận', value: me?.rewardAvailable}];
}
