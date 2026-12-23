import {expect,it} from 'vitest';
import {humanCreateError,createTransactionMessage} from './createCopy';
import {ScheduleError, type ScheduleIssue} from '../../blockchain/v2Rules';
import {SUPERSEDED_CREATE_TEXT} from '../../blockchain/releases';
it.each([
 ['Tổng allocation phải bằng funding goal.','Tổng tiền của các cột mốc cần bằng mục tiêu huy động. Hãy kiểm tra lại số tiền.'],
 ['Metadata thiếu tiêu đề, mô tả hoặc tiêu chí milestone.','Hãy điền tên, mô tả dự án và tiêu chí hoàn thành cho tất cả cột mốc.'],
 ['Metadata URI không hợp lệ.','Hãy kiểm tra đường dẫn thông tin dự án trong tùy chọn nâng cao.'],
 ['Internal RPC 500 malformed request.','Chưa hoàn tất thao tác. Hãy kiểm tra lại thông tin; nếu giao dịch đã được gửi, kiểm tra trạng thái trước khi thử lại.'],
])('maps %s to action-oriented copy without altering validation', (raw,expected)=>{expect(humanCreateError(raw)).toBe(expected);});
it('retains stage-specific wallet and transaction meaning',()=>{
 expect(createTransactionMessage('idle',true)).toBe('TrustLaunch đang kiểm tra thông tin…');
 expect(createTransactionMessage('awaiting_signature')).toBe('Hãy xác nhận trong ví');
 expect(createTransactionMessage('pending')).toContain('Đang chờ mạng xác nhận');
 expect(createTransactionMessage('confirmation_unknown')).toContain('Kiểm tra giao dịch trước khi thử lại');
});
it.each<ScheduleIssue>([
 {kind: 'funding-deadline-past', now: 2n, actual: 1n}, {kind: 'funding-too-long', latest: 1n, actual: 2n},
 {kind: 'review-period-too-long', maximum: 86400n, actual: 172800n}, {kind: 'retry-period-too-long', maximum: 86400n, actual: 172800n},
 {kind: 'deadline-spacing', index: 0, required: 2n, actual: 1n}, {kind: 'deadline-spacing', index: 1, required: 2n, actual: 1n},
 {kind: 'project-too-long', latest: 1n, actual: 2n},
])('keeps the precise schedule message in beginner mode: $kind', issue => {
 const raw = new ScheduleError(issue).message;
 expect(humanCreateError(raw)).toBe(raw);
});
it('keeps the superseded-release reason', () => {expect(humanCreateError(SUPERSEDED_CREATE_TEXT)).toBe(SUPERSEDED_CREATE_TEXT);});
