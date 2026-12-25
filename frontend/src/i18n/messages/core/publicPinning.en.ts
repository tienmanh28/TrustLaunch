import type {Value} from '../../text';
import type vi from './publicPinning.vi';

const en: typeof vi = {
  needToken: 'Enter the upload access code, not a Pinata JWT.',
  tooLarge: 'The metadata is larger than 64 KiB.',
  uploadFailed: (status: Value) => `The upload failed with HTTP ${status}. If the result is unclear, check Pinata before you upload again.`,
  responseMismatch: 'The upload response does not match the metadata.',
  notReadBack: 'The public metadata could not be read back yet. The CID is kept. Try reading it back again, and do not upload again.',
};

export default en;
