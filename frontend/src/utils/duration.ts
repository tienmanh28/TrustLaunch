/** Contract period in seconds → "48 giờ", "7 ngày", "1 giờ 30 phút". Hours are kept below three days. */
export function formatPeriod(seconds: bigint): string {
  if (seconds >= 259_200n && seconds % 86_400n === 0n) return `${seconds / 86_400n} ngày`;
  const parts = [[seconds / 3600n, 'giờ'], [seconds % 3600n / 60n, 'phút'], [seconds % 60n, 'giây']] as const;
  return parts.filter(([value]) => value > 0n).map(([value, unit]) => `${value} ${unit}`).join(' ') || '0 giờ';
}
/** Remaining wait, rounded up to a whole minute so it never reads as shorter than it is. */
export const formatWait = (seconds: bigint): string => formatPeriod((seconds + 59n) / 60n * 60n);
