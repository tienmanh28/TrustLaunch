import type {Value} from '../../text';
import type vi from './merkleLabUi.vi';

const en: typeof vi = {
  leavesCount: 'You need 1 to 1,024 leaves.',
  leafBytes: 'Each leaf can have at most 1,024 UTF-8 bytes.',
  leafUnicode: 'The leaf contains an invalid Unicode string.',
  leafIndex: 'The index must be in the list of leaves.',
  leavesOrIndex: 'Check the list of leaves and the index.',
  rootFormat: 'The expected root must be 0x followed by exactly 64 hex characters.',
  indexRange: (max: Value) => `The index must be a whole number from 0 to ${max}.`,
  siblingCount: "The number of siblings doesn't match the original proof.",
  siblingFormat: (level: Value) => `The sibling at level ${level} must be 0x followed by exactly 64 hex characters.`,
};

export default en;
