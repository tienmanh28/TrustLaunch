import {plural, type Value} from '../../text';
import type vi from './deadlineDisplay.vi';

const en: typeof vi = {
  notStarted: 'Deadline not started yet',
  daysHours: (days: Value, hours: Value) => `${days} ${plural(days,'day','days')} ${hours} ${plural(hours,'hour','hours')}`,
  hoursMinutes: (hours: Value, minutes: Value) => `${hours} ${plural(hours,'hour','hours')} ${minutes} ${plural(minutes,'minute','minutes')}`,
  left: (remaining: Value) => `${remaining} left (when the chain was read)`,
  expired: 'Deadline passed',
};

export default en;
