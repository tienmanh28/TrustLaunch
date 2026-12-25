import {formatUnits, type Address, type Hash} from 'viem';
import {readableError} from '../../blockchain/transactions';
import {getLocale, messages} from '../../i18n';

const t = () => messages('sepolia').vestingModel;

export interface VestingSnapshot {
  blockNumber: bigint; blockHash: Hash; timestamp: bigint; asset: Address; beneficiary: Address;
  allocation: bigint; start: bigint; cliff: bigint; end: bigint; funded: boolean; fundedAllocation: bigint;
  vested: bigint; released: bigint; releasable: bigint; beneficiaryBalance: bigint;
  decimals: number; name: string; symbol: string;
}
export function formatVestingAmount(amount: bigint, decimals: number): string {
  if (amount < 0n || !Number.isInteger(decimals) || decimals < 0 || decimals > 255) throw new Error(t().amountUnverified);
  return formatUnits(amount, decimals);
}
export function vestingState(s: VestingSnapshot): string {
  if (!s.funded) return s.timestamp >= s.start ? t().fundingWindowClosed : t().notFunded;
  if (s.released === s.allocation) return t().fullyClaimed;
  if (s.timestamp < s.cliff) return t().beforeCliff;
  if (s.releasable === 0n) return t().nothingToClaim;
  return s.timestamp >= s.end ? t().fullyVested : t().partlyVested;
}
export function progressPercent(s: VestingSnapshot): string {
  const bp = s.allocation > 0n ? s.vested * 10_000n / s.allocation : 0n;
  return `${bp / 100n}.${(bp % 100n).toString().padStart(2, '0')}`;
}
export function vestingTime(seconds: bigint): string {
  if (seconds > 8_640_000_000_000n) return `${seconds} Unix seconds`;
  const date = new Date(Number(seconds) * 1000);
  // English spells the month: 03/04 is April in one country and March in another.
  return (getLocale() === 'vi' ? date.toLocaleString('vi-VN', {timeZone: 'Asia/Ho_Chi_Minh'})
    : date.toLocaleString('en-GB', {timeZone: 'Asia/Ho_Chi_Minh', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit'})) + ' ICT';
}
const errors: Record<string, string> = {
  get NotFunded() {return t().errorNotFunded;},
  get NothingToRelease() {return t().errorNothingToRelease;},
  get UnexpectedTokenBalanceChange() {return t().errorUnexpectedBalance;},
  get ReentrantCall() {return t().errorReentrantCall;},
};
export function vestingError(cause: unknown): string {
  let value = cause;
  const seen = new Set<unknown>();
  while (value && typeof value === 'object' && !seen.has(value)) {
    seen.add(value);
    const e = value as {data?: {errorName?: string}; cause?: unknown};
    if (e.data?.errorName && errors[e.data.errorName]) return errors[e.data.errorName];
    value = e.cause;
  }
  return readableError(cause);
}
