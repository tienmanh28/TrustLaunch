import {getLocale, messages} from '../i18n';
/** MockUSDC input conversion: validate raw decimal text before any conversion. */
export const UINT256_MAX = (1n << 256n) - 1n;
export const UINT128_MAX = (1n << 128n) - 1n;
/** Exact display of a raw 6-decimal amount: 1000000000n → "1.000" in Vietnamese, "1,000" in English. For the screen only: never parsed or signed. */
export function formatTokenAmount(amount: bigint): string {
  const [group, point] = getLocale() === 'vi' ? ['.', ','] : [',', '.'];
  const sign = amount < 0n ? '-' : '', raw = amount < 0n ? -amount : amount;
  const whole = (raw / 1_000_000n).toString().replace(/\B(?=(\d{3})+$)/g, group);
  const fraction = (raw % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '');
  return `${sign}${whole}${fraction && `${point}${fraction}`}`;
}
export type AmountProblem = 'positive' | 'ambiguous' | 'precision' | 'format' | 'range';
export class TokenAmountError extends Error {
  constructor(readonly code: AmountProblem, message: string) {super(message);}
}
const problem = (code: Exclude<AmountProblem, 'ambiguous'>) => new TokenAmountError(code, messages('core').tokenAmount[code]);
/** In Vietnamese the screen shows one thousand as "1.000", so that text must never be read back as 1, in either language. */
const readsAsThousands = (value: string) => /^[1-9]\d{0,2}(?:\.\d{3})+$/.test(value);
export function parseTokenAmount(input: string, max = UINT256_MAX): bigint {
  const value = input.trim();
  if (!value) throw problem('positive');
  if (readsAsThousands(value)) throw new TokenAmountError('ambiguous', messages('core').tokenAmount.ambiguous(value, value.replaceAll('.', '')));
  if (/^\d+\.\d{7,}$/.test(value)) throw problem('precision');
  // Retain exact nonnegative viem syntax, including .1 and 1.; no locale guessing.
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(value) || (value.split('.')[1]?.length ?? 0) > 6)
    throw problem('format');
  if (value.length > 100) throw problem('range');
  const [whole, fraction = ''] = value.split('.');
  const amount = BigInt(whole || '0') * 1_000_000n + BigInt(fraction.padEnd(6, '0'));
  if (amount <= 0n) throw problem('positive');
  if (amount > max) throw problem('range');
  return amount;
}
export function tokenAmountProblem(input: string, max = UINT256_MAX): TokenAmountError | undefined {
  try {parseTokenAmount(input, max);} catch (error) {return error as TokenAmountError;}
}
export const tokenAmountError = (input: string, max = UINT256_MAX): string | undefined => tokenAmountProblem(input, max)?.message;
