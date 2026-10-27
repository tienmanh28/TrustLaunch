import type {Project, UserVoteRecord, UserRefundRecord} from '../../types';
import type {GlobalActivityItem} from '../../mocks/activity';
import {arrayOf, hasShape, isFiniteNumber as number, isString as string, oneOf} from '../persistence/safePersistence';

const activityFields = {
  id: string, type: oneOf(['PROJECT_CREATED', 'CONTRIBUTION_RECEIVED', 'MILESTONE_SUBMITTED',
    'PROOF_SUBMITTED', 'VOTING_OPENED', 'VOTE_CAST', 'MILESTONE_APPROVED', 'FUNDS_RELEASED',
    'REFUND_CLAIMED', 'PROJECT_TERMINATED']),
  titleVi: string, description: string, timestamp: string, txHash: string, actorAddress: string,
  status: oneOf(['CONFIRMED', 'PENDING', 'REVERTED']),
};
const activity = (value: unknown) => hasShape(value, activityFields, {amountUSDC: number});
const globalActivity = (value: unknown) => hasShape(value,
  {...activityFields, projectId: string, projectTitle: string}, {amountUSDC: number});
const document = (value: unknown) => hasShape(value, {
  id: string, title: string, type: oneOf(['WHITEPAPER', 'AUDIT', 'SPEC', 'LEGAL']),
  fileSize: string, updatedAt: string, url: string,
});
const proof = (value: unknown) => hasShape(value, {
  summary: string, submittedAt: string,
  deliverables: arrayOf(item => hasShape(item, {label: string, url: string})),
}, {notes: string});
const voting = (value: unknown) => hasShape(value, {
  votesFor: number, votesAgainst: number, totalVoters: number, quorumPercentage: number, endsAt: string,
}, {userVoted: oneOf(['FOR', 'AGAINST'])});
const milestone = (value: unknown) => hasShape(value, {
  id: string, order: number, title: string, description: string, deadline: string,
  releasePercentage: number, amountUSDC: number,
  status: oneOf(['NOT_STARTED', 'IN_PROGRESS', 'VOTING', 'APPROVED', 'REJECTED', 'RELEASED']),
}, {proof, voting, releaseTxHash: string, releasedAt: string});
const project = (value: unknown) => hasShape(value, {
  id: string, title: string, tagline: string, description: string, detailedOverview: string,
  category: oneOf(['Mã nguồn mở', 'DeSci & Môi trường', 'Bảo mật & Quyền riêng tư',
    'Công cụ lập trình', 'Giáo dục & Xã hội', 'Cơ sở hạ tầng Web3']),
  status: oneOf(['FUNDING', 'IN_PROGRESS', 'VOTING', 'COMPLETED', 'TERMINATED']),
  founderAddress: string, founderName: string, contractAddress: string, network: string,
  bannerUrl: string, logoUrl: string, websiteUrl: string, startDate: string, endDate: string,
  fundingGoalUSDC: number, totalRaisedUSDC: number, totalReleasedUSDC: number,
  escrowBalanceUSDC: number, contributorsCount: number, minContributionUSDC: number,
  maxContributionUSDC: number, daysRemaining: number,
  milestones: arrayOf(milestone), documents: arrayOf(document), activities: arrayOf(activity),
}, {githubUrl: string, userContributionUSDC: number, userRefundableUSDC: number});
const vote = (value: unknown) => hasShape(value, {
  projectId: string, projectTitle: string, milestoneId: string, milestoneTitle: string,
  choice: oneOf(['APPROVE', 'REJECT']), votingWeightUSDC: number, timestamp: string,
  txHash: string, status: oneOf(['ACTIVE', 'PASSED', 'REJECTED']),
});
const refund = (value: unknown) => hasShape(value, {
  projectId: string, projectTitle: string, contractAddress: string, eligibleRefundUSDC: number,
  reason: string, status: oneOf(['AVAILABLE', 'CLAIMED']),
}, {claimTxHash: string});

export const isPersistedProjects = (value: unknown): value is Project[] => arrayOf(project)(value);
export const isPersistedVotes = (value: unknown): value is UserVoteRecord[] => arrayOf(vote)(value);
export const isPersistedRefunds = (value: unknown): value is UserRefundRecord[] => arrayOf(refund)(value);
export const isPersistedActivities = (value: unknown): value is GlobalActivityItem[] => arrayOf(globalActivity)(value);
