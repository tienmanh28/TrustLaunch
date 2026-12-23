import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {activationDeadlineFor, findScheduleIssue, formatLimit, minimumFirstMilestoneDeadline, minimumNextMilestoneDeadline, scheduleIssueMessage, V2_LIMITS} from './v2Rules';

const source = readFileSync(new URL('../../../contracts/src/MilestoneEscrow.sol', import.meta.url), 'utf8');
const units: Record<string, bigint> = {days: 86_400n, hours: 3_600n, minutes: 60n, seconds: 1n};
const constants = Object.fromEntries([...source.matchAll(/uint64 public constant (\w+)\s*=\s*(\d+) (days|hours|minutes|seconds);/g)]
  .map(([, name, amount, unit]) => [name, BigInt(amount) * units[unit]]));
const artifact = JSON.parse(readFileSync(new URL('../../../contracts/out/MilestoneEscrow.sol/MilestoneEscrow.json', import.meta.url), 'utf8')) as {abi: {type: string; name?: string}[]; deployedBytecode: {object: string}};

describe('v2 limits match the contract', () => {
  it('has the same names and values as the constants in MilestoneEscrow.sol', () => {
    expect(V2_LIMITS).toEqual(constants);
  });
  it('finds every constant as a getter whose value is in the compiled runtime', () => {
    const getters = new Set(artifact.abi.filter(item => item.type === 'function').map(item => item.name));
    for (const [name, value] of Object.entries(V2_LIMITS)) {
      expect(getters, name).toContain(name);
      const hex = value.toString(16), push = `6${(Math.ceil(hex.length / 2) - 1).toString(16)}${hex.padStart(Math.ceil(hex.length / 2) * 2, '0')}`;
      expect(artifact.deployedBytecode.object, name).toContain(push);
    }
  });
});

describe('schedule rules', () => {
  const now = 1_800_000_000n, day = 86_400n;
  const terms = {fundingDeadline: now + day, reviewPeriod: 2n * day, retryPeriod: 2n * day, deadlines: [now + 9n * day, now + 16n * day]};
  it('derives the activation deadline and both minimums', () => {
    expect(activationDeadlineFor(now)).toBe(now + 7n * day);
    expect(minimumFirstMilestoneDeadline(now)).toBe(now + 8n * day);
    // 48h review and retry: 144h plus one day.
    expect(minimumNextMilestoneDeadline(0n, 172_800n, 172_800n)).toBe(604_800n);
    expect(findScheduleIssue(terms, now)).toBeUndefined();
  });
  it('reports issues in the constructor order', () => {
    const all = {fundingDeadline: now + 91n * day, reviewPeriod: 31n * day, retryPeriod: 31n * day, deadlines: [now, now + 800n * day]};
    const kinds = [all, {...all, fundingDeadline: terms.fundingDeadline}, {...all, fundingDeadline: terms.fundingDeadline, reviewPeriod: day},
      {...all, fundingDeadline: terms.fundingDeadline, reviewPeriod: day, retryPeriod: day},
      {fundingDeadline: terms.fundingDeadline, reviewPeriod: day, retryPeriod: day, deadlines: [now + 9n * day, now + 800n * day]}].map(item => findScheduleIssue(item, now)?.kind);
    expect(kinds).toEqual(['funding-too-long', 'review-period-too-long', 'retry-period-too-long', 'deadline-spacing', 'project-too-long']);
    expect(findScheduleIssue({...terms, fundingDeadline: now}, now)?.kind).toBe('funding-deadline-past');
    expect(findScheduleIssue({...terms, deadlines: []}, now)).toBeUndefined();
  });
  it('writes dates, rounding a minimum up and a maximum down to the minute the form can enter', () => {
    const minute = 1_800_000_000n;
    expect(formatLimit(minute, 'up')).toBe(formatLimit(minute));
    expect(formatLimit(minute + 1n, 'up')).toBe(formatLimit(minute + 60n));
    expect(formatLimit(minute + 59n)).toBe(formatLimit(minute));
    const text = scheduleIssueMessage({kind: 'deadline-spacing', index: 1, required: minute + 1n, actual: minute});
    expect(text).toContain(`sớm nhất là ${formatLimit(minute + 60n)}`);
    expect(text).toMatch(/Cột mốc 2 có hạn nộp quá sát cột mốc 1.*\d{2}\/\d{2}\/\d{4} lúc \d{2}:\d{2}/);
    expect(scheduleIssueMessage({kind: 'deadline-spacing', index: 0, required: minute, actual: 0n})).toMatch(/7 ngày để kích hoạt.*1 ngày dự phòng/);
    expect(scheduleIssueMessage({kind: 'funding-too-long', latest: minute, actual: minute + 1n})).toMatch(/tối đa 90 ngày/);
    expect(scheduleIssueMessage({kind: 'review-period-too-long', maximum: 30n * day, actual: 31n * day})).toMatch(/tối đa 30 ngày, bạn đang nhập 31 ngày/);
    expect(scheduleIssueMessage({kind: 'project-too-long', latest: minute, actual: minute + 1n})).toMatch(/tối đa 730 ngày/);
  });
});
