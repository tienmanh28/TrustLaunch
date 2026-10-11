// ReviewCoordinator.REWARD_PER_REVIEW, in six-decimal mUSDC raw units.
// Verified against the Coordinator before Phase 3 creation.
export const REVIEW_REWARD = 10_000_000n;
export const reviewerBudget = (milestoneCount: number): bigint =>
  2n * BigInt(milestoneCount) * REVIEW_REWARD;
