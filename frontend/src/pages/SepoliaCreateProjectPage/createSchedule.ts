import {findScheduleIssue, type ScheduleIssue} from '../../blockchain/v2Rules';

/** Raw form values: Unix seconds as typed, possibly empty or invalid while the user is still editing. */
export interface DraftSchedule {fundingDeadline: string; reviewPeriod: string; retryPeriod: string; deadlines: readonly string[]}
export type ScheduleField = 'funding' | 'periods' | 'milestones';

const FIELD: Record<ScheduleIssue['kind'], ScheduleField> = {
  'funding-deadline-past': 'funding', 'funding-too-long': 'funding',
  'review-period-too-long': 'periods', 'retry-period-too-long': 'periods',
  'deadline-spacing': 'milestones', 'project-too-long': 'milestones',
};
const NO_CLOCK: ReadonlySet<ScheduleIssue['kind']> = new Set(['review-period-too-long', 'retry-period-too-long', 'deadline-spacing']);
const seconds = (value: string) => /^\d+$/.test(value) ? BigInt(value) : undefined;

/**
 * First v2 rule the draft breaks, using only the fields filled so far so a mistake shows up at once.
 * Without `now`, only the rules that do not depend on the clock are checked.
 */
export function draftScheduleIssue(draft: DraftSchedule, now?: bigint): {field: ScheduleField; issue: ScheduleIssue} | undefined {
  const funding = seconds(draft.fundingDeadline), review = seconds(draft.reviewPeriod), retry = seconds(draft.retryPeriod);
  const deadlines: bigint[] = [];
  for (const value of draft.deadlines) {
    const parsed = seconds(value);
    if (parsed === undefined) break;
    deadlines.push(parsed);
  }
  // Without a funding deadline the first milestone has no minimum yet; without both periods the later ones have none.
  const known = funding === undefined ? [] : review === undefined || retry === undefined ? deadlines.slice(0, 1) : deadlines;
  // With no clock (or no funding deadline) pick a `now` that satisfies every rule that depends on it.
  const neutral = funding === undefined ? 0n : funding - 1n;
  const issue = findScheduleIssue({fundingDeadline: funding ?? 1n, reviewPeriod: review ?? 0n, retryPeriod: retry ?? 0n, deadlines: known},
    funding === undefined ? 0n : now ?? neutral);
  if (!issue || (now === undefined && !NO_CLOCK.has(issue.kind))) return undefined;
  return {field: FIELD[issue.kind], issue};
}
