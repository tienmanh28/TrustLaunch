import type {Address, Hash, Hex} from 'viem';

export type TransactionPhase =
  | 'idle'
  | 'wrong_network'
  | 'awaiting_signature'
  | 'pending'
  | 'confirmed'
  | 'user_rejected'
  | 'reverted';

export interface OnchainMilestone {
  allocation: bigint;
  submissionDeadline: bigint;
  reviewDeadline: bigint;
  retryDeadline: bigint;
  rejectionCount: number;
  criteriaHash: Hex;
  evidenceHash: Hex;
  evidenceURI: string;
  state: number;
}

export interface OnchainSnapshot {
  creator: Address;
  reviewer: Address;
  fundingToken: Address;
  fundingGoal: bigint;
  fundingDeadline: bigint;
  reviewPeriod: bigint;
  retryPeriod: bigint;
  projectState: number;
  currentMilestoneId: bigint;
  totalContributed: bigint;
  totalReleaseCredited: bigint;
  creatorWithdrawable: bigint;
  totalCreatorWithdrawn: bigint;
  remainingRefundPool: bigint;
  totalRefunded: bigint;
  milestones: OnchainMilestone[];
  account?: Address;
  accountEthBalance: bigint;
  accountTokenBalance: bigint;
  accountAllowance: bigint;
  accountContribution: bigint;
  accountRefundClaimed: boolean;
}

export interface TransactionUpdate {
  phase: TransactionPhase;
  hash?: Hash;
  message?: string;
}
