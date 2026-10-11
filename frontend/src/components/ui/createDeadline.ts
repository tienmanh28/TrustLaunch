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
export function deadlineMessage(value: string, now = Date.now()): string | undefined {
  if (!value) return 'Hãy chọn ngày kết thúc.';
  if (!/^\d+$/.test(value) || !Number.isFinite(new Date(Number(value) * 1000).getTime())) return 'Thời gian này chưa phù hợp. Hãy chọn thời gian khác.';
  if (Number(value) <= now / 1000) return 'Ngày này đã qua. Hãy chọn một ngày khác.';
}
export function formatDeadline(value: string): string {
  const parts = deadlineParts(value);
  return parts.date ? `${parts.date} lúc ${parts.time}` : 'Chưa chọn';
}
export function localTimezone(value: string): string {
  const date = value && /^\d+$/.test(value) ? new Date(Number(value) * 1000) : new Date();
  const minutes = -date.getTimezoneOffset();
  if (!Number.isFinite(minutes)) return 'Giờ địa phương';
  return `Giờ địa phương (GMT${minutes >= 0 ? '+' : '−'}${Math.floor(Math.abs(minutes) / 60)}${minutes % 60 ? ':' + pad(Math.abs(minutes) % 60) : ''})`;
}

/** Format digit entry for mobile keyboards that do not expose / or :. */
export function deadlineEntry(text: string, kind: 'date' | 'time'): string {
  if (!(kind === 'date' ? /^[\d/]*$/ : /^[\d:]*$/).test(text)) return text;
  const digits = text.replace(/\D/g, '');
  if (kind === 'time') return digits.length > 2 ? `${digits.slice(0, 2)}:${digits.slice(2)}` : digits;
  return digits.length > 4 ? `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}` : digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}
