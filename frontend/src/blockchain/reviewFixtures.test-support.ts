import {zeroAddress, zeroHash} from 'viem';
import type {ReviewerConfig} from './config';
import type {ProjectReviewSnapshot} from './reviewModel';
import {reviewerFixture} from './reviewerFixtures.test-support';
export const reviewConfig: ReviewerConfig = {chainId: 11155111, registryAddress: `0x${'b'.repeat(40)}`, registryDeploymentBlock: 1n, mockUSDCAddress: `0x${'c'.repeat(40)}`, stakingAddress: `0x${'d'.repeat(40)}`, coordinatorAddress: `0x${'e'.repeat(40)}`};
export const creator = `0x${'9'.repeat(40)}` as const, escrow = `0x${'8'.repeat(40)}` as const;
export const projectId = `0x${'2'.repeat(64)}` as const, proposalId = `0x${'3'.repeat(64)}` as const, reviewId = `0x${'4'.repeat(64)}` as const;
export function reviewFixture(): ProjectReviewSnapshot {
  const account = reviewerFixture(), snapshot = {projectId, milestoneId: 0n, attempt: 1, evidenceHash: `0x${'5'.repeat(64)}` as const, criteriaHash: `0x${'6'.repeat(64)}` as const, deadline: 173800n};
  return {projectId, creator, escrow, blockNumber: account.blockNumber, blockHash: account.blockHash, timestamp: account.timestamp,
    supported: true, currentReviewState: 0, project: {exists: true, closed: false, creator, escrow, available: 10_000_000n, reserved: 10_000_000n, refundable: 0n, openProposal: proposalId, openReview: zeroHash},
    proposal: {exists: true, open: true, id: proposalId, reviewId, proposedReviewer: account.account, nonce: 1n, acceptBy: 87400n, snapshot},
    review: {state: 0, assignedReviewer: zeroAddress, snapshot}, reviewId, lock: [zeroAddress, zeroAddress, 0, false], currentMilestone: 0n, projectState: 1,
    milestone: {state: 2, rejectionCount: 0, evidenceHash: snapshot.evidenceHash, criteriaHash: snapshot.criteriaHash, reviewDeadline: snapshot.deadline, evidenceURI: 'ipfs://evidence'},
    acceptanceTimeout: 86400n, minimumReviewTime: 86400n, reward: 10_000_000n, account};
}
export function proposalFixture() {const s = reviewFixture(); s.project.openProposal = zeroHash; s.proposal.exists = false; s.project.reserved = 0n; s.project.available = 20_000_000n; return s;}

export function activeReviewFixture() {const s = reviewFixture(); s.proposal.open = false; s.project.openProposal = zeroHash; s.project.openReview = s.reviewId; s.review.state = 1; s.review.assignedReviewer = s.account!.account; s.lock = [s.account!.account, creator, 1, false]; return s;}
