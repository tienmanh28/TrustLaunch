import {plural, type Value} from '../../text';
import type vi from './v2Rules.vi';

const en: typeof vi = {
  unixTime: (seconds: Value) => `${seconds} (Unix time in seconds)`,
  fundingPast: (now: Value) => `The funding deadline has passed. Choose a time after ${now}.`,
  fundingTooLong: (funding: Value, latest: Value, actual: Value) => `The funding deadline is too far away: at most ${funding} from now, so ${latest} at the latest. You chose ${actual}.`,
  reviewTooLong: (days: Value, days2: Value) => `The review period is too long: at most ${days}. You entered ${days2}.`,
  retryTooLong: (days: Value, days2: Value) => `The resubmission period is too long: at most ${days}. You entered ${days2}.`,
  firstTooEarly: (required: Value, actual: Value, activation: Value, buffer: Value) => `The deadline of milestone 1 is too early: ${required} at the earliest. You chose ${actual}. There must be ${activation} to activate the project after the funding deadline, plus a buffer of ${buffer}.`,
  nextTooClose: (index: Value, index2: Value, required: Value, actual: Value, buffer: Value) => `The deadline of milestone ${index} is too close to milestone ${index2}: ${required} at the earliest. You chose ${actual}. The gap must leave room for 2 reviews and 1 resubmission, plus a buffer of ${buffer}.`,
  projectTooLong: (project: Value, latest: Value, actual: Value) => `The project runs for too long: the last deadline can be at most ${project} from now, so ${latest} at the latest. You chose ${actual}.`,
  notSent: (scheduleIssueMessage: Value) => `${scheduleIssueMessage} No transaction has been sent.`,
  days: (count: string) => `${count} ${plural(count, 'day', 'days')}`,
  limitAt: (day: string, time: string) => `${day}, ${time}`,
};

export default en;
