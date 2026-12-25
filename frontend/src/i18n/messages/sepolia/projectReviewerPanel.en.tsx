import type {ReactNode} from 'react';
import type vi from './projectReviewerPanel.vi';

const en: typeof vi = {
  olderBlock: 'The RPC returned an older block than the last read; refresh and try again.',
  chainUnread: "The chain couldn't be read yet; try Read again from chain. Actions are locked for now.",
  title: 'Milestone review',
  reviewerTasks: 'Reviewer tasks',
  refresh: 'Read again from chain',
  connectWallet: 'Connect wallet',
  notConfigured: "The reviewer system isn't configured on Sepolia yet.",
  walletNetwork: (detectedChainId: ReactNode, detectedChainId2: ReactNode) => <>Wallet network: {detectedChainId}{detectedChainId2}</>,
  wrongNetwork: ' · The wallet is on another network; switch to Sepolia',
  loading: 'Reading the review status…',
  syncing: 'Syncing the review with the escrow status; the button that sends to your wallet will be ready in a few seconds.',
  escrowUnread: `The latest escrow status couldn't be read, so you can't sign yet. What you typed is still here. Press "Read again from chain".`,
  reviewStatus: 'Review status',
  attempt: 'Review attempt',
  budgetFunded: 'Review fee budget funded',
  readAt: (blockNumber: ReactNode, currentMilestone: ReactNode, currentMilestone2: ReactNode, min: ReactNode) => <>Read at block {blockNumber} · Milestone {currentMilestone} (ID {currentMilestone2}) · Current attempt {min} / 2</>,
  unsupported: "This project doesn't use the reviewer system with collateral.",
  setupIncomplete: "The review system hasn't been fully set up yet.",
  noActiveReviewer: 'There is no active reviewer yet.',
  activeReviewer: 'There is already an active reviewer; no other wallet can be invited.',
  budgetSummary: 'Review fee budget · separate from payouts to the creator',
  timeoutActions: 'Overdue actions',
};

export default en;
