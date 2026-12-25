import {parseTokenAmount, tokenAmountProblem, UINT128_MAX} from '../../blockchain/tokenAmount';
import {getLocale, messages} from '../../i18n';

/**
 * One rule for both languages: text is accepted only if a Vietnamese and an English reader see the same amount.
 * "1.000,5" and "1,000.5" are both one thousand and a half; "12,5" and "12.5" are both twelve and a half.
 * "1.000" and "1,000" are a thousand to one reader and one to the other, so they are refused with an explanation.
 * Because the language plays no part here, switching it never changes what a typed amount is worth.
 */
function plain(input: string): string {
  const value = input.trim();
  if (/^[1-9]\d{0,2}(?:\.\d{3})+,\d+$/.test(value)) return value.replaceAll('.', '').replace(',', '.');
  if (/^[1-9]\d{0,2}(?:,\d{3})+\.\d+$/.test(value)) return value.replaceAll(',', '');
  if (/^[1-9]\d{0,2}(?:,\d{3})+$/.test(value)) return value.replaceAll(',', '.');
  return /^\d+,\d*$/.test(value) ? value.replace(',', '.') : value;
}
export const parseAmount = (input: string) => parseTokenAmount(plain(input), UINT128_MAX);
export function amountError(input: string): string | undefined {
  const problem = tokenAmountProblem(plain(input), UINT128_MAX);
  if (!problem) return undefined;
  const value = input.trim(), t = messages('core').amount;
  return problem.code === 'ambiguous' ? t.ambiguous(value, value.replace(/[.,]/g, ''))
    : problem.code === 'format' ? t.format : problem.message;
}
/** Text in the current language's style that `parseAmount` reads back to exactly this amount, in either language. */
export function amountText(value: bigint): string {
  const fraction = (value % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '');
  return `${value / 1_000_000n}${fraction && `${getLocale() === 'vi' ? ',' : '.'}${fraction.length === 3 ? `${fraction}0` : fraction}`}`;
}
