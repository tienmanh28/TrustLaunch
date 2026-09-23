export type ProjectCategory = 
  | 'Mã nguồn mở'
  | 'DeSci & Môi trường'
  | 'Bảo mật & Quyền riêng tư'
  | 'Công cụ lập trình'
  | 'Giáo dục & Xã hội'
  | 'Cơ sở hạ tầng Web3';

export type ProjectStatus = 
  | 'FUNDING'       // Đang gọi vốn
  | 'IN_PROGRESS'   // Đang thực hiện
  | 'VOTING'        // Đang biểu quyết
  | 'COMPLETED'     // Hoàn thành
  | 'TERMINATED';   // Đã chấm dứt

export type MilestoneStatus = 
  | 'NOT_STARTED'   // Chưa bắt đầu
  | 'IN_PROGRESS'   // Đang thực hiện
  | 'VOTING'        // Đang biểu quyết
  | 'APPROVED'      // Đã thông qua
  | 'REJECTED'      // Bị từ chối
  | 'RELEASED';     // Đã giải ngân

export interface MilestoneProof {
  summary: string;
  deliverables: { label: string; url: string }[];
  submittedAt: string;
  notes?: string;
}

export interface MilestoneVoting {
  votesFor: number;
  votesAgainst: number;
  totalVoters: number;
  quorumPercentage: number;
  endsAt: string;
  userVoted?: 'FOR' | 'AGAINST';
}

export interface Milestone {
  id: string;
  order: number;
  title: string;
  description: string;
  deadline: string;
  releasePercentage: number; // e.g. 20 for 20%
  amountUSDC: number;
  status: MilestoneStatus;
  proof?: MilestoneProof;
  voting?: MilestoneVoting;
  releaseTxHash?: string;
  releasedAt?: string;
}

export interface ProjectDocument {
  id: string;
  title: string;
  type: 'WHITEPAPER' | 'AUDIT' | 'SPEC' | 'LEGAL';
  fileSize: string;
  updatedAt: string;
  url: string;
}

export type ActivityEventType = 
  | 'PROJECT_CREATED'
  | 'CONTRIBUTION_RECEIVED'
  | 'MILESTONE_SUBMITTED'
  | 'PROOF_SUBMITTED'
  | 'VOTING_OPENED'
  | 'VOTE_CAST'
  | 'MILESTONE_APPROVED'
  | 'FUNDS_RELEASED'
  | 'REFUND_CLAIMED'
  | 'PROJECT_TERMINATED';

export interface ProjectActivityEvent {
  id: string;
  type: ActivityEventType;
  titleVi: string;
  description: string;
  timestamp: string;
  txHash: string;
  actorAddress: string;
  amountUSDC?: number;
  status: 'CONFIRMED' | 'PENDING' | 'REVERTED';
}

export interface Project {
  id: string;
  title: string;
  tagline: string;
  description: string;
  detailedOverview: string;
  category: ProjectCategory;
  status: ProjectStatus;
  founderAddress: string;
  founderName: string;
  contractAddress: string;
  network: string; // e.g., 'Sepolia'
  bannerUrl: string;
  logoUrl: string;
  websiteUrl: string;
  githubUrl?: string;
  
  fundingGoalUSDC: number;
  totalRaisedUSDC: number;
  totalReleasedUSDC: number;
  escrowBalanceUSDC: number;
  contributorsCount: number;
  minContributionUSDC: number;
  maxContributionUSDC: number;
  startDate: string;
  endDate: string;
  daysRemaining: number;
  
  milestones: Milestone[];
  documents: ProjectDocument[];
  activities: ProjectActivityEvent[];
  
  // User's contribution if any
  userContributionUSDC?: number;
  userRefundableUSDC?: number;
}

export type ContributionTxState = 
  | 'IDLE'
  | 'NO_WALLET'
  | 'WRONG_NETWORK'
  | 'INSUFFICIENT_BALANCE'
  | 'AWAITING_SIGNATURE'
  | 'USER_REJECTED'
  | 'PENDING'
  | 'CONFIRMED'
  | 'REVERTED';

export interface UserVoteRecord {
  projectId: string;
  projectTitle: string;
  milestoneId: string;
  milestoneTitle: string;
  choice: 'APPROVE' | 'REJECT';
  votingWeightUSDC: number;
  timestamp: string;
  txHash: string;
  status: 'ACTIVE' | 'PASSED' | 'REJECTED';
}

export interface UserRefundRecord {
  projectId: string;
  projectTitle: string;
  contractAddress: string;
  eligibleRefundUSDC: number;
  reason: string;
  status: 'AVAILABLE' | 'CLAIMED';
  claimTxHash?: string;
}

export interface UserTransactionRecord {
  id: string;
  projectId: string;
  projectTitle: string;
  action: 'Góp vốn' | 'Giải ngân' | 'Rút hoàn tiền' | 'Biểu quyết' | 'Tạo chiến dịch';
  amountUSDC?: number;
  timestamp: string;
  txHash: string;
  status: 'Thành công' | 'Đang xử lý' | 'Thất bại';
}
