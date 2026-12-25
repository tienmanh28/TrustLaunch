import type {Value} from '../../text';
import type vi from './canonicalFinancialHistory.vi';

const en: typeof vi = {
  overCallLimit: "The history is longer than this page may read, so the full range can't be verified yet.",
  outOfRange: 'An event is outside the canonical range.',
  blockUnverified: 'A block in the history could not be verified.',
  otherFork: 'An event in the history belongs to another fork.',
  tooManyEvents: 'The history has more events than the limit.',
  chainMismatch: 'The history does not match the canonical chain.',
  badFinalized: 'The finalized block is not valid.',
  cutoffChanged: 'The last block of the history has changed. Read it again.',
  notEnrolledYet: (throughBlock: Value) => `The history is read only up to block ${throughBlock}. At that point the project was not registered with the reviewer system, so there is nothing to show here yet. See the current state above.`,
  noLink: 'There is no verified link between this escrow and the project.',
};

export default en;
