import type {ReactNode} from 'react';
import {plural, type Value} from '../../text';
import type vi from './createDeadlineField.vi';

const en: typeof vi = {
  missing: 'Choose the date the fundraising ends.',
  helpFunding: 'Choose when you want the fundraising to end.',
  helpMilestone: 'Choose the evidence deadline for this milestone. It must come after the funding deadline and the previous milestone.',
  earliest: 'Earliest',
  earliestPending: 'Shown once you choose the date before this one',
  latest: 'Latest',
  presetsLabel: 'Quick choices for the funding deadline',
  days: (days: ReactNode) => <>+{days} days</>,
  custom: 'Custom',
  date: 'End date',
  openCalendar: (label: Value) => `Open the calendar to choose a date: ${label}`,
  dateLabel: (label: Value) => `${label} · End date`,
  time: 'End time',
  timeLabel: (label: Value) => `${label} · End time`,
  format: 'Type the date as day/month/year (DD/MM/YYYY) · 24-hour time, for example 17:00 or 23:59.',
  ends: (formatDeadline: ReactNode) => <>Ends: {formatDeadline}</>,
  remaining: (floor: ReactNode, floor2: ReactNode, localTimezone: ReactNode) => <>About {floor} {plural(floor,'day','days')} and {floor2} {plural(floor2,'hour','hours')} left · {localTimezone}</>,
};

export default en;
