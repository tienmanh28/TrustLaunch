import type {Value} from '../../text';
import type vi from './projectContext.vi';

const en: typeof vi = {
  contributed: (amount: Value) => `New contribution: ${amount} Mock USDC`,
  contributedDescription: (slice: Value, slice2: Value, amount: Value) => `Demo wallet ${slice}...${slice2} contributed ${amount} Mock USDC to the escrow.`,
  justNow: 'Just now',
  project: 'Project',
  contributedGlobal: 'New contribution',
  contributedGlobalDescription: (amount: Value) => `Contributed ${amount} Mock USDC to the escrow contract.`,
  milestone: 'Milestone',
  votedApprove: 'Voted to APPROVE',
  votedReject: 'Voted to REJECT',
  votedDescription: (weightUSDC: Value, slice: Value) => `Voted with a weight of ${weightUSDC} Mock USDC on ${slice}...`,
  paidOut: 'Milestone paid out',
  paidOutDescription: 'The smart contract paid out the milestone successfully.',
  terminated: (reason: Value) => `Project ended: ${reason}`,
  refunded: 'Escrow refund claimed',
  refundedDescription: (refundedAmount: Value) => `Withdrew a refund of ${refundedAmount} Mock USDC to the wallet.`,
  created: 'Campaign created on Sepolia',
  createdDescription: (fundingGoalUSDC: Value) => `Deployed the escrow contract for a goal of ${fundingGoalUSDC} Mock USDC.`,
  createdGlobal: 'New campaign created',
  createdGlobalDescription: (title: Value) => `Campaign ${title} was deployed on the Sepolia testnet.`,
};

export default en;
