import type {ReactNode} from 'react';
import type {Value, Wrap} from '../../text';
import type vi from './financialClaimCards.vi';

const en: typeof vi = {
  rewardsSource: 'your review fees',
  compensationSource: 'your compensation for missed review deadlines',
  unusedBudgetSource: 'the unused review fee budget',
  closeBudgetSummary: (musdc: Value) => `You're closing the review fee budget with ${musdc} unused. This step doesn't transfer tokens yet; after the transaction is confirmed, get the money back in a separate transaction.`,
  claimSummary: (musdc: Value, description: Value) => `You'll receive ${musdc} from ${description}.`,
  receivingWallet: (account: ReactNode) => <>Receiving wallet: {account}</>,
  project: (projectId: ReactNode) => <>Project: {projectId}</>,
  allProjectsCredit: 'This is everything credited to the wallet across all projects, not only the project you have open.',
  noApprovalNeeded: 'No token approval is needed. The amount and your permission are read again right before you sign.',
  confirm: (label: ReactNode) => <>Confirm: {label}</>,
  rewardsLabel: 'Review fees',
  rewardsTitle: 'Review fees you can claim',
  rewardsScope: "The wallet's total rewards across projects. They're separate from the collateral.",
  unread: 'Not read yet',
  walletBalance: (musdc: ReactNode) => <>Wallet token balance: {musdc}</>,
  rewardRule: (term: Wrap, term2: Wrap) => <>A reviewer is only rewarded <span className="whitespace-nowrap">({term('reward')})</span> for making a valid decision (approve or reject) in time. A missed deadline <span className="whitespace-nowrap">({term2('timeout')})</span> earns no reward.</>,
  rewardsUnread: "The rewards couldn't be read yet.",
  noRewards: 'There are no review fees to claim yet.',
  rewardsPastNote: "This amount doesn't include rewards already claimed. Claims made in this session appear in the transaction section; see the history for earlier ones.",
  compensationTitle: 'Compensation for missed review deadlines',
  compensationScope: 'Compensation the creator can claim across all projects.',
  creatorWalletBalance: (musdc: ReactNode) => <>Wallet token balance: {musdc}</>,
  compensationWhy: "This is credited because a reviewer accepted a review but didn't decide before the deadline.",
  compensationUnread: "The compensation couldn't be read yet.",
  noCompensation: 'There is no compensation for missed deadlines to claim yet.',
  budgetTitle: 'Project review fee budget',
  budgetFunded: 'Review fee budget originally funded',
  budgetAvailable: 'Unused, still set aside for reviews',
  budgetReserved: 'Held for an invitation or a review',
  budgetRefundable: 'Unused review fee budget that can be refunded',
  creatorBalance: (musdc: ReactNode) => <>Creator wallet token balance: {musdc}</>,
  budgetTechnical: 'Budget technical details',
  budgetRaw: (available: ReactNode, reserved: ReactNode, refundable: ReactNode) => <>Available (raw): {available} · Held (raw): {reserved} · Refundable (raw): {refundable}</>,
  budgetSeparate: "This refund belongs to this project only. It's separate from review fees, compensation for missed deadlines and the contributions in escrow.",
  budgetClosed: 'The budget is closed; the refundable amount comes from the chain.',
  budgetNeedsClose: 'The project has ended and no review is open; the budget must be closed before you can get it back.',
};

export default en;
