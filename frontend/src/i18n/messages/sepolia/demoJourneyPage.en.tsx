import type vi from './demoJourneyPage.vi';

const en: typeof vi = {
  eyebrow: 'SEPOLIA EXAMPLE · TEST TOKENS',
  title: 'The journey of a funded project',
  intro: 'See how the money is held, checked and paid out milestone by milestone.',
  historyNote: "Project B's history was checked against receipts and on-chain state up to 3 Oct 2026. It isn't an investment or a current balance.",
  exampleLabel: 'Example project',
  projectTitle: 'Project B · escrow life cycle test',
  projectText: 'A project that tests the funding process with two acceptance reports, from contributions to the creator withdrawing tokens.',
  goal: 'Goal',
  milestones: 'Milestones',
  result: 'Recorded result',
  resultText: 'Completed · 1,000 withdrawn',
  tokenNote: 'Mock USDC has 6 decimals, is for testing and has no real money value.',
  flowTitle: 'From contributions to payment',
  evidenceTitle: 'Sepolia evidence',
  event: 'Event',
  transaction: 'Transaction',
  viewTransaction: 'View the transaction on Etherscan ↗',
  hypothetical: 'HYPOTHETICAL · DID NOT HAPPEN IN PROJECT B',
  failTitle: 'What if the next milestone fails?',
  failText: "After the first rejection, the creator gets one chance to fix the evidence in time. Two rejections, or a timeout under the contract's conditions, can open refunds.",
  refundExample: 'For example, if 300 out of 1,000 Mock USDC has been finalized, the refund pool is 700. Backers call claimRefund themselves to get a share in proportion to what they put in; amounts may be rounded.',
  refundLimit: <><strong>Amounts already credited for the creator to withdraw aren't part of the refund pool. Tokens the creator has withdrawn aren't automatically recovered.</strong> TrustLaunch doesn't guarantee that all the money comes back.</>,
  viewProject: 'View the Sepolia project · read-only',
  activityLog: 'Simulated activity log',
  sourcesTitle: 'Contracts and sources',
  sourcesNote: "This data is stored in Project B's records; opening the page doesn't query for new confirmation.",
  viewContract: 'View the Sepolia contract ↗',
};

export default en;
