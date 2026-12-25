export default {
  positive: 'Nhập số mUSDC lớn hơn 0.',
  ambiguous: (value: string, digits: string) => `Không rõ ${value} là hàng nghìn hay số lẻ. Hàng nghìn: gõ liền ${digits}. Số lẻ: thêm số 0 ở cuối, ví dụ 1.2500.`,
  precision: 'Số tiền chỉ hỗ trợ tối đa 6 chữ số sau dấu thập phân. Hãy sửa số đã nhập.',
  format: 'Nhập số mUSDC hợp lệ, dùng dấu chấm thập phân; không dùng dấu phẩy, số âm hoặc ký hiệu khoa học.',
  range: 'Số mUSDC vượt phạm vi hệ thống hỗ trợ.',
};
