import type {Value} from '../../text';
import type vi from './createDeadline.vi';

// The month is a word: 03/04 is April in one country and March in another. The typed format stays day/month/year.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const en: typeof vi = {
  missing: 'Choose an end date.',
  invalid: "This time doesn't work. Choose another time.",
  past: 'This date has passed. Choose another date.',
  dateTime: (day: Value, month: Value, year: Value, time: Value) => `${Number(day)} ${MONTHS[Number(month) - 1] ?? month} ${year}, ${time}`,
  notChosen: 'Not chosen yet',
  localTime: 'Local time',
  localTimeOffset: (part: Value, floor: Value, part2: Value) => `Local time (GMT${part}${floor}${part2})`,
};

export default en;
