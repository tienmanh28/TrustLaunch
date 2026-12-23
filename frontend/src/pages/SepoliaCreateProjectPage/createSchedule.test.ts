import {expect, it} from 'vitest';
import {draftScheduleIssue} from './createSchedule';

const DAY = 86_400, NOW = 1_800_000_000, FD = NOW + 7 * DAY;
const at = (seconds: number) => String(seconds);
const draft = {fundingDeadline: at(FD), reviewPeriod: '172800', retryPeriod: '172800', deadlines: [at(FD + 8 * DAY), at(FD + 15 * DAY)]};
const kind = (change: Partial<typeof draft>, now: bigint | undefined = BigInt(NOW)) => draftScheduleIssue({...draft, ...change}, now)?.issue.kind;

it('accepts a draft exactly on every minimum', () => {
  expect(draftScheduleIssue(draft, BigInt(NOW))).toBeUndefined();
  expect(draftScheduleIssue(draft)).toBeUndefined();
});
it('reports each limit against the field that breaks it', () => {
  expect(draftScheduleIssue({...draft, fundingDeadline: at(NOW + 90 * DAY + 1), deadlines: []}, BigInt(NOW))).toMatchObject({field: 'funding', issue: {kind: 'funding-too-long'}});
  expect(draftScheduleIssue({...draft, reviewPeriod: at(30 * DAY + 1)}, BigInt(NOW))).toMatchObject({field: 'periods', issue: {kind: 'review-period-too-long'}});
  expect(draftScheduleIssue({...draft, retryPeriod: at(30 * DAY + 1)}, BigInt(NOW))).toMatchObject({field: 'periods', issue: {kind: 'retry-period-too-long'}});
  expect(draftScheduleIssue({...draft, deadlines: [at(FD + 8 * DAY - 1)]}, BigInt(NOW))).toMatchObject({field: 'milestones', issue: {kind: 'deadline-spacing', index: 0}});
  expect(draftScheduleIssue({...draft, deadlines: [draft.deadlines[0], at(FD + 15 * DAY - 1)]}, BigInt(NOW))).toMatchObject({field: 'milestones', issue: {kind: 'deadline-spacing', index: 1}});
  expect(draftScheduleIssue({...draft, deadlines: [at(NOW + 730 * DAY + 1)]}, BigInt(NOW))).toMatchObject({field: 'milestones', issue: {kind: 'project-too-long'}});
});
it('checks what is already filled in and ignores what is not', () => {
  expect(kind({fundingDeadline: '', deadlines: [at(1)]})).toBeUndefined();
  expect(kind({fundingDeadline: '', reviewPeriod: at(31 * DAY)})).toBe('review-period-too-long');
  expect(kind({deadlines: ['', at(1)]})).toBeUndefined();
  expect(kind({reviewPeriod: 'x', deadlines: [draft.deadlines[0], at(1)]})).toBeUndefined();
});
it('without a clock keeps only the rules that do not need one', () => {
  expect(draftScheduleIssue({...draft, fundingDeadline: '1', deadlines: []})).toBeUndefined();
  expect(draftScheduleIssue({...draft, deadlines: [at(FD + 900 * DAY)]})).toBeUndefined();
  expect(draftScheduleIssue({...draft, deadlines: [at(FD)]})?.issue.kind).toBe('deadline-spacing');
});
