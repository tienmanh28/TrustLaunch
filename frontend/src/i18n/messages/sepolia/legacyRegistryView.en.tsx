import type {ReactNode} from 'react';
import type {Value} from '../../text';
import type vi from './legacyRegistryView.vi';

const en: typeof vi = {
  reading: 'Reading the old registry…',
  sepoliaOnly: 'The old registry exists only on Sepolia.',
  snapshotNotice: (throughBlock: Value) => `Snapshot at block ${throughBlock} · checking for newer data`,
  liveNotice: (snapshotBlock: Value) => `Old registry · read directly at block ${snapshotBlock} · read-only`,
  liveFailed: (readableError: Value) => `Couldn't read directly: ${readableError}. Showing the old snapshot.`,
  backToJourney: 'Project B journey',
  backToList: 'Project list',
  projectTitle: 'Historical project · read-only',
  listTitle: 'Historical projects · read-only',
  eyebrow: 'Old registry · first generation',
  intro: (term: ReactNode) => <>A/B/C are first-generation projects. The old D is a test project that has been replaced. Current projects are in another {term}.</>,
  openCurrent: 'Open the current registry →',
  loading: 'Reading the old projects…',
  notFound: "This project isn't in the old registry. If direct reads aren't working right now, try again later.",
  reportLabel: 'Saved Project B report',
  reportHeading: 'Acceptance report for milestone 1',
  reportNote: 'Evidence from a verified first-generation transaction. This is a historical document, not a new review.',
  reportTitle: 'Project B report · milestone 1',
  reportProject: 'Project B · first generation',
  state: (PROJECT_LABELS: ReactNode, count: ReactNode, totalContributed: ReactNode) => <>Project status: {PROJECT_LABELS} · Milestones: {count} · Contributed: {totalContributed} mUSDC</>,
};

export default en;
