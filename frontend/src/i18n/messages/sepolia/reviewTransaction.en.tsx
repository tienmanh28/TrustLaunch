import type {ReactNode} from 'react';
import type {Value} from '../../text';
import type vi from './reviewTransaction.vi';

const en: typeof vi = {
  hashLabel: (hash: Value) => `Transaction hash ${hash}`,
  hashCopied: 'Hash copied',
  hashCopyFailed: "Couldn't copy the hash.",
  copyHash: 'Copy transaction hash',
  preparing: 'Checking the state on the blockchain',
  awaitingSignature: 'Confirm in your wallet',
  pending: 'Sent, waiting for confirmation',
  confirmed: 'Confirmed',
  submissionUnknown: "It isn't clear whether the transaction was sent; check the activity in your wallet and don't send it again.",
  simulationFailed: "The transaction's test run failed; no transaction was sent.",
  preparationFailed: 'The check before sending failed; no transaction was sent.',
  confirmationUnknown: "The confirmation status couldn't be determined yet",
  notExecuted: "The wallet's transaction succeeded but the action wasn't carried out; refresh the project before you try again.",
  reverted: 'The transaction was reverted and has no effect',
  userRejected: 'You rejected the request in your wallet',
  wrongNetwork: 'The wallet is on another network; switch to Sepolia',
  completed: '✓ Done. The related state is being read again; check the updated task or amount before the next step.',
  actionSummary: (part: ReactNode, part2: ReactNode, sender: ReactNode, chainId: ReactNode) => <>{part}{part2} · Sent from: {sender} · Chain {chainId}</>,
  keepHash: "The hash and transaction context are only kept while this page is open. Copy the hash before you reload or leave the page; check the transaction's result before sending again.",
  recheck: 'Check the transaction again',
  project: (projectId: ReactNode, part: ReactNode) => <>Project: {projectId} · {part}</>,
  proposeDetails: (milestoneId: Value, reviewer: Value) => `Milestone ID ${milestoneId} · Reviewer wallet ${reviewer}`,
  invitation: (proposalId: Value) => `Invitation ${proposalId}`,
  decisionDetails: (milestoneId: Value, attempt: Value, part: Value, reviewId: Value, part2: Value) => `Milestone ID ${milestoneId} · Attempt ${attempt} · ${part} · Review ${reviewId} · Reason hash ${part2}`,
  overdue: 'Overdue',
  approve: 'Approve',
  reject: 'Reject',
  notApplicable: 'Not applicable',
  checkHash: 'Check the hash before sending again.',
  earlier: 'Earlier transactions in this session',
  historyItem: (part: ReactNode, part2: ReactNode, sender: ReactNode, part3: ReactNode) => <>{part}{part2} · Sent from: {sender}{part3}</>,
  historyProject: (projectId: Value) => ` · Project ${projectId}`,
  technical: 'Transaction technical details',
};

export default en;
