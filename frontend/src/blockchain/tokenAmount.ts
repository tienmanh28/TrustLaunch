/** MockUSDC input conversion: validate raw decimal text before any conversion. */
export const UINT256_MAX = (1n << 256n) - 1n;
export const UINT128_MAX = (1n << 128n) - 1n;
/** Exact Vietnamese display of a raw 6-decimal amount: 1000000000n → "1.000", 1500000n → "1,5". */
export function formatTokenAmount(amount: bigint): string {
  const sign = amount < 0n ? '-' : '', raw = amount < 0n ? -amount : amount;
  const whole = (raw / 1_000_000n).toString().replace(/\B(?=(\d{3})+$)/g, '.');
  const fraction = (raw % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '');
  return `${sign}${whole}${fraction && `,${fraction}`}`;
}
/** The screen shows one thousand as "1.000", so that text must never be read back as 1. */
const readsAsThousands = (value: string) => /^[1-9]\d{0,2}(?:\.\d{3})+$/.test(value);
export function parseTokenAmount(input: string, max = UINT256_MAX): bigint {
  const value = input.trim();
  if (!value) throw new Error('Nhập số mUSDC lớn hơn 0.');
  if (readsAsThousands(value)) throw new Error(`Không rõ ${value} là hàng nghìn hay số lẻ. Hàng nghìn: gõ liền ${value.replaceAll('.', '')}. Số lẻ: thêm số 0 ở cuối, ví dụ 1.2500.`);
  if (/^\d+\.\d{7,}$/.test(value)) throw new Error('Số tiền chỉ hỗ trợ tối đa 6 chữ số sau dấu thập phân. Hãy sửa số đã nhập.');
  // Retain exact nonnegative viem syntax, including .1 and 1.; no locale guessing.
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) || (value.split('.')[1]?.length ?? 0) > 6)
    throw new Error('Nhập số mUSDC hợp lệ, dùng dấu chấm thập phân; không dùng dấu phẩy, số âm hoặc ký hiệu khoa học.');
  if (value.length > 100) throw new Error('Số mUSDC vượt phạm vi hệ thống hỗ trợ.');
  const [whole, fraction = ''] = value.split('.');
  const amount = BigInt(whole || '0') * 1_000_000n + BigInt(fraction.padEnd(6, '0'));
  if (amount <= 0n) throw new Error('Nhập số mUSDC lớn hơn 0.');
  if (amount > max) throw new Error('Số mUSDC vượt phạm vi hệ thống hỗ trợ.');
  return amount;
}
export function tokenAmountError(input: string, max = UINT256_MAX): string | undefined {
  try {parseTokenAmount(input, max);} catch (error) {return (error as Error).message;}
}
