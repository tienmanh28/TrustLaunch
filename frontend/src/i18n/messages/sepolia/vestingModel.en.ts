import type vi from './vestingModel.vi';

const en: typeof vi = {
  amountUnverified: "The token amount/decimals haven't been verified.",
  fundingWindowClosed: 'Not funded · the funding window has closed',
  notFunded: 'Not funded',
  fullyClaimed: 'The full allocation has been claimed',
  beforeCliff: "The cliff hasn't been reached, so no tokens can be claimed yet",
  nothingToClaim: 'No tokens to claim yet',
  fullyVested: 'Fully vested',
  partlyVested: 'Partly vested',
  errorNotFunded: "The vault hasn't been funded through fund(); a direct transfer doesn't activate the allocation.",
  errorNothingToRelease: 'No tokens are left to claim at the current block; someone else may have claimed first.',
  errorUnexpectedBalance: 'The token balance changed in an unexpected way; the transaction was reverted.',
  errorReentrantCall: 'The contract blocked a repeated call.',
};

export default en;
