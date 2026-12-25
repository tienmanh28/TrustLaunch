import type {ReactNode} from 'react';
import type {Value} from '../../text';
import type vi from './sepoliaProjectsPage.vi';

const en: typeof vi = {
  registryMissing: "The registry isn't configured.",
  snapshotNotice: (throughBlock: Value) => `Snapshot up to block ${throughBlock} · reading newer data from Sepolia…`,
  partialNotice: (notice: Value) => `${notice} · Some registry details couldn't be read. Open a project or press Refresh list.`,
  title: 'Explore projects',
  createProject: (chainLabel: ReactNode) => <>Create a project on {chainLabel} →</>,
  myProjects: 'My projects →',
  intro: 'Explore projects recorded on-chain. Check the goal, progress and evidence before you contribute. ',
  refresh: 'Refresh list',
  loading: 'Loading the project list…',
  savedLoading: 'This is saved data. Reading the latest from Sepolia…',
  savedOffline: (snapshotBlock: Value) => `This is saved data up to block ${snapshotBlock}, because Sepolia can't be read right now. Press Refresh list to try again.`,
  summary: (total: ReactNode, part: ReactNode, snapshotBlock: ReactNode) => <>{total} projects · {part} · block {snapshotBlock}</>,
  liveSource: 'Read directly from Sepolia',
  savedSource: 'Earlier snapshot',
  pagination: 'Project pages',
  previousPage: 'Previous page',
  nextPage: 'Next page',
  pageOf: (start: ReactNode, total: ReactNode) => <>Page {start} / {total}</>,
  sourceDetails: 'On-chain source details',
  oldRegistry: 'Old registry · read-only',
};

export default en;
