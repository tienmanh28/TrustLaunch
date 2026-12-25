import type vi from './financialClaims.vi';

const en: typeof vi = {
  claimRewards: 'Claim review fees',
  claimSlashCredit: 'Claim missed-deadline compensation',
  claimProjectRefund: 'Claim the review fee budget refund',
  closeProjectBudget: 'Finalize the review fee budget',
  budgetUnverified: 'Could not verify the review fee budget yet.',
  budgetClosed: 'The review fee budget has already been finalized.',
  projectRunning: 'The project has not ended. The budget is still reserved for reviews.',
  budgetInUse: 'An invitation, a review or a reserved part of the budget is still open. It needs to be finished first.',
  budgetNotClosed: 'The review fee budget has not been finalized yet.',
  onlyCreator: "Only the project creator's wallet can claim the unused budget.",
  noBudgetRefund: 'There is no review fee budget refund to claim yet.',
  sessionChanged: 'The wallet session has changed. Prepare this claim again before signing.',
  walletSwitched: 'The browser switched to another wallet. Read the blockchain again.',
  accountChanged: 'The wallet account or session has changed. Prepare this claim again.',
  noRewards: 'There are no review fees to claim yet.',
  noCompensation: 'There is no missed-deadline compensation to claim yet.',
  noRefund: 'There is no budget refund to claim yet.',
  amountChanged: 'The amount you can claim has changed. Read the blockchain again and confirm the new amount.',
  receiptNoBlock: 'The receipt does not have a block that can be verified yet.',
  receiptNotCanonical: 'The receipt is not on the canonical chain yet.',
};

export default en;
