import type {Value} from '../../text';

export default {
  bindingMismatch: 'Issuer / Registry / Coordinator binding không khớp.',
  badFormat: 'Metadata không đúng định dạng inline v1.',
  badJson: 'Metadata JSON không hợp lệ.',
  missingField: 'Metadata thiếu trường v1.',
  snapshotMismatch: (key: Value) => `Metadata không khớp snapshot: ${key}.`,
};
