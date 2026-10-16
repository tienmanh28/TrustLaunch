import type {Address, Hash, Hex} from 'viem';

export type TransactionPhase =
  | 'idle'
  | 'wallet_unavailable'
  | 'wrong_network'
  | 'awaiting_signature'
  | 'pending'
  | 'confirmation_unknown'
  | 'submission_unknown'
  | 'simulation_failed'
  | 'preparation_failed'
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
  blockNumber: bigint;
  blockTimestamp: bigint;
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

export interface OnchainEvent {
  eventName: string;
  blockNumber: bigint;
  transactionHash: Hash;
  logIndex: number;
  args: Record<string, unknown>;
}

export interface TransactionUpdate {
  phase: TransactionPhase;
  hash?: Hash;
  message?: string;
  receiptBlockNumber?: bigint;
}
