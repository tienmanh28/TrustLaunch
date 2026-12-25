import type vi from './activationGuard.vi';

const en: typeof vi = {
  notRegistered: 'The project is not registered with the reviewer system.',
  budgetNotReady: 'The review fee budget is not ready for activation.',
  badTerms: 'The reviewer setup or the review and resubmission periods are not valid.',
  creatorOnly: 'Only the creator can activate the project on this website.',
  notFunded: 'The project is not in the Funding state or is not fully funded yet.',
  overdue: 'The activation deadline has passed. The project can no longer be activated. Open refunds instead.',
  configMismatch: 'The reviewer configuration does not match the escrow.',
  escrowMismatch: 'The registered escrow does not match.',
  reviewerUnverified: 'The reviewer could not be verified. Read the blockchain again before activating.',
  coordinatorNeeded: 'The Coordinator must be configured and verified before activation.',
};

export default en;
