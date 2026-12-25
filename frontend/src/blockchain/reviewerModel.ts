import {formatTokenAmount, parseTokenAmount} from './tokenAmount';
import {formatChainTime} from '../utils/chainTime';
import {type Address, type Hash} from 'viem';
import type {FinancialAction} from './financialClaims';
import type {ReviewAction} from './reviewModel';
import {TransactionFlowError, WrongNetworkError, isUserRejected} from './transactions';
import {clientError, hasErrorCode} from './clientError';
import {messages} from '../i18n';

const t = () => messages('core').reviewerModel;

export interface ReviewerSnapshot {
  account: Address; blockNumber: bigint; blockHash: Hash; timestamp: bigint;
  rewardAvailable?: bigint; compensationAvailable?: bigint;
  principal: bigint; locked: bigint; pending: bigint; readyAt: bigint;
  active: bigint; available: bigint; capacity: bigint; eligible: boolean;
  balance: bigint; allowance: bigint; minimum: bigint; bond: bigint; max: bigint; delay: bigint;
}
export type ReviewerAction = {kind: 'approve' | 'stake' | 'requestWithdraw'; amount: bigint}
  | {kind: 'cancelWithdraw' | 'withdraw'} | ReviewAction | FinancialAction;
export const musdc = (amount: bigint) => `${formatTokenAmount(amount)} mUSDC`;
export function parseStakeAmount(input: string): bigint {
  if (!/^\d+(\.\d{1,6})?$/.test(input.trim())) throw clientError('action_check', t().amountFormat);
  const amount = parseTokenAmount(input);
  if (amount <= 0n) throw clientError('action_check', t().amountPositive);
  if (amount > 2n ** 256n - 1n) throw clientError('action_check', t().amountRange);
  return amount;
}
export function checkReviewerSnapshot(s: ReviewerSnapshot) {
  if (s.bond <= 0n || s.active > s.max || s.locked + s.pending > s.principal) throw clientError('action_check', t().stakeMismatch);
  const slots = s.max - s.active;
  const collateral = s.available / s.bond;
  const capacity = s.principal < s.minimum ? 0n : slots < collateral ? slots : collateral;
  if (s.available !== s.principal - s.locked - s.pending || s.capacity !== capacity || s.eligible !== (capacity > 0n)
    || s.locked !== s.active * s.bond || (s.pending === 0n) !== (s.readyAt === 0n)) throw clientError('action_check', t().stakeMismatch);
}
export function capacityReasons(s: ReviewerSnapshot): string[] {
  const reasons: string[] = [];
  if (s.active >= s.max) reasons.push(t().maxActive(s.max));
  if (s.principal < s.minimum) reasons.push(t().belowMinimum(musdc(s.minimum)));
  if (s.available < s.bond) reasons.push(t().notEnoughForReview(musdc(s.bond)));
  if (s.pending > 0n) reasons.push(t().withdrawalHolds(musdc(s.pending)));
  return reasons;
}
export function validateReviewerAction(s: ReviewerSnapshot, action: ReviewerAction) {
  if ('amount' in action && action.amount <= 0n) throw clientError('action_check', t().amountPositive);
  if ((action.kind === 'approve' || action.kind === 'stake') && action.amount > s.balance) throw clientError('action_check', t().balanceLow);
  if (action.kind === 'stake' && action.amount > s.allowance) throw clientError('action_check', t().allowanceLow);
  if (action.kind === 'requestWithdraw') {
    if (s.pending > 0n) throw clientError('action_check', t().withdrawalPending);
    if (action.amount > s.available) throw clientError('action_check', t().availableLow(musdc(action.amount), musdc(s.available)));
  }
  if (action.kind === 'cancelWithdraw' || action.kind === 'withdraw') {
    if (s.pending === 0n) throw clientError('action_check', t().noWithdrawal);
    if (action.kind === 'withdraw' && s.timestamp < s.readyAt) throw clientError('action_check', t().withdrawalEarly(reviewerTime(s.readyAt, 'up')));
  }
}
export function reviewerTime(timestamp: bigint, round?: 'up') {
  return t().zoned(formatChainTime(timestamp, round));
}
const errorCopy: Record<string, string> = {
  get AlreadyRegistered() {return t().alreadyRegistered;},
  get EnrollmentTooLate() {return t().enrollmentTooLate;},
  get UnsupportedProjectTerms() {return t().unsupportedTerms;},
  get DeadlineNotReached() {return t().deadlineNotReached;},
  get RetryUnavailable() {return t().retryUnavailable;},
  get Unauthorized() {return t().unauthorized;},
  get NotAssignedReviewer() {return t().notAssigned;},
  get ReviewExpired() {return t().reviewExpired;},
  get DuplicateDecision() {return t().duplicateDecision;},
  get InvalidRationaleHash() {return t().zeroRationale;},
  get EscrowStateMismatch() {return t().escrowMismatch;},
  get DeadlinePassed() {return t().deadlinePassed;},
  get NotProposedReviewer() {return t().notProposed;},
  get AssignmentExpired() {return t().assignmentExpired;},
  get StaleProposal() {return t().staleProposal;},
  get StaleSnapshot() {return t().staleSnapshot;},
  get InsufficientReviewTime() {return t().insufficientTime;},
  get InsufficientRewardBalance() {return t().budgetLow;},
  get OutstandingReview() {return t().outstanding;},
  get InvalidState() {return t().invalidState;},
  get ProjectNotTerminal() {return t().notTerminal;},
  get AlreadyClosed() {return t().alreadyClosed;},
  get InvalidProject() {return t().invalidProject;},
  get UnknownProject() {return t().invalidProject;},
  get InvalidEscrow() {return t().invalidEscrow;},
  get InvalidProjectState() {return t().stateChanged;},
  get InvalidMilestoneState() {return t().stateChanged;},
  get InvalidMilestoneId() {return t().invalidMilestone;},
  get InvalidBinding() {return t().invalidBinding;},
  get UnsupportedToken() {return t().invalidBinding;},
  get UnsupportedTokenBehavior() {return t().tokenBehavior;},
  get InvalidReviewer() {return t().invalidReviewer;},
  get ZeroAmount() {return t().amountPositive;},
  get WithdrawalPending() {return t().withdrawalPending;},
  get NoWithdrawalRequest() {return t().noWithdrawal;},
  get IneligibleReviewer() {return t().ineligible;},
  get CapacityExceeded() {return t().capacityExceeded;},
  get DuplicateLock() {return t().lockMismatch;},
  get InvalidLockState() {return t().lockMismatch;},
  get AlreadySettled() {return t().alreadySettled;},
  get NothingToClaim() {return t().nothingToClaim;},
  get TimestampOverflow() {return t().timestampRange;},
  get ReentrantCall() {return t().reentrant;},
  get TokenCallFailed() {return t().tokenCall;},
  get TokenBalanceQueryFailed() {return t().tokenCall;},
  get ZeroAddress() {return t().zeroAddress;},
  get InsufficientBalance() {return t().balanceLow;},
  get InsufficientAllowance() {return t().allowanceLow;},
};
/** What each transaction is called on screen; the claim actions have their own labels in financialClaims. */
export const ACTION_LABELS: Record<ReviewerAction['kind'], string> = {
  get approve() {return t().approve;}, stake: 'Stake mUSDC', get requestWithdraw() {return t().requestWithdraw;}, get cancelWithdraw() {return t().cancelWithdraw;}, get withdraw() {return t().withdraw;},
  get approveReviewBudget() {return t().approveReviewBudget;}, get registerProject() {return t().registerProject;}, get proposeReview() {return t().proposeReview;},
  get acceptReview() {return t().acceptReview;}, get cancelProposal() {return t().cancelProposal;}, get expireProposal() {return t().expireProposal;}, get recordDecision() {return t().recordDecision;},
  get settleTimeout() {return t().settleTimeout;}, get closeProjectBudget() {return t().closeProjectBudget;}, get claimProjectRefund() {return t().claimProjectRefund;},
  get claimRewards() {return t().claimRewards;}, get claimSlashCredit() {return t().claimSlashCredit;},
};
export class ReviewerPreflightError extends Error {}
export const reviewerError = (error: unknown, action?: ReviewerAction): string =>
  reviewerErrorReason(error, action) ?? t().incomplete;
