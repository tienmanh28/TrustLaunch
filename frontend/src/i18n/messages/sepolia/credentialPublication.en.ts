import type {Value} from '../../text';
import type vi from './credentialPublication.vi';

const en: typeof vi = {
  bindingMismatch: "The Issuer / Registry / Coordinator binding doesn't match.",
  badFormat: "The metadata isn't in the v1 inline format.",
  badJson: 'The metadata JSON is invalid.',
  missingField: 'The metadata is missing a v1 field.',
  snapshotMismatch: (key: Value) => `The metadata doesn't match the snapshot: ${key}.`,
};

export default en;
