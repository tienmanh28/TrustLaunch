import type {ReactNode} from 'react';
import type {Value} from '../../text';
import type vi from './historicalActivity.vi';

const en: typeof vi = {
  snapshotUnusable: "Warning: the static history snapshot can't be used (it didn't load, its hash is wrong or its data is corrupted) · Recent events may be missing.",
  title: 'Activity in the history snapshot',
  intro: "This list comes from a verified snapshot and isn't updated live. The current state and what you can do are always read from Sepolia.",
  loading: 'Loading history…',
  otherRegistry: (otherRegistry: ReactNode) => <>Not applicable: the verified static history snapshot belongs to another registry ({otherRegistry}), not this project's registry. The current state is still read directly from Sepolia.</>,
  retry: 'Retry history',
  coverage: (part: ReactNode) => <>{part} · recent events may be missing.</>,
  createdLater: 'The project was created after the history snapshot',
  snapshotTo: (indexedBlock: Value) => `History snapshot up to block ${indexedBlock}`,
  openTransaction: (eventName: Value) => `View the ${eventName} transaction on Etherscan (opens in a new tab)`,
  noEvents: 'No events in the snapshot.',
  previousPage: 'History: previous page',
  zeroEvents: '0 events',
  nextPage: 'History: next page',
};

export default en;
