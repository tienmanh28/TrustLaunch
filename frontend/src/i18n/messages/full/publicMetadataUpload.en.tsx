import type {ReactNode} from 'react';
import type vi from './publicMetadataUpload.vi';

const en: typeof vi = {
  unavailable: "TrustLaunch can't store the project details yet. Use the manual option in the advanced options.",
  openAdvanced: 'Open advanced options',
  notAutomatic: "TrustLaunch can't store the project details automatically yet.",
  manual: 'You can do it manually under Advanced options.',
  saved: 'Project details stored and checked. You can go on to create the project.',
  formChanged: 'The form no longer matches the pinned metadata. Restore the content or upload a new version.',
  rechecked: 'Stored details checked again. They match your draft.',
  heading: 'Store project details',
  intro: "Use the storage code TrustLaunch gave you. The project details will be public; never enter your wallet's private key.",
  code: 'Storage code',
  processing: 'Processing…',
  save: 'Store and check the details',
  technicalInfo: 'Technical information',
  uploaded: (uri: ReactNode, hash: ReactNode) => <>Uploaded CID: {uri} · hash {hash}</>,
  recheck: 'Check the stored details again',
  technicalDetails: 'Technical details',
};

export default en;
