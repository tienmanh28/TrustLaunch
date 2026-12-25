import {getLocale, messages} from '../i18n';
const FORMAT = new Intl.DateTimeFormat('en-GB', {timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
// The month is a word in English: 03/04 is April in one country and March in another.
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/**
 * Block time as "26/12/2026 lúc 23:59", in English "26 Dec 2026, 23:59 (UTC+7)": always Vietnam time, so every visitor reads the same moment.
 * A deadline rounds down; the earliest moment something is allowed rounds up.
 */
export function formatChainTime(timestamp: bigint, round: 'up' | 'down' = 'down'): string {
  const minutes = round === 'up' ? (timestamp + 59n) / 60n : timestamp / 60n;
  const date = new Date(Number(minutes) * 60_000);
  if (!Number.isFinite(date.getTime())) return messages('core').time.unix(timestamp.toString());
  const part = Object.fromEntries(FORMAT.formatToParts(date).map(({type, value}) => [type, value]));
  const day = getLocale() === 'vi' ? `${part.day}/${part.month}/${part.year}` : `${Number(part.day)} ${MONTHS[Number(part.month) - 1]} ${part.year}`;
  return messages('core').time.at(day, `${part.hour}:${part.minute}`);
}
