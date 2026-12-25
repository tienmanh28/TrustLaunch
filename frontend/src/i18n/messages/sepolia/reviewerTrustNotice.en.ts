import type vi from './reviewerTrustNotice.vi';

const en: typeof vi = {
  label: 'How far you can trust the Reviewer',
  intro: "The Reviewer checks the evidence against the criteria. A different wallet address doesn't prove an independent identity or guarantee a correct review.",
  question: 'Who chooses the Reviewer, and what does the collateral mean?',
  selection: "Projects that use the Coordinator: the Creator proposes a Reviewer, and the task starts only when the Reviewer accepts the invitation. Projects that don't use the Coordinator: the Creator sets the Reviewer's address when creating the project, and the Reviewer has no collateral (stake).",
  collateral: "Each task locks 100 mUSDC (Mock USDC, a test token) of the Reviewer's. When a missed deadline is processed, the Reviewer is penalized 10 mUSDC. This collateral penalizes not deciding on time; it doesn't detect or penalize every dishonest decision by itself.",
  limits: "Permissions are separated by address; one person can still use several wallets or collude. An independent identity isn't guaranteed. The evidence hash helps check that the bytes match what was recorded; it doesn't guarantee that the content is correct or that the work is good.",
};

export default en;
