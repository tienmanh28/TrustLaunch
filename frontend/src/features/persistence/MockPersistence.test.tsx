// @vitest-environment happy-dom
import React, {act, StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {WalletProvider, useWallet, isPersistedWallet} from '../wallet/WalletContext';
import {ProjectProvider, useProjects} from '../projects/ProjectContext';
import {isPersistedProjects, isPersistedVotes, isPersistedRefunds, isPersistedActivities} from '../projects/persistedProjectState';
import {MOCK_PROJECTS} from '../../mocks/projects';
import {MOCK_USER_VOTES, MOCK_USER_REFUNDS} from '../../mocks/user';
import {MOCK_GLOBAL_ACTIVITIES} from '../../mocks/activity';
import {MOCK_STORAGE_KEYS} from './safePersistence';
import {DemoPersistenceNotice} from './DemoPersistenceNotice';

let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
const originalWindowStorage = Object.getOwnPropertyDescriptor(window, 'localStorage');
let testStorage: Storage;
let wallet: ReturnType<typeof useWallet>, projects: ReturnType<typeof useProjects>;
function Probe() {wallet = useWallet(); projects = useProjects(); return <DemoPersistenceNotice/>;}
const render = () => act(async () => root.render(<StrictMode><MemoryRouter initialEntries={['/sepolia/projects']}>
  <WalletProvider><ProjectProvider><Probe/></ProjectProvider></WalletProvider>
</MemoryRouter></StrictMode>));
const saved = () => MOCK_STORAGE_KEYS.map(key => localStorage.getItem(key));
const checkShapes = () => {
  expect(isPersistedWallet(wallet.wallet)).toBe(true);
  expect(isPersistedProjects(projects.projects)).toBe(true);
  expect(isPersistedVotes(projects.userVotes)).toBe(true);
  expect(isPersistedRefunds(projects.userRefunds)).toBe(true);
  expect(isPersistedActivities(projects.globalActivities)).toBe(true);
  expect([...wallet.persistenceIssues, ...projects.persistenceIssues]).toEqual([]);
};
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  const map = new Map<string, string>();
  testStorage = {getItem: key => map.get(key) ?? null, setItem: (key, value) => {map.set(key, String(value));},
    clear: () => map.clear(), removeItem: key => {map.delete(key);}, key: index => [...map.keys()][index] ?? null,
    get length() {return map.size;}};
  vi.stubGlobal('localStorage', testStorage);
  Object.defineProperty(window, 'localStorage', {configurable: true, get: () => testStorage});
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => {await act(async () => root.unmount()); host.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals();
  if (originalWindowStorage) Object.defineProperty(window, 'localStorage', originalWindowStorage);});

