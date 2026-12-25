/** Codes sent by the EVM transaction lab Worker; see features/lab/labErrorText.ts. */
export default {
  jsonTooLong: 'JSON vượt giới hạn 65.536 ký tự.',
  jsonInvalid: 'Cần JSON hợp lệ. Với số lớn, hãy dùng chuỗi thập phân hoặc hex quantity.',
  chainId: 'Chain ID phải là số nguyên dương trong uint256; không dùng number vượt precision an toàn.',
  nonce: 'Nonce cần số nguyên từ 0 đến 2⁶⁴ − 2, dùng chuỗi cho số lớn.',
  address: 'Địa chỉ cần 20 byte và checksum đúng nếu dùng chữ hoa/thường.',
  argument: 'Argument không hợp lệ: amount phải nằm trong uint256, không dùng số âm, float hoặc unsafe number.',
  calldata: 'Calldata phải là hex đủ bytes, có selector thuộc ABI ERC20 đã chọn và arguments canonical; không có bytes thừa.',
  identifiers: 'Các identifiers của transaction, receipt hoặc logs không khớp; không thể ghép các bản ghi này.',
  gasUsed: 'Gas used cần số nguyên không âm và không được vượt gas limit khi ghép/tính phí.',
  priorityFee: 'Priority fee cap cần số nguyên không âm và không được vượt max fee per gas.',
  gasOrFee: 'Thông số gas/fee cần số nguyên hợp lệ trong phạm vi model; budget không vượt uint256.',
  schema: 'Dữ liệu không khớp schema/range của model. Kiểm tra trường được chỉ ra; không có kết luận thành công.',
};
