import type vi from './journey.vi';

const en: typeof vi = {
  fundedTitle: 'Contributions reach the goal',
  backer: 'Backer',
  fundedBody: "1,000 Mock USDC is held in escrow and hasn't been sent to the Creator.",
  activatedTitle: 'Project activated',
  activator: 'Whoever activated the project',
  activatedBody: 'Once the goal is met, the escrow moves to Active and the first milestone starts.',
  submitted1Title: 'Evidence submitted for milestone 1',
  submitted1Body: 'The report is sent for the Reviewer to assess. The money stays in escrow.',
  approved1Title: 'Reviewer approves the evidence',
  approved1Body: "The milestone is approved. Approval hasn't moved any tokens or created an amount to withdraw yet.",
  finalized1Title: 'Milestone 1 finalized',
  finalizer: 'Whoever finalized the milestone',
  finalized1Body: '300 Mock USDC is credited for the Creator to withdraw, and milestone 2 starts.',
  submitted2Title: 'Evidence submitted for milestone 2',
  submitted2Body: 'The second acceptance report is submitted. The 700 is still waiting for review.',
  approved2Title: 'Milestone 2 approved',
  approved2Body: 'The second piece of evidence is approved. It must be finalized before the 700 is credited for withdrawal.',
  completed2Title: 'Milestone 2 completed',
  completed2Actors: 'Creator, Reviewer and whoever finalized',
  completed2Body: 'The second piece of evidence is submitted, approved, then finalized: another 700 Mock USDC can be withdrawn. The project is finished (Completed). The money stays in escrow until the Creator withdraws it.',
  withdrawnTitle: 'Creator withdraws the money paid out',
  withdrawnBody: 'The Creator withdraws the money paid out to their wallet: 1,000 Mock USDC in total. The escrow is at 0, and this project has no refunds.',
};

export default en;
