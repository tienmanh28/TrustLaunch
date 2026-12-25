import type {ReactNode} from 'react';
import type vi from './contributorGuide.vi';

const en: typeof vi = {
  badPrincipal: "The amount used to work out the refund isn't valid.",
  label: 'Contribution guide',
  title: 'Your contribution',
  totals: (fundingGoal: ReactNode, totalContributed: ReactNode, remaining: ReactNode) => <>Goal: {fundingGoal} · Raised: {totalContributed} · Still needed: {remaining}</>,
  allowToken: 'Allow use of the token',
  confirmContribution: 'Confirm the contribution',
  preparing: (amount: ReactNode) => <>You're about to contribute {amount}. Approving doesn't move any money; only the contribution transaction after it moves tokens from your wallet to the contract that holds the funds.</>,
  afterFunding: "Once the conditions are met and the project is activated, the funds stay in the contract and are paid out milestone by milestone. There's still a risk that the project isn't completed.",
  refundsOpen: 'The project has moved to refunds.',
  claimable: (part: ReactNode) => <>You can claim: {part}</>,
  claimed: '0 mUSDC · already claimed',
  unverified: 'Not verified yet; refresh before you sign',
  checking: 'Checking the fund and your contribution',
  recheck: 'Check the refund again',
  recorded: (accountContribution: ReactNode, remainingRefundPool: ReactNode) => <>Contribution recorded for this wallet: {accountContribution}. Left in the refund fund: {remainingRefundPool}.</>,
  walletClaimed: 'This wallet has already claimed its refund.',
  signToClaim: 'You need to sign a transaction to claim the refund. The contract works out what you actually receive from your contribution and what is left in the fund; compare the amount before you sign.',
  noContribution: 'This wallet has no eligible contribution yet.',
  refundsLater: "Refunds are available only once the project moves to refunds; what you actually receive depends on your contribution and what is left in the fund, and a full refund isn't guaranteed.",
};

export default en;
