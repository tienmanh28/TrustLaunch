import {expect, it} from 'vitest';
import {zeroHash} from 'viem';
import {activeReviewFixture, creator, reviewConfig} from './reviewFixtures.test-support';
import {timeoutReasons, retryStatus, proposalReasons, acceptanceReasons, reviewStatus, reviewerAddressReason} from './reviewModel';
it('overdue is not settled and does not fabricate slash', () => {
  const s = activeReviewFixture(); s.timestamp = s.review.snapshot.deadline + 1n;
  expect(reviewStatus(s)).toBe('Quá hạn, chưa xử lý'); expect(timeoutReasons(s)).toEqual([]); expect(s.lock[2]).toBe(1);
});
it('retry requires fresh evidence, then unstaked invitation is allowed', () => {
  const s = activeReviewFixture(); s.review.state = 4; s.project.openReview = zeroHash; s.project.reserved = 0n; s.project.available = 20_000_000n;
  s.milestone.rejectionCount = 1; s.milestone.state = 4; s.milestone.retryDeadline = s.timestamp + 172800n;
  expect(retryStatus(s)).toContain('Đang chờ bằng chứng mới'); expect(proposalReasons(s, creator).length).toBeGreaterThan(0);
  s.milestone.state = 2; s.milestone.reviewDeadline = s.timestamp + 172800n; s.currentReviewState = 0;
  expect(retryStatus(s)).toBe('Có thể mời reviewer cho lần thử 2'); expect(proposalReasons(s, creator)).toEqual([]);
});
it.each([2, 3, 4])('terminal attempt2 state %s has no attempt3', state => {
  const s = activeReviewFixture(); s.review.snapshot.attempt = 2; s.review.state = state;
  expect(retryStatus(s)).toBe('Đã hết lượt đánh giá lại');
});
it('impossible escrow and absent lock fail closed', () => {
  const s = activeReviewFixture(); s.timestamp = s.review.snapshot.deadline + 1n; s.milestone.criteriaHash = zeroHash; s.lock = [creator, creator, 0, false];
  expect(timeoutReasons(s).length).toBe(2);
});
it('retry acceptance uses fresh candidate capacity and unique snapshot', () => {
  const s = activeReviewFixture(); s.review.state = 0; s.reviewId = zeroHash; s.project.openReview = zeroHash; s.project.openProposal = s.proposal.id; s.proposal.open = true;
  s.milestone.rejectionCount = 1; s.proposal.snapshot.attempt = 2; s.proposal.proposedReviewer = reviewConfig.registryAddress;
  expect(acceptanceReasons(s, s.account!.account)).toContain('Lời mời này dành cho ví reviewer khác.');
});

it('same reviewer may be invited again; no artificial wallet ban',()=>{
  const s=activeReviewFixture();s.milestone.rejectionCount=1;
  expect(reviewerAddressReason(s.review.assignedReviewer,s,reviewConfig)).toBe('');
});
it('fresh evidence with old outstanding review requires cleanup before retry invitation',()=>{
  const s=activeReviewFixture();s.milestone.rejectionCount=1;s.currentReviewState=0;
  expect(retryStatus(s)).toContain('cần xử lý phần bảo đảm của lần cũ');expect(proposalReasons(s,creator)).toContain('Còn lời mời hoặc đánh giá chưa xử lý. Hoàn tất bước đó trước.');
});
