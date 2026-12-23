import {findScheduleIssue, minimumFirstMilestoneDeadline, minimumNextMilestoneDeadline, V2_LIMITS, type ScheduleIssue} from '../../blockchain/v2Rules';
import {presetDeadline} from '../../components/ui/createDeadline';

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

/** Time left to read the summary, open the wallet and get mined, so a date accepted here is still accepted on chain. */
export const SIGNING_MARGIN = 1800n;
const ceilMinute = (value: bigint) => (value + 59n) / 60n * 60n;
const floorMinute = (value: bigint) => value / 60n * 60n;
/** The latest date a message offers is the same one the field offers, so following the message always works. */
export const withSigningMargin = (issue: ScheduleIssue): ScheduleIssue =>
  issue.kind === 'funding-too-long' || issue.kind === 'project-too-long' ? {...issue, latest: issue.latest - SIGNING_MARGIN} : issue;
export interface DeadlineRange {earliest?: bigint; latest: bigint}

/** Accepted range of every date in the form, on whole minutes because that is what the form can enter. */
export function deadlineRanges(draft: DraftSchedule, now: bigint): {funding: DeadlineRange; milestones: DeadlineRange[]} {
  const review = seconds(draft.reviewPeriod), retry = seconds(draft.retryPeriod);
  const latest = floorMinute(now + V2_LIMITS.MAX_PROJECT_DURATION - SIGNING_MARGIN);
  return {
    funding: {earliest: ceilMinute(now + SIGNING_MARGIN), latest: floorMinute(now + V2_LIMITS.MAX_FUNDING_DURATION - SIGNING_MARGIN)},
    milestones: draft.deadlines.map((_, index) => {
      const minimum = minimumDeadline(index, seconds(index ? draft.deadlines[index - 1] : draft.fundingDeadline), review, retry);
      return {earliest: minimum === undefined ? undefined : ceilMinute(minimum), latest};
    }),
  };
}
function minimumDeadline(index: number, previous?: bigint, review?: bigint, retry?: bigint) {
  if (previous === undefined) return undefined;
  if (index === 0) return minimumFirstMilestoneDeadline(previous);
  return review === undefined || retry === undefined ? undefined : minimumNextMilestoneDeadline(previous, review, retry);
}
/** Two days after the minimum, at the end of the local day. Empty when the date before it is not known yet. */
function suggestion(draft: DraftSchedule, index: number, deadlines: readonly string[]): string {
  const minimum = minimumDeadline(index, seconds(index ? deadlines[index - 1] : draft.fundingDeadline), seconds(draft.reviewPeriod), seconds(draft.retryPeriod));
  return minimum === undefined ? '' : presetDeadline(2, new Date(Number(minimum) * 1000));
}
/** Which milestone dates are still the suggested ones, so changing an earlier date may move them. */
export const suggestedDeadlines = (draft: DraftSchedule): boolean[] =>
  draft.deadlines.map((value, index) => !value || value === suggestion(draft, index, draft.deadlines));
/** Recomputes only the suggested dates; a date the user chose is never touched. */
export function refreshSuggestions(draft: DraftSchedule, suggested: readonly boolean[]): string[] {
  const deadlines = [...draft.deadlines];
  for (const index of deadlines.keys()) if (suggested[index]) deadlines[index] = suggestion(draft, index, deadlines);
  return deadlines;
}
