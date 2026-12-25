import type {ReactNode} from 'react';
import type {Value, Wrap} from '../../text';
import type vi from './sepoliaProjectPage.vi';

const en: typeof vi = {
  badProjectId: "This project ID isn't valid.",
  registryMissing: "The registry isn't configured.",
  projectNotFound: "This project isn't in the current registry.",
  projectNumber: (slice: Value) => `Project #${slice}`,
  networkMissing: 'Network not configured',
  eyebrow: (part: ReactNode) => <>ON-CHAIN PROJECT / {part}</>,
  eyebrowNoNetwork: 'NETWORK NOT CONFIGURED',
  loading: 'Loading project data…',
  updating: 'Refreshing project data…',
  verifiedExpert: 'Read directly from Sepolia · verified in the registry',
  verifiedBeginner: '✓ Verified on-chain',
  readError: (part: ReactNode, part2: ReactNode) => <>{part} · {part2} Actions are locked.</>,
  unknownProject: "Project doesn't exist",
  sepoliaUnavailable: "Sepolia can't be read right now",
  notOnV2: (link: Wrap) => <>This project isn't on v2. If you came from an old link, {link('look for it on v1')}.</>,
  refresh: 'Refresh project',
  projectIdShort: (slice: ReactNode, slice2: ReactNode) => <>Project ID · {slice}…{slice2}</>,
  technicalDetails: 'Technical details · data sources',
  projectId: 'Project ID (projectId)',
  metadataUri: 'Metadata address (URI)',
  metadataHash: 'Metadata hash',
  readAtBlock: 'Read at block',
  testData: 'Test data',
  originalName: 'Name in the original metadata',
  originalDescription: 'Description in the original metadata',
  about: 'About the project',
  originalMetadataMatches: 'The original metadata and milestone criteria match the on-chain hash.',
  metadataMatches: 'The metadata and milestone criteria match the on-chain hash.',
  criteria: 'Acceptance criteria for each milestone',
  metadataUnverified: (metadataError: ReactNode) => <>The metadata couldn't be verified: {metadataError}. The on-chain terms above are still read from the registry.</>,
  loadingLayout: 'Loading the project layout',
  historyLabel: 'Project history',
  historyTitle: 'Project history · read-only',
  pastActivity: 'Past activity · historical data',
};

export default en;
