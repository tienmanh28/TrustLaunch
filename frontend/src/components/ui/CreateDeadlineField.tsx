import {useEffect, useId, useRef, useState} from 'react';
import {CalendarDays, Clock3} from 'lucide-react';
import {deadlineEntry, deadlineMessage, deadlineParts, formatDeadline, localDeadline, localTimezone, presetDeadline} from './createDeadline';
import './create-project-ux.css';

/** Edits the same canonical value as the former local-datetime input; never submits. */
export function CreateDeadlineField({label, value, onChange, presets = true, hidden = false, range, help}: {
  label: string; value: string; onChange: (value: string) => void; presets?: boolean; hidden?: boolean;
  /** Accepted dates in Unix seconds, shown before the user picks one. */
  range?: {earliest?: bigint; latest: bigint}; help?: string;
}) {
  const id = useId(), emitted = useRef(value);
  const [parts, setParts] = useState(() => deadlineParts(value));
  const [custom, setCustom] = useState(!presets || !!value);
  const [selected, setSelected] = useState<number>();
  const [touched, setTouched] = useState(false);
  const [now, setNow] = useState(Date.now);
  const dateInput = useRef<HTMLInputElement>(null), calendar = useRef<HTMLInputElement>(null);
  useEffect(() => {const timer = setInterval(() => setNow(Date.now()), 30000);return () => clearInterval(timer);}, []);
  useEffect(() => {
    if (value !== emitted.current) {emitted.current = value;setParts(deadlineParts(value));setSelected(undefined);setCustom(!presets || !!value);setTouched(false);}
  }, [value, presets]);
  const publish = (next: string) => {emitted.current = next;onChange(next);};
  const choose = (days: number) => {const next = presetDeadline(days);setParts(deadlineParts(next));setCustom(false);setSelected(days);setTouched(true);publish(next);};
  const edit = (key: 'date' | 'time', text: string) => {const next = {...parts, [key]: text};setParts(next);setSelected(undefined);setTouched(true);publish(localDeadline(next.date, next.time));};
  const error = (value || touched) ? deadlineMessage(value, now) : undefined;
  const missing = 'Hãy chọn ngày kết thúc đợt gọi vốn.';
  const message = error === 'Hãy chọn ngày kết thúc.' && presets ? missing : error;
  const isoDay = (seconds?: bigint) => seconds === undefined ? undefined : deadlineParts(String(seconds)).date.split('/').reverse().join('-');
  const pickDay = (iso: string) => {if (iso) edit('date', iso.split('-').reverse().join('/'));};
  const remaining = Math.max(0, Number(value) - now / 1000);
  return <section hidden={hidden} className="create-deadline" aria-labelledby={id + '-label'}>
    <h3 id={id + '-label'}>{label} <span aria-hidden="true">*</span></h3>
    <p id={id + '-help'}>{help ?? (presets ? 'Chọn khi bạn muốn kết thúc đợt gọi vốn.' : 'Chọn hạn nộp bằng chứng cho cột mốc này. Hạn này cần sau hạn gọi vốn và cột mốc trước.')}</p>
    {range && <dl id={id + '-range'} className="create-deadline-range" data-testid="deadline-range" data-earliest={range.earliest?.toString()} data-latest={range.latest.toString()}>
      <div><dt>Sớm nhất</dt><dd>{range.earliest === undefined ? 'Hiện ra khi bạn chọn mốc trước đó' : formatDeadline(range.earliest.toString())}</dd></div>
      <div><dt>Muộn nhất</dt><dd>{formatDeadline(range.latest.toString())}</dd></div></dl>}
    {presets && <div className="create-deadline-presets" role="group" aria-label="Chọn nhanh hạn huy động">
      {[3, 7, 14, 30].map(days => <button type="button" key={days} className="tl-action tl-action--secondary" aria-pressed={selected === days} onClick={() => choose(days)}>+{days} ngày</button>)}
      <button type="button" className="tl-action tl-action--secondary" aria-expanded={custom} aria-controls={id + '-custom'} onClick={() => {setCustom(true);setSelected(undefined);setTouched(true);setTimeout(() => dateInput.current?.focus(), 0);}}><CalendarDays size={16} aria-hidden="true"/>Tùy chọn</button>
    </div>}
    <div id={id + '-custom'} hidden={!custom} className="create-deadline-custom">
      <div className="create-deadline-part"><label htmlFor={id + '-date'}>Ngày kết thúc</label><span className="create-input-wrap"><button type="button" className="create-calendar" aria-label={`Mở lịch chọn ngày: ${label}`} onClick={() => calendar.current?.showPicker?.()}><CalendarDays size={18} aria-hidden="true"/></button>
        <input ref={calendar} className="create-calendar-native" type="date" tabIndex={-1} aria-hidden="true" value={/^\d{2}\/\d{2}\/\d{4}$/.test(parts.date) ? parts.date.split('/').reverse().join('-') : ''} min={isoDay(range?.earliest)} max={isoDay(range?.latest)} onChange={event => pickDay(event.target.value)}/>
        <input ref={dateInput} id={id + '-date'} aria-label={`${label} · Ngày kết thúc`} type="text" inputMode="numeric" placeholder="DD/MM/YYYY" maxLength={10} autoComplete="off" value={parts.date} aria-invalid={!!message} aria-describedby={`${id}-help${range ? ` ${id}-range` : ''} ${id}-format${message ? ' ' + id + '-error' : ''}`} onChange={event => edit('date', deadlineEntry(event.target.value, 'date'))}/></span></div>
      <div className="create-deadline-part"><label htmlFor={id + '-time'}>Giờ kết thúc</label><span className="create-input-wrap"><Clock3 size={18} aria-hidden="true"/><input id={id + '-time'} aria-label={`${label} · Giờ kết thúc`} type="text" inputMode="numeric" placeholder="23:59" maxLength={5} autoComplete="off" value={parts.time} aria-invalid={!!message} aria-describedby={`${id}-format${message ? ' ' + id + '-error' : ''}`} onChange={event => edit('time', deadlineEntry(event.target.value, 'time'))}/></span></div>
      <p id={id + '-format'}>Ngày/tháng/năm · Giờ 24 giờ, ví dụ 17:00 hoặc 23:59.</p>
    </div>
    {message && <p id={id + '-error'} role="alert" className="create-field-error">{message}</p>}
    {value && !deadlineMessage(value, now) && <div className="create-deadline-result" role="status"><strong>Kết thúc: {formatDeadline(value)}</strong><span>Còn khoảng {Math.floor(remaining / 86400)} ngày {Math.floor(remaining % 86400 / 3600)} giờ · {localTimezone(value)}</span></div>}
  </section>;
}
