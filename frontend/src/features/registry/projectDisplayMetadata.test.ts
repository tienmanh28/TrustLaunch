import {expect, it} from 'vitest';
import {getProjectDisplayMetadata} from './projectDisplayMetadata';

export const displayCases = [
  {id: '0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38',
    rawTitle: 'Project D2 — Remediated Phase 3 Acceptance', title: 'Chương trình tài trợ nghiên cứu',
    description: 'Tài trợ theo từng cột mốc với bằng chứng có thể kiểm chứng, hỗ trợ các dự án nghiên cứu và phát triển ý tưởng mới.', fixture: 'Phase 3 / D2'},
  {id: '0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840',
    rawTitle: 'TrustLaunch D2-M isolated timeout acceptance', title: 'Quỹ đổi mới cộng đồng',
    description: 'Hỗ trợ các ý tưởng và dự án đổi mới từ cộng đồng, với Reviewer đánh giá theo tiêu chí từng cột mốc; khác địa chỉ không bảo đảm độc lập danh tính.', fixture: 'Phase 3 / D2-M'},
] as const;

it.each(displayCases)('aliases only stable identity $fixture without changing canonical metadata', item => {
  const metadata = Object.freeze({title: item.rawTitle, description: 'Original technical metadata.', milestones: [{criteria: 'Canonical criterion'}]});
  const expected = {displayTitle: item.title, displayDescription: item.description, technicalFixtureLabel: item.fixture};
  expect(getProjectDisplayMetadata(item.id, metadata)).toEqual(expected);
  expect(getProjectDisplayMetadata(item.id.toUpperCase(), metadata)).toEqual(expected);
  expect(getProjectDisplayMetadata(item.id)).toEqual(expected);
  const alias = getProjectDisplayMetadata(item.id);
  alias.displayTitle = 'Attempted mutation';
  expect(getProjectDisplayMetadata(item.id)).toEqual(expected);
  expect(metadata.title).toBe(item.rawTitle);
  expect(metadata.description).toBe('Original technical metadata.');
  expect(metadata.milestones).toEqual([{criteria: 'Canonical criterion'}]);
});
it.each(['Project D2 — Remediated Phase 3 Acceptance', 'TrustLaunch D2-M isolated timeout acceptance', 'Project A/B/C', 'Future user project'])('leaves unrelated title %s unchanged', title => {
  const metadata = {title, description: 'Registry: original description. Full unchanged text.'};
  expect(getProjectDisplayMetadata('0x' + 'a'.repeat(64), metadata)).toEqual({displayTitle: title, displayDescription: metadata.description});
});
it('preserves missing unknown metadata and excludes object prototype keys', () => {
  for (const id of ['', 'constructor', '__proto__']) expect(getProjectDisplayMetadata(id)).toEqual({displayTitle: undefined, displayDescription: undefined});
});