/** The reason we can name, or undefined when all we have is the generic sentence. */
export function reviewerErrorReason(error: unknown, action?: ReviewerAction): string | undefined {
  if (error instanceof ReviewerPreflightError) return error.message;
  if (error instanceof WrongNetworkError) return t().wrongNetwork;
  if (isUserRejected(error)) return t().rejected;
  if (error instanceof TransactionFlowError && ['submission_unknown', 'simulation_failed', 'preparation_failed', 'not_executed'].includes(error.phase)) return error.message;
  if (error instanceof TransactionFlowError && error.phase === 'confirmation_unknown') return t().confirmationUnknown;
  const seen = new Set<unknown>();
  let current = error;
  while (current && typeof current === 'object' && !seen.has(current)) {
    seen.add(current);
    const value = current as {data?: {errorName?: string; args?: readonly unknown[]}; cause?: unknown};
    const name = value.data?.errorName;
    const args = value.data?.args;
    if (name === 'InsufficientAvailableStake' && args) return t().availableLow(musdc(args[0] as bigint), musdc(args[1] as bigint));
    if (name === 'WithdrawalNotReady' && args) return t().withdrawalEarly(reviewerTime(args[0] as bigint, 'up'));
    if (name === 'NothingToClaim' && action) return action.kind === 'claimRewards' ? t().noRewards : action.kind === 'claimProjectRefund' ? t().noBudgetRefund : action.kind === 'claimSlashCredit' ? t().noSlashCredit : errorCopy.NothingToClaim;
    if (name && errorCopy[name]) return errorCopy[name];
    current = value.cause;
  }
  // Only our plain client validation errors are suitable as primary copy; viem details remain diagnostic.
  return hasErrorCode(error, 'action_check', 'session_changed') ? (error as Error).message : undefined;
}
