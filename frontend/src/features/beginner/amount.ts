import {parseTokenAmount, tokenAmountError, UINT128_MAX} from '../../blockchain/tokenAmount';

/**
 * The beginner screens write numbers the Vietnamese way (1.000,5), so people type them that way too.
 * Only text with one possible meaning is accepted: "1.000" and "1,000" are refused with an explanation.
 */
function plain(input: string): string {
  const value = input.trim();
  if (/^[1-9]\d{0,2}(?:\.\d{3})+,\d+$/.test(value)) return value.replaceAll('.', '').replace(',', '.');
  if (/^[1-9]\d{0,2}(?:,\d{3})+$/.test(value)) return value.replaceAll(',', '.');
  return /^\d+,\d*$/.test(value) ? value.replace(',', '.') : value;
}
export const parseAmount = (input: string) => parseTokenAmount(plain(input), UINT128_MAX);
export function amountError(input: string): string | undefined {
  const problem = tokenAmountError(plain(input), UINT128_MAX);
  if (!problem) return undefined;
  const digits = input.trim().replace(/[.,]/g, '');
  return problem.startsWith('Không rõ') ? `Không rõ ${input.trim()} là hàng nghìn hay số lẻ. Nếu là hàng nghìn, bạn gõ liền ${digits}.`
    : problem.startsWith('Nhập số mUSDC hợp lệ') ? 'Bạn chỉ gõ số nhé, ví dụ 100 hoặc 12,5.' : problem;
}
/** Text that `parseAmount` reads back to exactly this amount. */
export function amountText(value: bigint): string {
  const fraction = (value % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '');
  return `${value / 1_000_000n}${fraction && `,${fraction.length === 3 ? `${fraction}0` : fraction}`}`;
}