it('normal first mount saves defaults once per key under StrictMode and notice stays absent', async () => {
  const set = vi.spyOn(window.localStorage, 'setItem'); await render();
  for (const key of MOCK_STORAGE_KEYS) expect(set.mock.calls.filter(([k]) => k === key)).toHaveLength(1);
  checkShapes(); expect(host.querySelector('[role=status]')).toBeNull();
});
it.each(['getItem', 'getter'] as const)('denied %s preserves readable memory providers without writes', async mode => {
  const storage = window.localStorage, set = vi.spyOn(storage, 'setItem');
  const denied = () => {throw new DOMException('blocked', 'SecurityError');};
  if (mode === 'getItem') vi.spyOn(storage, 'getItem').mockImplementation(denied);
  else vi.spyOn(window, 'localStorage', 'get').mockImplementation(denied);
  await render(); expect(wallet.wallet.balanceUSDC).toBe(5000); expect(projects.projects.length).toBeGreaterThan(0);
  await act(async () => wallet.claimFaucetUSDC()); expect(wallet.wallet.balanceUSDC).toBe(6000);
  expect(set).not.toHaveBeenCalled();
  expect(host.textContent).toContain('trong bộ nhớ'); expect(host.textContent).toContain('không thay đổi kết nối ví');
});
it.each(['', '{', 'null', '{}', '[null]', '{"version":2}',
  JSON.stringify([{...MOCK_PROJECTS[0], milestones: null}])])('preserves invalid project raw through actions/remount: %j', async raw => {
  localStorage.setItem('trustlaunch_projects', raw);
  const set = vi.spyOn(window.localStorage, 'setItem'); await render();
  const before = projects.projects[0].totalRaisedUSDC;
  await act(async () => projects.contributeToProject('opentrace', 25, wallet.wallet.address));
  expect(projects.projects[0].totalRaisedUSDC).toBe(before + 25);
  expect(localStorage.getItem('trustlaunch_projects')).toBe(raw);
  expect(set.mock.calls.filter(([k]) => k === 'trustlaunch_projects')).toHaveLength(0);
  expect(host.textContent).toContain('dữ liệu gốc được giữ nguyên');
  await act(async () => root.unmount()); root = createRoot(host); await render();
  expect(projects.projects[0].totalRaisedUSDC).toBe(before);
  expect(localStorage.getItem('trustlaunch_projects')).toBe(raw);
});
it('keeps valid bytes on mount, empty datasets, and repaired data on a later mount', async () => {
  const raw = ' \n'+JSON.stringify(MOCK_PROJECTS)+'\n'; localStorage.setItem('trustlaunch_projects', raw);
  localStorage.setItem('trustlaunch_votes', '[]'); await render();
  expect(localStorage.getItem('trustlaunch_projects')).toBe(raw); expect(projects.userVotes).toEqual([]);
  await act(async () => root.unmount());
  const repair = structuredClone(MOCK_PROJECTS); repair[0].title = 'Recovered';
  localStorage.setItem('trustlaunch_projects', JSON.stringify(repair)); root = createRoot(host); await render();
  expect(projects.projects[0].title).toBe('Recovered');
});
it('quota locks only the failed key, without repeated writes on actions or StrictMode', async () => {
  await render(); const raw = localStorage.getItem('trustlaunch_wallet'), storage = window.localStorage;
  const original = storage.setItem.bind(storage);
  const set = vi.spyOn(storage, 'setItem').mockImplementation((key, value) => {
    if (key === 'trustlaunch_wallet') throw new DOMException('full', 'QuotaExceededError'); original(key, value);
  });
  await act(async () => wallet.claimFaucetUSDC()); await act(async () => wallet.claimFaucetUSDC()); await render();
  expect(wallet.wallet.balanceUSDC).toBe(7000); expect(localStorage.getItem('trustlaunch_wallet')).toBe(raw);
  expect(set.mock.calls.filter(([key]) => key === 'trustlaunch_wallet')).toHaveLength(1);
  await act(async () => projects.contributeToProject('opentrace', 10, wallet.wallet.address));
  expect(JSON.parse(localStorage.getItem('trustlaunch_projects')!)[0].totalRaisedUSDC).toBe(projects.projects[0].totalRaisedUSDC);
  expect(host.textContent).toContain('Không thể lưu');
});
it('protects external-tab bytes and never auto-unlocks a changed key', async () => {
  await render(); const raw = '{"future":true}'; localStorage.setItem('trustlaunch_wallet', raw);
  const set = vi.spyOn(window.localStorage, 'setItem'); await act(async () => wallet.claimFaucetUSDC());
  expect(localStorage.getItem('trustlaunch_wallet')).toBe(raw); expect(host.textContent).toContain('tab khác');
  localStorage.setItem('trustlaunch_wallet', JSON.stringify(wallet.wallet)); set.mockClear();
  await act(async () => wallet.claimFaucetUSDC());
  expect(set.mock.calls.filter(([key]) => key === 'trustlaunch_wallet')).toHaveLength(0);
});
it('retains wallet methods, precision and normal durable reload behavior', async () => {
  await render(); await act(async () => wallet.disconnectWallet()); expect(wallet.wallet.isConnected).toBe(false);
  await act(async () => wallet.connectWallet()); expect(wallet.wallet.isConnected).toBe(true);
  await act(async () => wallet.switchNetwork('Custom')); expect(wallet.wallet.isCorrectNetwork).toBe(false);
  await act(async () => wallet.toggleNetworkDemo()); expect(wallet.wallet.network).toBe('Sepolia');
  await act(async () => wallet.claimFaucetUSDC(0.000001)); expect(wallet.wallet.balanceUSDC).toBe(5000.000001);
  await act(async () => {expect(wallet.deductUSDC(25)).toBe(true);}); expect(wallet.wallet.balanceUSDC).toBe(4975.000001);
  await act(async () => {expect(wallet.deductUSDC(1e6)).toBe(false);});
  await act(async () => wallet.refundUSDC(10)); await act(async () => wallet.addUSDC(5));
  expect(wallet.wallet.balanceUSDC).toBe(4990.000001); checkShapes();
  const bytes = saved(); await act(async () => root.unmount()); root = createRoot(host); await render();
  expect(wallet.wallet.balanceUSDC).toBe(4990.000001); expect(saved()).toEqual(bytes);
});
it('retains all project mutator bodies and persists their nested outputs without coercion', async () => {
  let clock = 1791810000000; vi.spyOn(Date, 'now').mockImplementation(() => ++clock); vi.spyOn(Math, 'random').mockReturnValue(0.5);
  await render(); const original = projects.projects[0], mid = original.milestones[1].id;
  await act(async () => {expect(projects.contributeToProject(original.id, 100.000001, wallet.wallet.address).success).toBe(true);});
  expect(projects.projects[0].totalRaisedUSDC).toBe(original.totalRaisedUSDC + 100.000001); checkShapes();
  await act(async () => projects.submitMilestoneProof(original.id, mid, 'Proof', [{label: 'Report', url: 'https://example.com'}])); checkShapes();
  await act(async () => projects.openMilestoneVoting(original.id, mid)); checkShapes();
  const previousVote = projects.userVotes.find(v => v.projectId === original.id && v.milestoneId === mid);
  await act(async () => projects.voteMilestone(original.id, mid, 'APPROVE', wallet.wallet.address, 42.000001));
  expect(projects.projects[0].milestones[1].voting?.votesFor).toBe(Math.max(0, -(previousVote?.choice === 'APPROVE' ? previousVote.votingWeightUSDC : 0) + 42.000001)); checkShapes();
  await act(async () => projects.voteMilestone(original.id, mid, 'REJECT', wallet.wallet.address, 10));
  expect(projects.projects[0].milestones[1].voting?.votesFor).toBe(0);
  expect(projects.projects[0].milestones[1].voting?.votesAgainst).toBe(10); checkShapes();
  const beforeRelease = projects.projects[0]; await act(async () => projects.releaseMilestoneFunds(original.id, mid));
  expect(projects.projects[0].totalReleasedUSDC).toBe(beforeRelease.totalReleasedUSDC + Math.min(beforeRelease.escrowBalanceUSDC, beforeRelease.milestones[1].amountUSDC)); checkShapes();
  const beforeEnd = projects.projects[0]; await act(async () => projects.terminateProject(original.id, 'Test'));
  expect(projects.projects[0].userRefundableUSDC).toBe(beforeEnd.userContributionUSDC ? Math.round(beforeEnd.userContributionUSDC * (beforeEnd.escrowBalanceUSDC / Math.max(1, beforeEnd.totalRaisedUSDC))) : 0); checkShapes();
  await act(async () => projects.claimRefund(original.id, wallet.wallet.address));
  expect(projects.projects[0].userRefundableUSDC).toBe(0); expect(projects.userRefunds.filter(r => r.projectId === original.id).every(r => r.status === 'CLAIMED')).toBe(true); checkShapes();
  const {id: _id, contractAddress: _address, totalRaisedUSDC: _raised, totalReleasedUSDC: _released,
    escrowBalanceUSDC: _escrow, contributorsCount: _contributors, daysRemaining: _days, documents: _docs, activities: _activities, ...newData} = original;
  let created = ''; await act(async () => {created = projects.createProject({...newData, title: 'New R1 project'}).id;});
  expect(projects.projects[0].id).toBe(created); checkShapes();
  const bytes = saved(); await act(async () => root.unmount()); root = createRoot(host); await render();
  expect(saved()).toEqual(bytes); checkShapes();
  expect(isPersistedProjects(JSON.parse(localStorage.getItem('trustlaunch_projects')!))).toBe(true);
});
it('fallback mutations do not mutate checked-in default fixtures', async () => {
  const snapshots = [MOCK_PROJECTS, MOCK_USER_VOTES, MOCK_USER_REFUNDS, MOCK_GLOBAL_ACTIVITIES].map(v => JSON.stringify(v));
  localStorage.setItem('trustlaunch_projects', 'null'); await render();
  await act(async () => projects.contributeToProject('opentrace', 100, wallet.wallet.address));
  expect([MOCK_PROJECTS, MOCK_USER_VOTES, MOCK_USER_REFUNDS, MOCK_GLOBAL_ACTIVITIES].map(v => JSON.stringify(v))).toEqual(snapshots);
});

it('standalone layout notice does not require mock providers', async () => {
  await act(async () => root.render(<MemoryRouter><DemoPersistenceNotice/></MemoryRouter>));
  expect(host.textContent).toBe('');
});
