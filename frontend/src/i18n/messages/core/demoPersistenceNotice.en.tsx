import type {ReactNode} from 'react';
import type vi from './demoPersistenceNotice.vi';

const en: typeof vi = {
  projects: 'Projects',
  votes: 'Votes',
  refunds: 'Refunds',
  activities: 'Activity',
  wallet: 'Simulated wallet',
  readFailed: "The saved simulation data can't be read. The affected part is using sample data in memory.",
  invalidData: "Part of the simulation data can't be read safely yet. The original data is left untouched, and this part is using temporary sample data.",
  writeFailed: "Some simulation changes couldn't be saved. Changes to this part exist only in memory.",
  externalChange: 'The simulation data changed in another tab. This page has paused saving the affected part to protect the newer data.',
  label: 'Saving simulation data',
  unsaved: (join: ReactNode) => <>{join} Unsaved changes may be lost when you reload the page.</>,
  affected: (join: ReactNode) => <>Affected: {join}.</>,
  walletUnaffected: "This limit on saving simulation data doesn't change your wallet connection or any Sepolia actions.",
};

export default en;
