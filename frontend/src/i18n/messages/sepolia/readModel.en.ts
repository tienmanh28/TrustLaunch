import type {Value} from '../../text';
import type vi from './readModel.vi';

const en: typeof vi = {
  snapshotNotice: (throughBlock: Value) => `Saved copy up to block ${throughBlock}. Sepolia could not be read directly, so new projects may be missing.`,
  live: 'Read directly from Sepolia',
  badProjectPage: 'This page of projects is not valid.',
  badHistoryPage: 'This page of the history is not valid.',
};

export default en;
