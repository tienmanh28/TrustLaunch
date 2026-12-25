import {plural} from '../../text';
import type vi from './time.vi';

const en: typeof vi = {
  at: (date: string, time: string) => `${date}, ${time} (UTC+7)`,
  unix: (seconds: string) => `${seconds} (Unix seconds)`,
  days: (count: bigint) => `${count} ${plural(count, 'day', 'days')}`,
  hours: (count: bigint) => `${count} ${plural(count, 'hour', 'hours')}`,
  minutes: (count: bigint) => `${count} ${plural(count, 'minute', 'minutes')}`,
  seconds: (count: bigint) => `${count} ${plural(count, 'second', 'seconds')}`,
};

export default en;
