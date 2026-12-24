import {expect, it} from 'vitest';
import {formatChainTime} from './chainTime';

it('shows one format in Vietnam time whatever the browser timezone is', () => {
  expect(formatChainTime(1798304340n)).toBe('26/12/2026 lúc 23:59');
  expect(formatChainTime(1798304400n)).toBe('27/12/2026 lúc 00:00');
});
it('rounds a deadline down and an opening time up', () => {
  expect(formatChainTime(1798304399n)).toBe('26/12/2026 lúc 23:59');
  expect(formatChainTime(1798304341n, 'up')).toBe('27/12/2026 lúc 00:00');
});
it('does not throw on a value no calendar can show', () => expect(formatChainTime(2n ** 64n - 1n)).toContain('Unix giây'));
