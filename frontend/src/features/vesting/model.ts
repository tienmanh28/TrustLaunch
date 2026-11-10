import {formatUnits, type Address, type Hash} from 'viem';
import {readableError} from '../../blockchain/transactions';

export interface VestingSnapshot {
  blockNumber: bigint; blockHash: Hash; timestamp: bigint; asset: Address; beneficiary: Address;
  allocation: bigint; start: bigint; cliff: bigint; end: bigint; funded: boolean; fundedAllocation: bigint;
  vested: bigint; released: bigint; releasable: bigint; beneficiaryBalance: bigint;
  decimals: number; name: string; symbol: string;
}
export function formatVestingAmount(amount: bigint, decimals: number): string {
  if (amount < 0n || !Number.isInteger(decimals) || decimals < 0 || decimals > 255) throw new Error('Token amount/decimals chưa được xác minh.');
  return formatUnits(amount, decimals);
}
export function vestingState(s: VestingSnapshot): string {
  if (!s.funded) return s.timestamp >= s.start ? 'Chưa fund · đã hết cửa sổ funding' : 'Chưa fund';
  if (s.released === s.allocation) return 'Đã claim toàn bộ allocation';
  if (s.timestamp < s.cliff) return 'Chưa tới mốc cliff, chưa nhận được token';
  if (s.releasable === 0n) return 'Chưa có token có thể claim';
  return s.timestamp >= s.end ? 'Đã vested toàn bộ' : 'Đang vesting một phần';
}
export function progressPercent(s: VestingSnapshot): string {
  const bp = s.allocation > 0n ? s.vested * 10_000n / s.allocation : 0n;
  return `${bp / 100n}.${(bp % 100n).toString().padStart(2, '0')}`;
}
export function vestingTime(seconds: bigint): string {
  return seconds <= 8_640_000_000_000n ? new Date(Number(seconds) * 1000).toLocaleString('vi-VN', {timeZone: 'Asia/Ho_Chi_Minh'}) + ' ICT' : `${seconds} Unix seconds`;
}
const errors: Record<string, string> = {
  NotFunded: 'Vault chưa được fund bằng fund(); direct transfer không kích hoạt allocation.',
  NothingToRelease: 'Không còn token có thể claim tại block hiện tại; có thể người khác đã claim trước.',
  UnexpectedTokenBalanceChange: 'Token balance thay đổi không đúng kỳ vọng; giao dịch bị hoàn tác.',
  ReentrantCall: 'Contract đã chặn lời gọi lặp.',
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
