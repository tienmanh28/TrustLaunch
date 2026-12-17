// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {HistoricalActivity} from './HistoricalActivity';
import {indexedActivity} from '../../blockchain/readModel';
import {SnapshotNotApplicableError} from '../../blockchain/historicalSnapshot';
vi.mock('../../blockchain/readModel', () => ({indexedActivity: vi.fn()}));
const config = {chainId: 11155111 as const, registryAddress: `0x${'4'.repeat(40)}` as const, registryDeploymentBlock: 90n, mockUSDCAddress: `0x${'2'.repeat(40)}` as const};
const id = `0x${'a'.repeat(64)}` as const;
let root: Root;
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);
  vi.mocked(indexedActivity).mockImplementation(async (_config, _id, _fetch, start = 0) => ({items: [{txHash: id, logIndex: start, blockNumber: 100, eventName: `Event${start}`, args: {}}], start, total: 21, nextStart: start === 0 ? 20 : undefined, indexedBlock: 100n, afterSnapshot: false}));
});
afterEach(async () => { await act(async () => root.unmount()); vi.clearAllMocks(); });
it('navigates forward and back and disables the terminal page', async () => {
  await act(async () => root.render(<HistoricalActivity config={config} projectId={id} />));
  const buttons = () => Array.from(document.querySelectorAll('button'));
  expect(buttons()[0].disabled).toBe(true);
  await act(async () => buttons()[1].click());
  expect(document.body.textContent).toContain('Event20'); expect(buttons()[1].disabled).toBe(true);
  await act(async () => buttons()[0].click());
  expect(document.body.textContent).toContain('Event0');
  expect(vi.mocked(indexedActivity).mock.calls.map(call => call[3])).toEqual([0,20,0]);
});
it('discards a previous project response after switching projects', async () => {
  let resolve: (value: Awaited<ReturnType<typeof indexedActivity>>) => void;
  vi.mocked(indexedActivity).mockImplementationOnce(() => new Promise(done => {resolve = done;}));
  await act(async () => root.render(<HistoricalActivity key={id} config={config} projectId={id} />));
  const next = `0x${'b'.repeat(64)}` as const;
  await act(async () => root.render(<HistoricalActivity key={next} config={config} projectId={next} />));
  await act(async () => resolve!({items: [{txHash: id, logIndex: 1, blockNumber: 1, eventName: 'STALE', args: {}}], start:0, total:1, indexedBlock:1n, afterSnapshot:false}));
  expect(document.body.textContent).not.toContain('STALE');
});
it('(a) shows a neutral Vietnamese note, no warning, when the snapshot belongs to another registry', async () => {
  vi.mocked(indexedActivity).mockRejectedValue(new SnapshotNotApplicableError('0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e', config.registryAddress));
  await act(async () => root.render(<HistoricalActivity config={config} projectId={id} />));
  const note = document.querySelector('[role="note"]');
  expect(note?.textContent).toContain('Không áp dụng');
  expect(note?.textContent).toContain('0xD41e…2c3e');
  expect(document.body.textContent).not.toMatch(/Cảnh báo|Historical snapshot unavailable/);
  expect(document.body.textContent).not.toContain('Thử lại lịch sử');
  expect(document.querySelector('.text-amber-700')).toBeNull();
});
it('(b) still warns clearly, with retry, when the snapshot should apply but is mis-hashed or corrupt', async () => {
  vi.mocked(indexedActivity).mockRejectedValueOnce(new Error('Historical snapshot integrity mismatch'));
  await act(async () => root.render(<HistoricalActivity config={config} projectId={id} />));
  expect(document.querySelector('[role="status"].text-amber-700')?.textContent).toMatch(/^Cảnh báo:.*sai mã băm/);
  expect(document.querySelector('[role="note"]')).toBeNull();
  await act(async () => (Array.from(document.querySelectorAll('button')).find(b => b.textContent?.includes('Thử lại lịch sử')) as HTMLButtonElement).click());
  expect(document.body.textContent).not.toContain('Cảnh báo');
  expect(document.body.textContent).toContain('Event0');
});
