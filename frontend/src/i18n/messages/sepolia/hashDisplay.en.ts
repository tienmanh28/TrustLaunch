import type {Value} from '../../text';
import type vi from './hashDisplay.vi';

const en: typeof vi = {
  copyValue: (value: Value) => `Copy ${value}`,
  copied: 'Copied',
  copyFailed: "Couldn't copy; open the full value.",
  copy: 'Copy',
  fullValue: 'Full value',
};

export default en;
