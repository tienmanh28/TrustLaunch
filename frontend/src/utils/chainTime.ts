const FORMAT = new Intl.DateTimeFormat('en-GB', {timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
/**
 * Block time as "26/12/2026 lúc 23:59", always in Vietnam time so every visitor reads the same moment.
 * A deadline rounds down; the earliest moment something is allowed rounds up.
 */
export function formatChainTime(timestamp: bigint, round: 'up' | 'down' = 'down'): string {
  const minutes = round === 'up' ? (timestamp + 59n) / 60n : timestamp / 60n;
  const date = new Date(Number(minutes) * 60_000);
  if (!Number.isFinite(date.getTime())) return `${timestamp} (Unix giây)`;
  const part = Object.fromEntries(FORMAT.formatToParts(date).map(({type, value}) => [type, value]));
  return `${part.day}/${part.month}/${part.year} lúc ${part.hour}:${part.minute}`;
}
