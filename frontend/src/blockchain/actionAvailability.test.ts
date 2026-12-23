import {describe, expect, it} from 'vitest';
import {fundingActionAvailability, milestoneActionAvailability} from './actionAvailability';

const funding = {
  projectState: 0,
  blockTimestamp: 100n,
  fundingDeadline: 100n,
  totalContributed: 100n,
  fundingGoal: 1_000n,
  accountContribution: 100n,
  accountRefundClaimed: false,
};

describe('funding action availability', () => {
  it('uses the block timestamp at the exact funding boundary', () => {
    expect(fundingActionAvailability(funding)).toMatchObject({
      canFund: true,
      canTriggerRefund: false,
    });
    expect(fundingActionAvailability({...funding, blockTimestamp: 101n})).toMatchObject({
      canFund: false,
      canTriggerRefund: true,
    });
  });

  it('v2: a fully funded project can activate up to the activation deadline and refund only after it', () => {
    const full = {...funding, totalContributed: 1_000n, activationDeadline: 200n};
    expect(fundingActionAvailability({...full, blockTimestamp: 150n})).toMatchObject({canActivate: true, canTriggerRefund: false});
    expect(fundingActionAvailability({...full, blockTimestamp: 200n})).toMatchObject({canActivate: true, canTriggerRefund: false});
    expect(fundingActionAvailability({...full, blockTimestamp: 201n})).toMatchObject({canActivate: false, canTriggerRefund: true});
  });

  it('v2: an underfunded project refunds right after the funding deadline, without waiting for the activation window', () => {
    expect(fundingActionAvailability({...funding, blockTimestamp: 101n, activationDeadline: 200n})).toMatchObject({canActivate: false, canTriggerRefund: true});
  });

  it('v1: a fully funded project has no activation deadline and no refund through this path', () => {
    for (const activationDeadline of [null, undefined])
      expect(fundingActionAvailability({...funding, totalContributed: 1_000n, blockTimestamp: 10_000n, activationDeadline})).toMatchObject({canActivate: true, canTriggerRefund: false});
  });

  it('only activates a fully funded project', () => {
    expect(fundingActionAvailability({...funding, totalContributed: 1_000n}).canActivate).toBe(true);
    expect(fundingActionAvailability(funding).canActivate).toBe(false);
  });

  it('disables funding and repeat claim after entering refund mode', () => {
    expect(fundingActionAvailability({...funding, projectState: 2, blockTimestamp: 101n})).toEqual({
      canFund: false,
      canActivate: false,
      canTriggerRefund: false,
      canClaimRefund: true,
    });
    expect(fundingActionAvailability({
      ...funding, projectState: 2, blockTimestamp: 101n, accountRefundClaimed: true,
    }).canClaimRefund).toBe(false);
    expect(fundingActionAvailability({
      ...funding, projectState: 2, blockTimestamp: 101n, accountContribution: 0n,
    }).canClaimRefund).toBe(false);
    expect(fundingActionAvailability({...funding, projectState: 3})).toEqual({
      canFund: false,
      canActivate: false,
      canTriggerRefund: false,
      canClaimRefund: false,
    });
  });
});

const active = {
  projectState: 1,
  blockTimestamp: 100n,
  currentMilestoneId: 0n,
  milestones: [{
    state: 1,
    allocation: 400n,
    submissionDeadline: 100n,
    reviewDeadline: 110n,
    retryDeadline: 120n,
    rejectionCount: 0,
    criteriaHash: `0x${'1'.repeat(64)}` as const,
    evidenceHash: `0x${'0'.repeat(64)}` as const,
    evidenceURI: '',
  }],
};

describe('milestone action availability', () => {
  it('permits only the creator to submit an active milestone at its deadline', () => {
    expect(milestoneActionAvailability(active, true, false).canSubmitEvidence).toBe(true);
    expect(milestoneActionAvailability(active, false, true).canSubmitEvidence).toBe(false);
    expect(milestoneActionAvailability({...active, blockTimestamp: 101n}, true, false).canSubmitEvidence).toBe(false);
    expect(milestoneActionAvailability({...active, blockTimestamp: 101n}, false, false).canProcessTimeout).toBe(true);
  });

  it('permits only the reviewer to decide a submitted milestone before timeout', () => {
    const submitted = {...active, milestones: [{...active.milestones[0], state: 2}]};
    expect(milestoneActionAvailability(submitted, false, true).canReview).toBe(true);
    expect(milestoneActionAvailability(submitted, true, false).canReview).toBe(false);
    expect(milestoneActionAvailability({...submitted, blockTimestamp: 111n}, false, true).canReview).toBe(false);
    expect(milestoneActionAvailability({...submitted, blockTimestamp: 111n}, false, false).canProcessTimeout).toBe(true);
  });

  it('allows one bounded retry and permissionless finalization only after approval', () => {
    const rejected = {...active, milestones: [{...active.milestones[0], state: 4, rejectionCount: 1}]};
    expect(milestoneActionAvailability(rejected, true, false).canSubmitEvidence).toBe(true);
    expect(milestoneActionAvailability({...rejected, blockTimestamp: 121n}, true, false).canSubmitEvidence).toBe(false);
    expect(milestoneActionAvailability({...active, milestones: [{...active.milestones[0], state: 3}]}, false, false).canFinalize).toBe(true);
  });

  it('disables all milestone actions after project completion regardless of wallet role', () => {
    const completed = {...active, projectState: 3, milestones: [{...active.milestones[0], state: 5}]};
    expect(milestoneActionAvailability(completed, true, true)).toEqual({
      canSubmitEvidence: false,
      canReview: false,
      canProcessTimeout: false,
      canFinalize: false,
    });
  });
});
