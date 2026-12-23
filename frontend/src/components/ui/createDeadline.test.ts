import {execFileSync} from 'node:child_process';
import {describe, expect, it} from 'vitest';
import {encodeFunctionData, getAddress} from 'viem';
import {buildRegistryCreateInput, projectRegistryAbi} from '../../blockchain/registry';
import {deadlineEntry, deadlineMessage, deadlineParts, formatDeadline, localDeadline, localTimezone, presetDeadline} from './createDeadline';

it.each([3, 7, 14, 30])('+%i day preset uses the current local date at 23:59', days => {
  const now = new Date(2026, 9, 11, 10, 20, 30);
  const expected = new Date(2026, 9, 11 + days, 23, 59, 0);
  expect(presetDeadline(days, now)).toBe(String(Math.floor(expected.getTime() / 1000)));
});
it.each([
  [new Date(2026, 0, 30, 9), 3, new Date(2026, 1, 2, 23, 59)],
  [new Date(2026, 11, 29, 9), 7, new Date(2027, 0, 5, 23, 59)],
  [new Date(2028, 1, 27, 9), 3, new Date(2028, 2, 1, 23, 59)],
])('handles preset month, year and leap-year boundaries', (now, days, expected) => {
  expect(presetDeadline(days, now)).toBe(String(Math.floor(expected.getTime() / 1000)));
});
it.each([
  ['11/10/2026', '00:00', '2026-10-11T00:00'],
  ['12/10/2026', '23:59', '2026-10-12T23:59'],
  ['01/11/2026', '17:00', '2026-11-01T17:00'],
  ['01/01/2027', '08:15', '2027-01-01T08:15'],
])('matches baseline local datetime conversion for %s %s', (date, time, baseline) => {
  const value = localDeadline(date, time);
  expect(value).toBe(String(Math.floor(new Date(baseline).getTime() / 1000)));
  expect(deadlineParts(value)).toEqual({date, time});
  expect(formatDeadline(value)).toBe(`${date} lúc ${time}`);
});
it('separates missing, past and malformed deadline messages without shifting canonical values', () => {
  const now = new Date(2026, 9, 11, 12).getTime();
  expect(deadlineMessage('', now)).toBe('Hãy chọn ngày kết thúc.');
  expect(deadlineMessage(localDeadline('11/10/2026', '11:59'), now)).toBe('Ngày này đã qua. Hãy chọn một ngày khác.');
  expect(deadlineMessage(localDeadline('11/10/2026', '12:01'), now)).toBeUndefined();
  expect(deadlineMessage('NaN', now)).toBe('Thời gian này chưa phù hợp. Hãy chọn thời gian khác.');
  expect(localDeadline('', '23:59')).toBe('');
});
it.each([['31/02/2026', '23:59'], ['29/02/2026', '12:00'], ['11/10/2026', '24:00'], ['11/10/2026', '02:03 AM'], ['11/10/2026', '17:99']])('keeps invalid custom %s %s unable to produce a valid timestamp', (date, time) => {
  expect(localDeadline(date, time)).toBe('NaN');
});
it('supports mobile digit entry, paste and deletion without requiring separator keys', () => {
  expect(deadlineEntry('18102026', 'date')).toBe('18/10/2026');
  expect(deadlineEntry('18/10/2026', 'date')).toBe('18/10/2026');
  expect(deadlineEntry('18/', 'date')).toBe('18');
  expect(deadlineEntry('17:00', 'time')).toBe('17:00');
  expect(deadlineEntry('2359', 'time')).toBe('23:59');
  expect(deadlineEntry('', 'date')).toBe('');
  expect(deadlineEntry('bad', 'date')).toBe('bad');
});
it('produces byte-identical creation calldata for equivalent user dates', () => {
  const creator = getAddress('0x' + 'a'.repeat(40)), reviewer = getAddress('0x' + 'b'.repeat(40));
  const metadata = {version: 1 as const, title: 'Example project', description: 'Example description', milestones: [{criteria: 'Verified delivery'}]};
  // v2 caps funding at 90 days from the block time, so `now` has to be realistic.
  const now = BigInt(Math.floor(new Date('2026-10-11T12:00').getTime() / 1000));
  const terms = {slug: 'example-project', reviewer, fundingGoal: 1_000_001n, reviewPeriod: 172800n, retryPeriod: 259200n};
  const baseline = buildRegistryCreateInput(creator, {...terms,
    fundingDeadline: BigInt(Math.floor(new Date('2026-11-01T23:59').getTime() / 1000)),
    milestones: [{allocation: terms.fundingGoal, submissionDeadline: BigInt(Math.floor(new Date('2026-12-01T17:00').getTime() / 1000))}]}, metadata, 'https://example.com/metadata.json', now);
  const adapted = buildRegistryCreateInput(creator, {...terms,
    fundingDeadline: BigInt(localDeadline('01/11/2026', '23:59')),
    milestones: [{allocation: terms.fundingGoal, submissionDeadline: BigInt(localDeadline('01/12/2026', '17:00'))}]}, metadata, 'https://example.com/metadata.json', now);
  expect(adapted).toEqual(baseline);
  const encode = (input: typeof adapted) => encodeFunctionData({abi: projectRegistryAbi, functionName: 'createProject', args: [input]});
  expect(encode(adapted)).toBe(encode(baseline));
});
describe('independent local timezone conversion', () => {
  it.each(['UTC', 'Asia/Bangkok', 'Asia/Kolkata', 'America/New_York', 'Australia/Lord_Howe'])('preserves baseline semantics including DST transitions in %s', timezone => {
    const script = `import {localDeadline, localTimezone} from './src/components/ui/createDeadline.ts';
      const dates = ['2026-03-08T02:30', '2026-11-01T01:30', '2026-12-31T23:59'];
      const result = dates.map(input => {const [day,time] = input.split('T');const [year,month,date] = day.split('-');
        const baseline = String(Math.floor(new Date(input).getTime()/1000));
        const adapted = localDeadline(date+'/'+month+'/'+year,time);
        return {input,baseline,adapted,zone:localTimezone(adapted)};});
      console.log(JSON.stringify(result));`;
    const rows = JSON.parse(execFileSync('bun', ['-e', script], {env: {...process.env, TZ: timezone}, encoding: 'utf8'}));
    for (const row of rows) {expect(row.adapted).toBe(row.baseline);expect(row.zone).toMatch(/GMT/);}
  });
});
