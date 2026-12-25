/** Codes sent by the PoW lab Worker; see features/lab/labErrorText.ts. */
export default {
  payload: 'Payload cần UTF-8 hợp lệ, tối đa 1024 bytes; không thay thế surrogate lỗi.',
  hash: 'Hash cần đúng 32 byte hex (0x và 64 ký tự hex).',
  difficulty: 'Difficulty bits phải là số nguyên từ 1 đến 20.',
  budget: 'Budget phải là số nguyên từ 1 đến 100000 attempts.',
  range: 'Start nonce + budget vượt miền uint64; giảm budget hoặc start nonce.',
  target: 'Target cần số nguyên từ 1 đến 2²⁵⁶ − 1; có thể dùng canonical hex quantity.',
  nonceOrHeight: 'Nonce/height cần số nguyên uint64; dùng chuỗi để giữ chính xác, không số âm hoặc float.',
  other: 'Dữ liệu không hợp lệ trong phạm vi model. Hãy kiểm tra lại các trường.',
};
