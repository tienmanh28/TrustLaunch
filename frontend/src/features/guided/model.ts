import type {ProjectReviewSnapshot} from '../../blockchain/reviewModel';
import {acceptanceReasons, cleanupReasons, decisionReasons, invitationStatus, proposalReasons, sameAddress, timeoutReasons} from '../../blockchain/reviewModel';
import {budgetCloseReasons} from '../../blockchain/financialClaims';
import type {ReviewerSnapshot} from '../../blockchain/reviewerModel';
import {formatTokenAmount} from '../../blockchain/tokenAmount';
import type {OnchainSnapshot} from '../../blockchain/types';
import {activationOverdue, fundingActionAvailability, milestoneActionAvailability} from '../../blockchain/actionAvailability';
import {messages} from '../../i18n';

const t = () => messages('core').model;
export const amountLabel = (amount: bigint) => `${formatTokenAmount(amount)} mUSDC`;
export type GuidedRole = 'Creator' | 'Reviewer' | 'Contributor' | 'Viewer';
export function projectRole(s: OnchainSnapshot, wallet?: string, review?: ProjectReviewSnapshot): GuidedRole {
  if (!wallet) return 'Viewer';
  if (wallet.toLowerCase() === s.creator.toLowerCase()) return 'Creator';
  if (wallet.toLowerCase() === s.reviewer.toLowerCase() || wallet.toLowerCase() === review?.review.assignedReviewer.toLowerCase() || wallet.toLowerCase() === review?.proposal.proposedReviewer.toLowerCase()) return 'Reviewer';
  return s.account?.toLowerCase() === wallet.toLowerCase() && s.accountContribution > 0n ? 'Contributor' : 'Viewer';
}
/** What the beginner flow knows on top of the project itself. Giving it asks for one precise task instead of a general "wait". */
export interface BeginnerFacts {
  intent: 'creator' | 'contributor' | 'reviewer';
  /** Stake, rewards and token balance of the wallet, read at the same block as the project. */
  account?: ReviewerSnapshot;
  /** Completion badge: undefined = not read, 'none' = this deployment has none. */
  badge?: 'eligible' | 'issued' | 'none';
  /** The reviewer said they want their stake back. */
  leaving?: boolean;
}
export type NextAction = {type: string; title: string; description: string; role: GuidedRole};
export function getProjectNextAction(s: OnchainSnapshot, wallet?: string, correctNetwork = true, review?: ProjectReviewSnapshot, facts?: BeginnerFacts): NextAction {
  const general = generalNextAction(s, wallet, correctNetwork, review);
  if (!facts || !wallet || !correctNetwork) return general;
  const type = facts.intent === 'creator' ? creatorTask(general.type, s, review, facts)
    : facts.intent === 'contributor' ? contributorTask(general.type, s, wallet, review, facts)
      : reviewerTask(general.type, wallet, review, facts);
  return type === general.type ? general : {...general, type};
}
/** The task when no project is chosen yet (or none is waiting for this wallet). */
export function getAccountNextAction(facts: BeginnerFacts): string {
  const me = facts.account;
  if (facts.intent === 'creator') return 'create';
  if (!me) return 'loading';
  if (facts.intent === 'contributor') return me.balance === 0n ? 'token' : 'choose';
  if ((me.rewardAvailable ?? 0n) > 0n) return 'reward';
  if (me.pending > 0n) return me.timestamp >= me.readyAt ? 'withdrawStake' : 'waitStake';
  if (facts.leaving && me.available > 0n) return 'requestWithdraw';
  if (me.capacity === 0n && me.active < me.max) return me.balance < stakeNeeded(me) ? 'token' : 'stake';
  return 'waitInvitation';
}
/** mUSDC missing before the wallet can take one more review: the first 100, or the 10 lost to a missed deadline. */
export function stakeNeeded(me: ReviewerSnapshot): bigint {
  const forMinimum = me.principal < me.minimum ? me.minimum - me.principal : 0n;
  const forBond = me.available < me.bond ? me.bond - me.available : 0n;
  return forMinimum > forBond ? forMinimum : forBond;
}
const overdueReview = (review?: ProjectReviewSnapshot) => !!review && timeoutReasons(review).length === 0;
function creatorTask(general: string, s: OnchainSnapshot, review: ProjectReviewSnapshot | undefined, facts: BeginnerFacts): string {
  if (general === 'withdraw') return general;
  if (overdueReview(review)) return 'settleTimeout';
  if (s.projectState === 0) {
    if (general === 'activate' || general === 'triggerFundingRefund') return general;
    if (!review) return 'loading';
    if (review.project.exists) return 'waitFunding';
    // The reviewer budget is paid from the creator's own test tokens.
    return facts.account && sameAddress(facts.account.account, s.creator) && facts.account.balance < (review.reviewerBudgetFunded ?? 0n) ? 'token' : 'enroll';
  }
  if (s.projectState === 1) {
    if (general !== 'wait' && general !== 'review') return general;
    if (!review) return 'loading';
    if (review.review.state === 1 && review.project.openReview === review.reviewId) return 'waitDecision';
    const open = review.proposal.open && review.project.openProposal === review.proposal.id;
    if (open && invitationStatus(review) === 'pending') return 'waitAcceptance';
    if (s.milestones[Number(s.currentMilestoneId)].reviewDeadline < s.blockTimestamp + review.minimumReviewTime) return 'waitReviewDeadline';
    if (open) return 'expireInvitation';
    return proposalReasons(review, s.creator).length === 0 ? 'invite' : 'waitReviewDeadline';
  }
  if (s.projectState === 3 && facts.badge === undefined) return 'loading';
  if (s.projectState === 3 && facts.badge === 'eligible') return 'badge';
  // An invitation left open when the project stopped still holds 10 mUSDC of the budget, and the budget cannot be closed around it.
  if (review && cleanupReasons(review, s.creator, 'expireProposal').length === 0) return 'expireInvitation';
  if (review?.project.refundable) return 'claimBudgetRefund';
  if (review && review.project.available > 0n && budgetCloseReasons(review).length === 0) return 'closeBudget';
  if ((facts.account?.compensationAvailable ?? 0n) > 0n) return 'claimCompensation';
  return s.projectState === 3 ? 'done' : 'failed';
}
function contributorTask(general: string, s: OnchainSnapshot, wallet: string, review: ProjectReviewSnapshot | undefined, facts: BeginnerFacts): string {
  if (sameAddress(wallet, s.creator)) return 'ownProject';
  const joined = s.accountContribution > 0n;
  if (general === 'claimRefund') return general;
  if (s.projectState === 2) return s.accountRefundClaimed ? 'refunded' : 'closed';
  if (s.projectState === 3) return joined ? 'completed' : 'closed';
  if (s.projectState === 1) return !joined ? 'closed' : overdueReview(review) ? 'settleTimeout' : general === 'processTimeout' ? general : 'track';
  if (general === 'triggerFundingRefund') return joined ? general : 'closed';
  if (joined) return 'track';
  if (general !== 'fund') return 'closed';
  if (!review || !facts.account) return 'loading';
  if (!review.project.exists) return 'waitOpening';
  return facts.account.balance === 0n ? 'token' : 'fund';
}
function reviewerTask(general: string, wallet: string, review: ProjectReviewSnapshot | undefined, facts: BeginnerFacts): string {
  if (general === 'assignedReview') return 'decide';
  if (!review) return getAccountNextAction(facts);
  if (review.review.state === 1 && sameAddress(review.review.assignedReviewer, wallet) && overdueReview(review)) return 'missedDeadline';
  if (review.proposal.open && sameAddress(review.proposal.proposedReviewer, wallet) && invitationStatus(review) === 'pending'
    && acceptanceReasons(review, wallet as `0x${string}`).length === 0) return 'accept';
  return getAccountNextAction(facts);
}
function generalNextAction(s: OnchainSnapshot, wallet?: string, correctNetwork = true, review?: ProjectReviewSnapshot) {
  const role = projectRole(s, wallet, review), f = fundingActionAvailability(s), m = milestoneActionAvailability(s, role === 'Creator', role === 'Reviewer');
  const action = (type: string, title: string, description: string) => ({type, title, description, role});
  if (!wallet) return action('connect', t().connect, t().connectText);
  if (!correctNetwork) return action('network', t().switchNetwork, t().switchNetworkText);
  if (review && role === 'Reviewer' && decisionReasons(review, wallet as `0x${string}`).length === 0) return action('assignedReview', t().reviewEvidence, t().assignedReviewText);
  if (role === 'Reviewer' && review?.account?.account.toLowerCase() === wallet.toLowerCase() && (review.account.rewardAvailable ?? 0n) > 0n) return action('reward', t().claimReward(amountLabel(review.account.rewardAvailable!)), t().claimRewardText);
  if (role === 'Creator' && s.creatorWithdrawable > 0n) return action('withdraw', t().withdraw(amountLabel(s.creatorWithdrawable)), t().withdrawText);
  if (f.canClaimRefund) return action('claimRefund', t().claimRefund, t().claimRefundText);
  if (m.canFinalize) return action('finalize', t().finalize, t().finalizeText);
  if (m.canSubmitEvidence) return action('evidence', t().submitEvidence, t().submitEvidenceText);
  if (m.canReview) return action('review', t().reviewEvidence, t().reviewText);
  if (m.canProcessTimeout) return action('processTimeout', t().processTimeout, t().processTimeoutText);
  if (f.canActivate && role !== 'Creator') return action('wait', t().waitCreator, t().waitCreatorText); // same rule as guardActivation
  if (f.canActivate) return action('activate', t().activate, t().activateText);
  if (f.canTriggerRefund && activationOverdue(s) && s.totalContributed >= s.fundingGoal) return action('triggerFundingRefund', t().openRefunds, t().lateActivationText);
  if (f.canTriggerRefund) return action('triggerFundingRefund', t().openRefunds, t().underfundedText);
  if (f.canFund && role !== 'Creator') return action('fund', t().fund, t().fundText);
  return action('wait', s.projectState === 3 ? t().allDone : t().nothingToDo, s.projectState === 0 ? t().followFunding : t().followProject);
}
export function projectJourney(s: OnchainSnapshot) {
  const milestone = s.milestones[Number(s.currentMilestoneId)] ?? s.milestones.at(-1);
  const state = milestone?.state ?? 0;
  const released = state === 5;
  const completed = [s.projectState !== 0, [2,3,4,5].includes(state), [3,5].includes(state), released, released && s.creatorWithdrawable === 0n];
  const labels = [t().funding, t().evidence, t().review, t().finalized, t().withdrawal];
  const explanations = [t().fundingExplained, t().evidenceExplained, t().reviewExplained, t().finalizedExplained, t().withdrawalExplained];
  const current = completed.findIndex(value => !value);
  return labels.map((label, index) => ({label, explanation: explanations[index], status: s.projectState === 2 || state === 6 || state === 4 && index === 1 ? 'attention' : completed[index] ? 'completed' : index === current ? 'current' : 'upcoming'}));
}
