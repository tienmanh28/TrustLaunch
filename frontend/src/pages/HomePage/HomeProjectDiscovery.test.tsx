// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {HomeProjectDiscovery} from './HomeProjectDiscovery';
import {discoverProjects} from '../../blockchain/readModel';
import {loadHistoricalSnapshot} from '../../blockchain/historicalSnapshot';
const mocks = vi.hoisted(() => ({read: vi.fn(), metadata: vi.fn(), state: vi.fn()}));
vi.mock('../../blockchain/config', async importOriginal => ({...await importOriginal<typeof import('../../blockchain/config')>(), readRegistryConfig: () => ({chainId: 11155111}), chainLabel: () => 'Sepolia', escrowConfigForProject: () => ({})}));
vi.mock('../../blockchain/registryGateway', () => ({RegistryGateway: class {config = {chainId: 11155111}; readProject = mocks.read; readVerifiedMetadata = mocks.metadata;}}));
vi.mock('../../blockchain/gateway', () => ({SepoliaGateway: class {read = mocks.state;}}));
vi.mock('../../blockchain/historicalSnapshot', () => ({loadHistoricalSnapshot: vi.fn()}));
vi.mock('../../blockchain/readModel', async importOriginal => ({...await importOriginal<typeof import('../../blockchain/readModel')>(), discoverProjects: vi.fn()}));
const id = `0x${'a'.repeat(64)}` as const;
let root: Root;
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById('root')!);
  vi.mocked(loadHistoricalSnapshot).mockRejectedValue(new Error('Unavailable'));
  mocks.read.mockResolvedValue({projectId: id, escrow: `0x${'b'.repeat(40)}`});
  mocks.metadata.mockRejectedValue(new Error('Integrity mismatch'));
  mocks.state.mockRejectedValue(new Error('RPC unavailable'));
});
afterEach(async () => {await act(async () => root.unmount()); vi.resetAllMocks();});
async function render() {await act(async () => root.render(<MemoryRouter><HomeProjectDiscovery/></MemoryRouter>));}
it('uses actual registry IDs and does not fabricate names or funding when verification fails', async () => {
  vi.mocked(discoverProjects).mockResolvedValue({source: 'rpc', page: {projectIds: [id], total: 1n, snapshotBlock: 123n}, projects: [], notice: ''} as never);
  await render();
  expect(document.querySelector('.registry-view-project')?.getAttribute('href')).toBe(`/sepolia/projects/${id}`);
  expect(document.body.textContent).toContain('block 123');
  expect(document.body.textContent).toContain('Chưa có tiến độ đã xác minh');
  expect(document.body.textContent).not.toMatch(/NovaChain|GreenAI|MetaGame|mUSDC đã gọi/);
});
it('explicitly labels historical discovery and does not request live summaries for it', async () => {
  vi.mocked(discoverProjects).mockResolvedValue({source: 'snapshot', page: {projectIds: [id], total: 1n, snapshotBlock: 100n}, projects: [{projectId: id}], notice: ''} as never);
  await render();
  expect(document.body.textContent).toContain('Bản lưu lịch sử');
  expect(document.body.textContent).toContain('block 100');
  expect(mocks.read).not.toHaveBeenCalled();
});
it('shows discovery failures without demo substitutions', async () => {
  vi.mocked(discoverProjects).mockRejectedValue(new Error('No verified source'));
  await render();
  expect(document.body.textContent).toContain('Chưa tải được dữ liệu đã xác minh');
  expect(document.querySelector('.registry-card')).toBeNull();
});
it('does not let a late historical response overwrite live discovery', async () => {
  let resolveSnapshot: (value: never) => void;
  vi.mocked(loadHistoricalSnapshot).mockImplementation(() => new Promise(resolve => {resolveSnapshot = resolve;}));
  vi.mocked(discoverProjects).mockResolvedValue({source: 'rpc', page: {projectIds: [id], total: 1n, snapshotBlock: 200n}, projects: [], notice: ''} as never);
  await render();
  await act(async () => resolveSnapshot!({projects: [], throughBlock: 100n} as never));
  expect(document.body.textContent).toContain('block 200');
  expect(document.body.textContent).not.toContain('Bản lưu lịch sử');
});
it('pins optional public summaries to the discovery block and renders verified metadata and amounts', async () => {
  vi.mocked(discoverProjects).mockResolvedValue({source:'rpc',page:{projectIds:[id],total:1n,snapshotBlock:321n},projects:[],notice:''} as never);
  mocks.metadata.mockResolvedValue({title:'Verified title',description:'Verified description'});
  mocks.state.mockResolvedValue({projectState:1,totalContributed:123_456_789n,fundingGoal:200_000_000n,milestones:[{state:5},{state:2}]});
  await render();
  expect(mocks.read).toHaveBeenCalledWith(id,321n);
  expect(mocks.state).toHaveBeenCalledWith(undefined,321n);
  expect(document.body.textContent).toContain('Verified title');
  expect(document.body.textContent).toContain('123.456789 / 200 mUSDC');
  expect(document.body.textContent).toContain('1 / 2 hoàn thành');
  expect(document.body.textContent).toContain('Reviewer đang xác minh bằng chứng');
});
