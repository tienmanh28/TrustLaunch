import {describe, expect, it} from 'vitest';
import {zeroAddress, zeroHash} from 'viem';
import {acceptanceReasons, invitationStatus, proposalExpiryEstimate, proposalReasons, reviewerAddressReason} from './reviewModel';
import {creator, proposalFixture, reviewConfig, reviewFixture} from './reviewFixtures.test-support';
import {musdc, reviewerError, ReviewerPreflightError} from './reviewerModel';
describe('proposal identity/state, economics only at acceptance', () => {
  it('allows creator to propose with zero stake, no collateral, pending withdrawal or full capacity', () => {
    const s = proposalFixture();
    for (const account of [undefined, {...s.account!, principal: 0n, available: 0n, capacity: 0n}, {...s.account!, active: 4n, pending: 200_000_000n, capacity: 0n}]) {
      s.account = account; expect(proposalReasons(s, creator)).toEqual([]);
    }
    expect(proposalReasons(s, reviewConfig.registryAddress).join()).toContain('không có quyền');
  });
  it.each(['bad', zeroAddress, creator, reviewConfig.coordinatorAddress, reviewConfig.stakingAddress, reviewFixture().escrow])('rejects excluded or malformed address %s', address => {
    expect(reviewerAddressReason(address, proposalFixture(), reviewConfig)).not.toBe('');
  });
  it('permits valid reviewer address and does not blacklist smart wallets', () => expect(reviewerAddressReason(reviewFixture().proposal.proposedReviewer, proposalFixture(), reviewConfig)).toBe(''));
  it('blocks active proposal/review, unsupported/unregistered, settled attempt and invalid milestone', () => {
    const s = proposalFixture(); s.project.openProposal = zeroHash.replace(/0$/, '1') as `0x${string}`; expect(proposalReasons(s, creator).join()).toContain('Còn lời mời');
    s.project.openProposal = zeroHash; s.project.openReview = s.reviewId; expect(proposalReasons(s, creator).length).toBeGreaterThan(0);
    s.project.openReview = zeroHash; s.currentReviewState = 2; expect(proposalReasons(s, creator).join()).toContain('đã được xử lý');
    s.currentReviewState = 0; s.project.exists = false; expect(proposalReasons(s, creator).join()).toContain('Chưa hoàn tất');
    s.project.exists = true; s.milestone.state = 4; expect(proposalReasons(s, creator).join()).toContain('Trạng thái');
  });
  it('honors minimum review window equality and estimates capped expiry from chain time', () => {
    const s = proposalFixture(); s.timestamp = 87400n; expect(proposalReasons(s, creator)).toEqual([]); expect(proposalExpiryEstimate(s)).toBe(87400n);
    s.timestamp++; expect(proposalReasons(s, creator).join()).toContain('24 giờ');
  });
});
describe('invitations and current acceptance eligibility', () => {
  it('shows precise fresh preflight stake/capacity reasons as primary Vietnamese copy', () => {
    for (const reason of ['Tổng stake chưa đạt 100 mUSDC.', 'Đã đạt tối đa 4 đánh giá đang hoạt động.', 'Không đủ stake khả dụng để bảo đảm thêm 100 mUSDC.']) expect(reviewerError(new ReviewerPreflightError(reason))).toBe(reason);
  });
  it('eligible reviewer accepts; unrelated wallet never authorized', () => {
    const s = reviewFixture(); expect(acceptanceReasons(s, s.account!.account)).toEqual([]);
    expect(acceptanceReasons(s, creator).join()).toContain('ví reviewer khác'); expect(musdc(s.account!.bond)).toBe('100 mUSDC');
  });
  it('uses chain time at X−1/X/X+1 and ignores browser clock', () => {
    const s = reviewFixture(); for (const timestamp of [87399n,87400n]) {s.timestamp = timestamp; expect(invitationStatus(s)).toBe('pending'); expect(acceptanceReasons(s, s.account!.account)).toEqual([]);}
    s.timestamp = 87401n; expect(invitationStatus(s)).toBe('expired'); expect(acceptanceReasons(s, s.account!.account).join()).toContain('hết hạn');
  });
  it('retains unstaked invitation then top-up makes acceptance possible', () => {
    const s = reviewFixture(); Object.assign(s.account!, {principal: 0n, locked: 0n, active: 0n, available: 0n, capacity: 0n, eligible: false});
    expect(invitationStatus(s)).toBe('pending'); expect(acceptanceReasons(s, s.account!.account).join()).toContain('Tổng stake');
    Object.assign(s.account!, {principal: 100_000_000n, available: 100_000_000n, capacity: 1n, eligible: true}); expect(acceptanceReasons(s, s.account!.account)).toEqual([]);
  });
  it('pending withdrawal/current max capacity block accept for exact reasons', () => {
    const s = reviewFixture(); Object.assign(s.account!, {pending: 150_000_000n, readyAt: 100000n, available: 50_000_000n, capacity: 0n, eligible: false});
    expect(acceptanceReasons(s, s.account!.account).join()).toContain('Yêu cầu rút'); expect(acceptanceReasons(s, s.account!.account).join()).toContain('Không đủ stake');
    Object.assign(s.account!, {principal: 500_000_000n, locked: 400_000_000n, active: 4n, pending: 0n, readyAt: 0n, available: 100_000_000n});
    expect(acceptanceReasons(s, s.account!.account).join()).toContain('tối đa 4');
  });
  it('rejects mixed block/hash account snapshots and live milestone mutations', () => {
    const s = reviewFixture(); s.account!.blockNumber++; expect(acceptanceReasons(s, s.account!.account).join()).toContain('cùng snapshot');
    s.account!.blockNumber--; s.milestone.evidenceHash = zeroHash; expect(invitationStatus(s)).toBe('stale');
  });
  it('distinguishes accepted from stale closed, replaced, and absent proposal', () => {
    const s = reviewFixture(); s.proposal.open = false; s.project.openProposal = zeroHash; expect(invitationStatus(s)).toBe('stale');
    s.review.state = 1; expect(invitationStatus(s)).toBe('accepted');
    s.review.state = 2; expect(invitationStatus(s)).toBe('stale'); s.proposal.exists = false; expect(invitationStatus(s)).toBe('none');
  });
  it.each(['NotProposedReviewer','AssignmentExpired','StaleProposal','StaleSnapshot','InsufficientReviewTime','OutstandingReview','InsufficientRewardBalance','InvalidState','InvalidReviewer','Unauthorized'])('maps nested %s to Vietnamese', errorName => {
    const copy = reviewerError({cause: {data: {errorName}}}); expect(copy).not.toContain(errorName); expect(copy).not.toContain('Chưa thể hoàn tất');
  });
});
