import type {OnchainSnapshot} from './types';

type FundingState = Pick<OnchainSnapshot,
  | 'projectState'
  | 'blockTimestamp'
  | 'fundingDeadline'
  | 'activationDeadline'
  | 'totalContributed'
  | 'fundingGoal'
  | 'accountContribution'
  | 'accountRefundClaimed'
>;

/** True once a v2 project's activation window has closed, by block time. Always false for v1, which has no window. */
export function activationOverdue(state: Pick<OnchainSnapshot, 'blockTimestamp' | 'activationDeadline'>): boolean {
  return typeof state.activationDeadline === 'bigint' && state.blockTimestamp > state.activationDeadline;
}

export function fundingActionAvailability(state: FundingState) {
  const funding = state.projectState === 0;
  const full = state.totalContributed === state.fundingGoal;
  // v2 closes activation after the window and only then lets a fully funded project refund; v1 has neither rule.
  const overdue = activationOverdue(state);
  return {
    canFund: funding && state.blockTimestamp <= state.fundingDeadline
      && state.totalContributed < state.fundingGoal,
    canActivate: funding && full && !overdue,
    canTriggerRefund: funding && state.blockTimestamp > state.fundingDeadline
      && (!full || overdue),
    canClaimRefund: state.projectState === 2 && state.accountContribution > 0n
      && !state.accountRefundClaimed,
  };
}

type MilestoneState = Pick<OnchainSnapshot,
  | 'projectState'
  | 'blockTimestamp'
  | 'currentMilestoneId'
  | 'milestones'
>;

export function milestoneActionAvailability(state: MilestoneState, isCreator: boolean, isReviewer: boolean) {
  const milestone = state.milestones[Number(state.currentMilestoneId)];
  const active = state.projectState === 1 && milestone !== undefined;
  return {
    canSubmitEvidence: active && isCreator && (
      (milestone.state === 1 && state.blockTimestamp <= milestone.submissionDeadline)
      || (milestone.state === 4 && milestone.rejectionCount === 1
        && state.blockTimestamp <= milestone.retryDeadline)
    ),
    canReview: active && isReviewer && milestone.state === 2
      && state.blockTimestamp <= milestone.reviewDeadline,
    canProcessTimeout: active && (
      (milestone.state === 1 && state.blockTimestamp > milestone.submissionDeadline)
      || (milestone.state === 2 && state.blockTimestamp > milestone.reviewDeadline)
      || (milestone.state === 4 && state.blockTimestamp > milestone.retryDeadline)
    ),
    canFinalize: active && milestone.state === 3,
  };
}
