import type vi from './reviewerHistoryGateway.vi';

const en: typeof vi = {
  noneVerified: 'There is no verified history for this deployment.',
  notLoaded: 'The reviewer history file could not be loaded.',
  empty: 'The reviewer history file has no data.',
  tooLarge: 'The reviewer history file is over the size limit.',
  hashMismatch: 'The fingerprint (hash) of the reviewer history file does not match.',
  chainMismatch: 'The history does not match the canonical chain or the review policy.',
};

export default en;
