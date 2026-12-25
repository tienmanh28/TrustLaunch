import {afterEach,describe,expect,it} from 'vitest';
import {humanCreateError,createTransactionMessage} from './createCopy';
import {ScheduleError, type ScheduleIssue} from '../../blockchain/v2Rules';
import {supersededCreateText} from '../../blockchain/releases';
import {clientError, type ClientErrorCode} from '../../blockchain/clientError';
import {prepareProjectMetadata, projectIdFor} from '../../blockchain/registry';
import {applyLocaleForTest, messages} from '../../i18n';
import {createReason} from './createErrors';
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
it('keeps the superseded-release reason', () => {expect(humanCreateError(supersededCreateText())).toBe(supersededCreateText());});
describe('in both languages', () => {
 afterEach(() => applyLocaleForTest('vi'));
 it.each<[ClientErrorCode, string]>([['project_slug','slug'],['project_reviewer','reviewerSame'],['project_terms','funding'],['project_total','allocationTotal'],
  ['metadata_incomplete','metadataMissing'],['metadata_link','metadataLink'],['metadata_unread','storedUnread'],['metadata_mismatch','storedMismatch'],['action_check','raw']])('reads the reason of %s from its code', (code, reason) => {
  for (const locale of ['vi','en'] as const) {
   applyLocaleForTest(locale);
   const cause = clientError(code, `text in ${locale}`);
   expect(createReason(cause)).toBe(reason);
   expect(humanCreateError(cause.message, cause)).toBe(reason === 'raw' ? cause.message : messages('full').createCopy[reason as 'slug']);
  }
 });
 it('hashes the same metadata and derives the same project id', () => {
  const metadata = {version: 1 as const, title: 'Dự án', description: 'Mô tả', milestones: [{criteria: 'Tiêu chí'}]};
  const read = () => ({hash: prepareProjectMetadata(metadata).hash, id: projectIdFor('0x1111111111111111111111111111111111111111', 'du-an-mau')});
  const vi = read(); applyLocaleForTest('en');
  expect(read()).toEqual(vi);
 });
});
