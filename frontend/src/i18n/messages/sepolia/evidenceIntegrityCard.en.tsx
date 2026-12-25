import type {ReactNode} from 'react';
import type vi from './evidenceIntegrityCard.vi';

const en: typeof vi = {
  heading: 'EVIDENCE / INTEGRITY',
  original: 'Original evidence',
  inEscrow: 'Evidence in the escrow',
  sourceFile: 'Original file',
  sourceChain: 'On-chain data',
  path: 'Evidence path (IPFS)',
  deadline: (deadline: ReactNode) => <>Review deadline: <strong>{deadline}</strong></>,
  publicCopy: 'Public copy: not checked here',
};

export default en;
