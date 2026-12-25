import type {ReactNode} from 'react';
import type vi from './historicalProject.vi';

const en: typeof vi = {
  createdLater: 'The project was created after the history snapshot · recent events may be missing',
  snapshotTo: (throughBlock: ReactNode) => <>History snapshot up to block {throughBlock}</>,
  intro: (generatedAt: ReactNode) => <>Read back from Sepolia up to a finalized block · created at {generatedAt}. Historical figures are for viewing only; every action reads Sepolia again.</>,
  stateSummary: 'Project and milestone status in the snapshot · not the current status',
  state: (PROJECT_LABELS: ReactNode) => <>Status: {PROJECT_LABELS}</>,
  unknown: 'Unknown',
  contributed: (totalContributed: ReactNode) => <>Contributed: {totalContributed} mUSDC</>,
  withdrawable: (creatorWithdrawable: ReactNode) => <>Creator can withdraw: {creatorWithdrawable} mUSDC</>,
  withdrawn: (totalCreatorWithdrawn: ReactNode) => <>Creator has withdrawn: {totalCreatorWithdrawn} mUSDC</>,
  refundPool: (remainingRefundPool: ReactNode) => <>Refund pool left: {remainingRefundPool} mUSDC</>,
  milestone: (i: ReactNode, MILESTONE_LABELS: ReactNode, allocation: ReactNode, evidenceURI: ReactNode) => <>Milestone {i}: {MILESTONE_LABELS} · allocation {allocation} mUSDC · evidence {evidenceURI}</>,
  blockHash: (throughBlockHash: ReactNode) => <>Block hash: {throughBlockHash}</>,
};

export default en;
