export default {
  ambiguous: (value: string, digits: string) => `Không rõ ${value} là hàng nghìn hay số lẻ. Nếu là hàng nghìn, bạn gõ liền ${digits}.`,
  format: 'Bạn chỉ gõ số nhé, ví dụ 100 hoặc 12,5.',
};
