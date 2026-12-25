import type vi from './reviewerTrustNotice.vi';

const en: typeof vi = {
  label: 'How far you can trust the reviewer',
  intro: "The reviewer checks the evidence against the criteria. A different wallet address doesn't prove an independent identity or guarantee a correct review.",
  question: 'Who chooses the reviewer, and what does the stake mean?',
  selection: "If a project uses the review coordinator contract, the creator proposes a reviewer, and the task starts only when that reviewer accepts the invitation. If it doesn't, the creator sets the reviewer's address when creating the project, and the reviewer has nothing at stake.",
  collateral: "Each task locks 100 mUSDC (Mock USDC, a test token) of the reviewer's stake. When a missed deadline is processed, the reviewer loses 10 mUSDC. The stake punishes a reviewer for not deciding on time; it can't detect or punish every dishonest decision.",
  limits: "Permissions are separated by address; one person can still use several wallets or collude. An independent identity isn't guaranteed. The evidence hash helps check that the bytes match what was recorded; it doesn't guarantee that the content is correct or that the work is good.",
};

export default en;
