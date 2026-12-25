import {messages} from '../i18n';
/** Contract period in seconds → "48 giờ" / "48 hours", "7 ngày" / "7 days". Hours are kept below three days. */
export function formatPeriod(seconds: bigint): string {
  const t = messages('core').time;
  if (seconds >= 259_200n && seconds % 86_400n === 0n) return t.days(seconds / 86_400n);
  const parts = [[seconds / 3600n, t.hours], [seconds % 3600n / 60n, t.minutes], [seconds % 60n, t.seconds]] as const;
  return parts.filter(([value]) => value > 0n).map(([value, text]) => text(value)).join(' ') || t.hours(0n);
}
/** Remaining wait, rounded up to a whole minute so it never reads as shorter than it is. */
export const formatWait = (seconds: bigint): string => formatPeriod((seconds + 59n) / 60n * 60n);
