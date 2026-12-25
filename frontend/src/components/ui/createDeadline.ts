import {messages} from '../../i18n';

const t = () => messages('sepolia').createDeadline;
/** UI adapters only. Canonical deadlines remain the existing Unix-second strings. */
const pad = (value: number) => String(value).padStart(2, '0');
export function deadlineParts(value: string): {date: string; time: string} {
  const date = new Date(Number(value) * 1000);
  if (!value || !Number.isFinite(date.getTime())) return {date: '', time: '23:59'};
  return {date: `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`, time: `${pad(date.getHours())}:${pad(date.getMinutes())}`};
}
export function localDeadline(date: string, time: string): string {
  if (!date.trim()) return '';
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(date);
  if (!match || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return 'NaN';
  const [, day, month, year] = match;
  const iso = `${year}-${month}-${day}`;
  // Reject impossible calendar dates without rejecting Date's existing local DST semantics.
  const calendar = new Date(`${iso}T00:00:00Z`);
  if (!Number.isFinite(calendar.getTime()) || calendar.toISOString().slice(0, 10) !== iso) return 'NaN';
  // Exact baseline conversion: local datetime -> Date -> floored Unix seconds.
  return String(Math.floor(new Date(`${iso}T${time}`).getTime() / 1000));
}
export function presetDeadline(days: number, now = new Date()): string {
  const date = new Date(now.getTime());
  date.setDate(date.getDate() + days);
  date.setHours(23, 59, 0, 0);
  return String(Math.floor(date.getTime() / 1000));
}
export type DeadlineIssue = 'missing' | 'invalid' | 'past';
export function deadlineIssue(value: string, now = Date.now()): DeadlineIssue | undefined {
  if (!value) return 'missing';
  if (!/^\d+$/.test(value) || !Number.isFinite(new Date(Number(value) * 1000).getTime())) return 'invalid';
  if (Number(value) <= now / 1000) return 'past';
}
export function deadlineMessage(value: string, now = Date.now()): string | undefined {
  const issue = deadlineIssue(value, now);
  if (issue === 'missing') return t().missing;
  if (issue === 'invalid') return t().invalid;
  if (issue === 'past') return t().past;
}
export function formatDeadline(value: string): string {
  const parts = deadlineParts(value);
  const [day, month, year] = parts.date.split('/');
  return parts.date ? t().dateTime(day, month, year, parts.time) : t().notChosen;
}
export function localTimezone(value: string): string {
  const date = value && /^\d+$/.test(value) ? new Date(Number(value) * 1000) : new Date();
  const minutes = -date.getTimezoneOffset();
  if (!Number.isFinite(minutes)) return t().localTime;
  return t().localTimeOffset(minutes >= 0 ? '+' : '−', Math.floor(Math.abs(minutes) / 60), minutes % 60 ? ':' + pad(Math.abs(minutes) % 60) : '');
}

/** Format digit entry for mobile keyboards that do not expose / or :. */
export function deadlineEntry(text: string, kind: 'date' | 'time'): string {
  if (!(kind === 'date' ? /^[\d/]*$/ : /^[\d:]*$/).test(text)) return text;
  const digits = text.replace(/\D/g, '');
  if (kind === 'time') return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
  return digits.length > 4 ? `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}` : digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}
