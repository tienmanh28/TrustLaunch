import {expect, it} from 'vitest';
import {keccak256, toBytes} from 'viem';
import {activeReviewFixture, creator} from './reviewFixtures.test-support';
import {decisionReasons, rationale, reviewStatus} from './reviewModel';
it('rationale preserves whitespace and exact UTF8 while normalizing CRLF/CR', () => {
  const p = rationale('  lý do\r\nsecond\rthird  '); expect(p.text).toBe('  lý do\nsecond\nthird  '); expect(p.hash).toBe(keccak256(toBytes(p.text)));
  expect(() => rationale(' \r\n\t')).toThrow('không rỗng');
});
it('decision does not require fresh acceptance capacity or minimum principal', () => {
  const s = activeReviewFixture(); Object.assign(s.account!, {capacity: 0n, eligible: false, principal: 90_000_000n}); expect(decisionReasons(s, s.account!.account)).toEqual([]);
});
it('old reviewer with replaced review and observers remain read only', () => {
  const s = activeReviewFixture(); expect(decisionReasons(s, creator)).not.toEqual([]);
  s.milestone.rejectionCount = 1; expect(decisionReasons(s, s.account!.account)).not.toEqual([]);
});
it('labels distinguish accepted, approved, rejected and overdue from processed timeout', () => {
  const s = activeReviewFixture(); expect(reviewStatus(s)).toContain('Đang chờ'); s.timestamp = s.review.snapshot.deadline + 1n; expect(reviewStatus(s)).toBe('Quá hạn — chưa xử lý timeout');
  s.review.state = 2; expect(reviewStatus(s)).toBe('Đã chấp nhận milestone'); s.review.state = 3; expect(reviewStatus(s)).toBe('Đã từ chối milestone');
});
it('browser clock ahead cannot disable a protocol-valid decision', () => {
  const s = activeReviewFixture(); s.timestamp = s.review.snapshot.deadline;
  const original = Date.now; Date.now = () => Number(s.timestamp + 86400n) * 1000;
  try {expect(decisionReasons(s, s.account!.account)).toEqual([]);} finally {Date.now = original;}
});
