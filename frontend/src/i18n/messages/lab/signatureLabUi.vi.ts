/** Codes sent by the signature lab Worker; see features/lab/labErrorText.ts. */
export default {
  signatureFormat: 'Chữ ký cần 65 byte hex (0x + 130 ký tự); v phải là 0, 1, 27 hoặc 28.',
  signerAddress: 'Expected signer phải là địa chỉ 20 byte; kiểm tra checksum nếu dùng chữ hoa/thường.',
  chainId: 'Chain ID phải là số nguyên thập phân trong khoảng uint256.',
  contractAddress: 'Verifying contract phải là địa chỉ 20 byte với checksum hợp lệ.',
  domainText: 'Tên/version cần UTF-8 hợp lệ, tối đa 1.024 byte.',
  policyValue: 'Giá trị policy phải là số nguyên thập phân từ 0 đến 2²⁵⁶ − 1.',
  messageSchema: 'Message không khớp schema hoặc vượt giới hạn model. Dùng chuỗi thập phân cho uint256 lớn; giữ đúng kiểu, số trường và UTF-8.',
  jsonTooLong: 'Message JSON vượt giới hạn 16.384 ký tự.',
  jsonInvalid: 'Message phải là JSON hợp lệ.',
};
