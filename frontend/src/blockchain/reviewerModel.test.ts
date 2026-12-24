import {describe, expect, it} from 'vitest';
import {capacityReasons, checkReviewerSnapshot, musdc, parseStakeAmount, reviewerError, validateReviewerAction, type ReviewerSnapshot} from './reviewerModel';
import {TransactionFlowError, WrongNetworkError} from './transactions';
import {reviewerStakingAbi} from './reviewerAbi';
import {readFileSync} from 'node:fs';
import {reviewerFixture} from './reviewerFixtures.test-support';
describe('reviewer staking values and guards', () => {
  it('matches source getters, write signatures and declared staking errors without generated build dependencies', () => {
    const source = readFileSync(new URL('../../../contracts/src/ReviewerStaking.sol', import.meta.url), 'utf8');
    for (const name of ['stake', 'requestWithdraw', 'cancelWithdraw', 'withdraw']) {
      const item = reviewerStakingAbi.find(item => item.type === 'function' && item.name === name)!;
      expect(source).toMatch(new RegExp('function ' + name + '\\(' + (item.inputs.length ? 'uint256 amount' : '') + '\\)'));
    }
    const names = reviewerStakingAbi.filter(item => item.type === 'error').map(item => item.name);
    for (const match of source.matchAll(/error (\w+)\(/g)) expect(names).toContain(match[1]);
    for (const name of ['principal','lockedStake','pendingWithdrawal','withdrawalReadyAt','activeReviewCount']) expect(source).toContain('public ' + name);
  });
  it('formats and parses six decimals exactly including subminimum and large values', () => {
    expect(musdc(100_000_000n)).toBe('100 mUSDC');
    expect(musdc(1n)).toBe('0,000001 mUSDC');
    expect(parseStakeAmount('123.456789')).toBe(123456789n);
    expect(parseStakeAmount('0.000001')).toBe(1n);
    expect(parseStakeAmount('9007199254740993.123456')).toBe(9007199254740993123456n);
  });
  it.each(['0', '0.000000', '-1', '1e3', 'NaN', '1.1234567', '', '.5', '1,5', (2n ** 256n).toString()])('rejects invalid amount %s', input => expect(() => parseStakeAmount(input)).toThrow());
  it('distinguishes collateral capacity, maximum count and pending-withdrawal limitation', () => {
    const low = {...reviewerFixture(), principal: 150_000_000n, available: 50_000_000n, capacity: 0n, eligible: false};
    checkReviewerSnapshot(low);
    expect(capacityReasons(low).join()).toContain('Không đủ stake khả dụng');
    const full = {...reviewerFixture(), principal: 500_000_000n, locked: 400_000_000n, active: 4n, available: 100_000_000n, capacity: 0n, eligible: false};
    checkReviewerSnapshot(full); expect(capacityReasons(full).join()).toContain('tối đa 4');
    const pending = {...reviewerFixture(), principal: 250_000_000n, pending: 50_000_000n, readyAt: 2000n, available: 100_000_000n, capacity: 1n};
    checkReviewerSnapshot(pending); expect(capacityReasons(pending).join()).toContain('làm giảm stake');
    checkReviewerSnapshot({...pending, pending: 140_000_000n, available: 10_000_000n, capacity: 0n, eligible: false});
  });
  it('rejects inconsistent getters without guessing missing or zero values', () => {
    expect(() => checkReviewerSnapshot({...reviewerFixture(), capacity: 3n})).toThrow();
    expect(() => checkReviewerSnapshot({...reviewerFixture(), available: 199_000_000n})).toThrow();
  });
  it('validates amount, balance, allowance, available reservation and one pending request', () => {
    const s = reviewerFixture();
    const locked = {...s,principal:150_000_000n,available:50_000_000n,capacity:0n,eligible:false};
    expect(() => validateReviewerAction(locked,{kind:'requestWithdraw',amount:51_000_000n})).toThrow('hiện có 50 mUSDC');
    expect(() => validateReviewerAction(locked,{kind:'requestWithdraw',amount:50_000_000n})).not.toThrow();
    expect(() => validateReviewerAction(s, {kind: 'stake', amount: 0n})).toThrow('lớn hơn 0');
    expect(() => validateReviewerAction(s, {kind: 'stake', amount: 1n})).toThrow('Quyền');
    expect(() => validateReviewerAction(s, {kind: 'approve', amount: 501_000_000n})).toThrow('Số dư');
    expect(() => validateReviewerAction(s, {kind: 'requestWithdraw', amount: 201_000_000n})).toThrow('hiện có 200 mUSDC');
    expect(() => validateReviewerAction({...s, pending: 1n}, {kind: 'requestWithdraw', amount: 1n})).toThrow('Đã có');
    expect(() => validateReviewerAction(s, {kind: 'cancelWithdraw'})).toThrow('Không còn');
  });
  it.each([999n, 1000n, 1001n])('uses chain time at withdrawal boundary %s', timestamp => {
    const s = {...reviewerFixture(), pending: 50_000_000n, readyAt: 1000n, timestamp};
    if (timestamp < 1000n) expect(() => validateReviewerAction(s, {kind: 'withdraw'})).toThrow('Chưa đến hạn');
    else expect(() => validateReviewerAction(s, {kind: 'withdraw'})).not.toThrow();
  });
  it('maps every compiled staking custom error to Vietnamese recovery', () => {
    for (const error of reviewerStakingAbi.filter(item => item.type === 'error')) {
      const args = error.name === 'InsufficientAvailableStake' ? [100_000_000n, 50_000_000n] : error.name === 'WithdrawalNotReady' ? [2000n] : [];
      const copy = reviewerError({cause: {data: {errorName: error.name, args}}});
      expect(copy).not.toContain(error.name); expect(copy).not.toContain('Chưa thể hoàn tất thao tác');
    }
    expect(reviewerError(new WrongNetworkError(11155111, 1))).toContain('chuyển sang Sepolia');
    expect(reviewerError(new TransactionFlowError('confirmation_unknown', new Error('RPC timeout'), `0x${'f'.repeat(64)}`))).toContain('Chưa xác định được trạng thái xác nhận');
    expect(reviewerError({code: 4001})).toContain('từ chối');
  });
});
