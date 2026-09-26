import type {OnchainSnapshot} from './types';

type FundingState = Pick<OnchainSnapshot,
  | 'projectState'
  | 'blockTimestamp'
  | 'fundingDeadline'
  | 'totalContributed'
  | 'fundingGoal'
  | 'accountContribution'
  | 'accountRefundClaimed'
>;

export function fundingActionAvailability(state: FundingState) {
  const funding = state.projectState === 0;
  return {
    canFund: funding && state.blockTimestamp <= state.fundingDeadline
      && state.totalContributed < state.fundingGoal,
    canActivate: funding && state.totalContributed === state.fundingGoal,
    canTriggerRefund: funding && state.blockTimestamp > state.fundingDeadline
      && state.totalContributed < state.fundingGoal,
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
