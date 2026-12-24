// Contract v2 schedule rules, mirrored from the MilestoneEscrow constructor
// (contracts/src/MilestoneEscrow.sol). v2Rules.test.ts compares every constant with the compiled
// contract, so a change on either side fails CI. The web applies these rules to every new project.

const DAY = 86_400n;

export const V2_LIMITS = {
  MAX_FUNDING_DURATION: 90n * DAY,
  MAX_PROJECT_DURATION: 730n * DAY,
  MAX_REVIEW_PERIOD: 30n * DAY,
  MAX_RETRY_PERIOD: 30n * DAY,
  MILESTONE_BUFFER: DAY,
  ACTIVATION_WINDOW: 7n * DAY,
} as const;

export interface ScheduleTerms {
  fundingDeadline: bigint;
  reviewPeriod: bigint;
  retryPeriod: bigint;
  /** Submission deadline of each milestone, in order. */
  deadlines: readonly bigint[];
}

export type ScheduleIssue =
  | {kind: 'funding-deadline-past'; now: bigint; actual: bigint}
  | {kind: 'funding-too-long'; latest: bigint; actual: bigint}
  | {kind: 'review-period-too-long'; maximum: bigint; actual: bigint}
  | {kind: 'retry-period-too-long'; maximum: bigint; actual: bigint}
  | {kind: 'deadline-spacing'; index: number; required: bigint; actual: bigint}
  | {kind: 'project-too-long'; latest: bigint; actual: bigint};

/** Last second at which a fully funded project can still be activated. */
export const activationDeadlineFor = (fundingDeadline: bigint) => fundingDeadline + V2_LIMITS.ACTIVATION_WINDOW;

export const minimumFirstMilestoneDeadline = (fundingDeadline: bigint) =>
  activationDeadlineFor(fundingDeadline) + V2_LIMITS.MILESTONE_BUFFER;

/** Room for one review, one retry and a second review, plus the one-day buffer. */
export const minimumNextMilestoneDeadline = (previousDeadline: bigint, reviewPeriod: bigint, retryPeriod: bigint) =>
  previousDeadline + 2n * reviewPeriod + retryPeriod + V2_LIMITS.MILESTONE_BUFFER;

export function findDeadlineSpacingIssue({fundingDeadline, reviewPeriod, retryPeriod, deadlines}: ScheduleTerms) {
  for (const [index, actual] of deadlines.entries()) {
    const required = index === 0 ? minimumFirstMilestoneDeadline(fundingDeadline)
      : minimumNextMilestoneDeadline(deadlines[index - 1], reviewPeriod, retryPeriod);
    if (actual < required) return {index, required, actual};
  }
  return undefined;
}

/** First rule the constructor would reject, in the constructor's own order. `now` is a block timestamp. */
export function findScheduleIssue(terms: ScheduleTerms, now: bigint): ScheduleIssue | undefined {
  const {fundingDeadline, reviewPeriod, retryPeriod, deadlines} = terms;
  if (fundingDeadline <= now) return {kind: 'funding-deadline-past', now, actual: fundingDeadline};
  if (fundingDeadline > now + V2_LIMITS.MAX_FUNDING_DURATION)
    return {kind: 'funding-too-long', latest: now + V2_LIMITS.MAX_FUNDING_DURATION, actual: fundingDeadline};
  if (reviewPeriod > V2_LIMITS.MAX_REVIEW_PERIOD)
    return {kind: 'review-period-too-long', maximum: V2_LIMITS.MAX_REVIEW_PERIOD, actual: reviewPeriod};
  if (retryPeriod > V2_LIMITS.MAX_RETRY_PERIOD)
    return {kind: 'retry-period-too-long', maximum: V2_LIMITS.MAX_RETRY_PERIOD, actual: retryPeriod};
  const spacing = findDeadlineSpacingIssue(terms);
  if (spacing) return {kind: 'deadline-spacing', ...spacing};
  const last = deadlines.at(-1);
  if (last !== undefined && last > now + V2_LIMITS.MAX_PROJECT_DURATION)
    return {kind: 'project-too-long', latest: now + V2_LIMITS.MAX_PROJECT_DURATION, actual: last};
  return undefined;
}

const pad = (value: number) => String(value).padStart(2, '0');
/** Local date and time, minute precision like the create form: a minimum rounds up, a maximum rounds down. */
export function formatLimit(seconds: bigint, round: 'up' | 'down' = 'down'): string {
  const minutes = round === 'up' ? (seconds + 59n) / 60n : seconds / 60n;
  const date = new Date(Number(minutes) * 60_000);
  if (!Number.isFinite(date.getTime())) return `${seconds} (Unix giây)`;
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} lúc ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
const days = (seconds: bigint) => {
  const value = Number(seconds) / Number(DAY);
  return `${Number.isInteger(value) ? value : value.toFixed(1).replace('.', ',')} ngày`;
};
const LIMIT_DAYS = {funding: days(V2_LIMITS.MAX_FUNDING_DURATION), project: days(V2_LIMITS.MAX_PROJECT_DURATION),
  activation: days(V2_LIMITS.ACTIVATION_WINDOW), buffer: days(V2_LIMITS.MILESTONE_BUFFER)};

/** Plain-language reason with the closest accepted date. */
export function scheduleIssueMessage(issue: ScheduleIssue): string {
  switch (issue.kind) {
    case 'funding-deadline-past':
      return `Hạn góp vốn đã qua. Hãy chọn một thời điểm sau ${formatLimit(issue.now)}.`;
    case 'funding-too-long':
      return `Hạn góp vốn quá xa: tối đa ${LIMIT_DAYS.funding} kể từ bây giờ, tức muộn nhất ${formatLimit(issue.latest)}. Bạn đang chọn ${formatLimit(issue.actual)}.`;
    case 'review-period-too-long':
      return `Thời gian đánh giá quá dài: tối đa ${days(issue.maximum)}, bạn đang nhập ${days(issue.actual)}.`;
    case 'retry-period-too-long':
      return `Thời gian nộp lại quá dài: tối đa ${days(issue.maximum)}, bạn đang nhập ${days(issue.actual)}.`;
    case 'deadline-spacing':
      return issue.index === 0
        ? `Cột mốc 1 có hạn nộp quá sớm: sớm nhất là ${formatLimit(issue.required, 'up')}, bạn đang chọn ${formatLimit(issue.actual)}. `
          + `Cần đủ ${LIMIT_DAYS.activation} để kích hoạt sau hạn góp vốn và thêm ${LIMIT_DAYS.buffer} dự phòng.`
        : `Cột mốc ${issue.index + 1} có hạn nộp quá sát cột mốc ${issue.index}: sớm nhất là ${formatLimit(issue.required, 'up')}, bạn đang chọn ${formatLimit(issue.actual)}. `
          + `Khoảng cách phải đủ cho 2 lần đánh giá, 1 lần nộp lại và thêm ${LIMIT_DAYS.buffer} dự phòng.`;
    case 'project-too-long':
      return `Dự án kéo dài quá lâu: hạn nộp cuối tối đa ${LIMIT_DAYS.project} kể từ bây giờ, tức muộn nhất ${formatLimit(issue.latest)}. Bạn đang chọn ${formatLimit(issue.actual)}.`;
  }
}

/** Thrown before any wallet request, so every message says that nothing was sent. */
export class ScheduleError extends Error {
  constructor(public readonly issue: ScheduleIssue) {
    super(`${scheduleIssueMessage(issue)} Chưa gửi giao dịch.`);
    this.name = 'ScheduleError';
  }
}
