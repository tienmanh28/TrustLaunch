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
  /** Mined successfully, but the contract event that proves the action is missing (see actionOutcome.ts). */
  | 'not_executed'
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
  /** Registry the escrow is bound to (zero address = none). null = no such getter; undefined = not read. */
  enrollmentRegistry?: Address | null;
  fundingToken: Address;
  fundingGoal: bigint;
  fundingDeadline: bigint;
  /** Contract v2 only. null = this bytecode has no such getter (v1 and older); undefined = not read. */
  activationDeadline?: bigint | null;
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
