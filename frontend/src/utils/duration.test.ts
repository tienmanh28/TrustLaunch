import {expect, it} from 'vitest';
import {formatPeriod, formatWait} from './duration';
it.each([[172_800n, '48 giờ'], [604_800n, '7 ngày'], [259_200n, '3 ngày'], [5_400n, '1 giờ 30 phút'], [90n, '1 phút 30 giây'], [0n, '0 giờ']])('reads %s seconds as %s', (seconds, text) => expect(formatPeriod(seconds)).toBe(text));
it('never shows a wait shorter than it is', () => { expect(formatWait(61n)).toBe('2 phút'); expect(formatWait(3_600n)).toBe('1 giờ'); });
