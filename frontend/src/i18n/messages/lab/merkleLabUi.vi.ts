import type {Value} from '../../text';

/** Codes sent by the Merkle lab Worker; see features/lab/labErrorText.ts. */
export default {
  leavesCount: 'Cần từ 1 đến 1.024 leaves.',
  leafBytes: 'Mỗi leaf được có tối đa 1.024 byte UTF-8.',
  leafUnicode: 'Leaf chứa chuỗi Unicode không hợp lệ.',
  leafIndex: 'Index phải nằm trong danh sách leaves.',
  leavesOrIndex: 'Kiểm tra lại danh sách leaves và index.',
  rootFormat: 'Expected root phải là 0x và đúng 64 ký tự hex.',
  indexRange: (max: Value) => `Index phải là số nguyên từ 0 đến ${max}.`,
  siblingCount: 'Số sibling không khớp proof gốc.',
  siblingFormat: (level: Value) => `Sibling tầng ${level} phải là 0x và đúng 64 ký tự hex.`,
};
