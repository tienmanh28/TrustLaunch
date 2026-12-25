import type {ReactNode} from 'react';
import {plural} from '../../text';
import type vi from './publicFileStep.vi';

const en: typeof vi = {
  noLink: "Please paste the file's link into the box above.",
  missing: "There's no file at this link yet. If you've just uploaded it, wait about a minute and check again.",
  mismatch: 'The file at this link is different from yours. Download the file again in step 1, then upload exactly that file.',
  checking: 'Checking the file…',
  publishAndCheck: 'Upload and check the file',
  check: 'Check the file',
  title: 'Put the file where anyone can see it',
  why: "The blockchain only keeps the file's fingerprint. Others can only read the file if it's in a public place. This page downloads the file, compares it with yours character by character, and only then lets you sign.",
  verified: 'The file is there and matches yours completely. You can sign now.',
  simulated: 'This page made the file from what you just wrote. In the real version, you download it and upload it to a free public file site, with step-by-step instructions. Here you only need to press the button below.',
  download: "Download the file. This page made it from what you just wrote, so don't change anything in it.",
  downloadNamed: (name: ReactNode) => <>Download {name}</>,
  pinata: 'Open Pinata, a site that hosts public files. The first time, create a free account. Then choose Add, File Upload, keep it on Public and pick the file you just downloaded.',
  openPinata: (externalLink: ReactNode) => <>Open Pinata{externalLink}<span className="sr-only"> (opens in a new tab)</span></>,
  comeBack: <>Come back here and press <strong>Check the file</strong> at the bottom of the card.</>,
  filledLink: (uri: ReactNode) => <>Link filled in by this page: <code>{uri}</code></>,
  fileLink: 'File link (ipfs://… or https://…)',
  uploadedElsewhere: 'I uploaded the file somewhere else',
  otherPlaces: "Don't like Pinata? Any place works if it gives you an https:// link that opens exactly this file.",
  size: (count: string) => `${count} ${plural(count, 'byte', 'bytes')}`,
  fingerprint: 'File fingerprint',
};

export default en;
