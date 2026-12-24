// @vitest-environment happy-dom
import React, {act, createContext, StrictMode} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter, Route, Routes, useNavigate, useParams, type NavigateFunction} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {zeroAddress, zeroHash, type Address, type Hash} from 'viem';
import type {HistoricalSnapshot} from '../../blockchain/historicalSnapshot';
import type {RegistryGateway, RegistryProject} from '../../blockchain/registryGateway';
import type {ProjectReviewSnapshot} from '../../blockchain/reviewModel';
import type {OnchainSnapshot} from '../../blockchain/types';
import {activeReviewFixture, creator, projectId, reviewConfig} from '../../blockchain/reviewFixtures.test-support';
import {writeCachedProject} from '../../blockchain/readCache';
import {SepoliaProjectPage} from './SepoliaProjectPage';

// Exercise real sibling reconciliation and the real reviewer panel's deferred
// read/state transitions. Only external data and unrelated children are mocked. Escrow callbacks publish
// a real snapshot shape so the checkpoint shared-block authorization remains active.
type ReviewerState = ReturnType<typeof import('../../features/reviewer/useReviewerAccount').useReviewerAccount>;
const Session = createContext<ReviewerState | undefined>(undefined);
const mocks = vi.hoisted(() => ({registry: undefined as unknown as RegistryGateway,
  historical: vi.fn(), readReview: vi.fn(), execute: vi.fn(), connect: vi.fn(), refresh: vi.fn()}));
vi.mock('../../blockchain/config', async original => ({
  ...await original<typeof import('../../blockchain/config')>(),
  readRegistryConfig: () => reviewConfig, readReviewerConfig: () => reviewConfig,
}));
vi.mock('../../blockchain/registryGateway', () => ({RegistryGateway: class {constructor() {return mocks.registry;}}}));
vi.mock('../../blockchain/reviewerGateway', () => ({ReviewerGateway: class {config = reviewConfig;}}));
vi.mock('../../blockchain/historicalSnapshot', () => ({loadHistoricalSnapshot: mocks.historical}));
vi.mock('../../blockchain/reviewGateway', () => ({readProjectReviewForPreflight: mocks.readReview, readProposalCloseHistory: async () => ({}), readProjectReview: mocks.readReview, readProjectReviewForDisplay: (gateway: unknown, id: unknown, account: unknown, _escrow: unknown, snapshot: {blockNumber: bigint}) => mocks.readReview(gateway, id, account, snapshot.blockNumber)}));
vi.mock('../../features/reviewer/useReviewerAccount', () => ({useReviewerAccount: () => React.useContext(Session)!}));
vi.mock('./HistoricalActivity', () => ({HistoricalActivity: ({projectId: id}: {projectId: string}) =>
  <section data-testid="historical-activity" data-project={id}>Historical indexed activity</section>}));
vi.mock('./HistoricalProject', () => ({HistoricalProject: ({snapshot, projectId: id, liveAvailable}: {
  snapshot: HistoricalSnapshot; projectId: string; liveAvailable: boolean;
}) => snapshot.projects.some(p => p.record.projectId === id)
  ? <section data-testid="historical-project" data-project={id} data-live={String(liveAvailable)}>Historical indexed snapshot · display only</section>
  : null}));
vi.mock('../../features/reviewer/ReviewerHistoryPanel', () => ({ReviewerHistoryPanel: ({projectId: id}: {projectId: string}) =>
  <section data-testid="financial-history" data-project={id}>Canonical project financial history</section>}));
vi.mock('../SepoliaEscrowPage/SepoliaEscrowPage', () => ({SepoliaEscrowPage: ({registryVerified, onSnapshotReady, refreshVersion}: {
  registryVerified: boolean; onSnapshotReady: (snapshot: OnchainSnapshot) => void; refreshVersion: number;
}) => {
  const {projectId: id} = useParams();
  const snapshot = escrowSnapshots.get(id!);
  React.useEffect(() => {if (snapshot) onSnapshotReady(snapshot);}, [onSnapshotReady, snapshot, registryVerified, refreshVersion]);
  return <section data-testid="escrow" data-verified={String(registryVerified)}/>;
}}));

type Deferred<T> = {promise: Promise<T>; resolve: (value: T) => void};
function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  return {promise: new Promise<T>(done => {resolve = done;}), resolve: value => resolve(value)};
}
const otherId = `0x${'a'.repeat(64)}` as Hash;
const project = (id: Hash = projectId): RegistryProject => ({projectId: id, creator,
  escrow: `0x${'8'.repeat(40)}`, slugHash: `0x${'6'.repeat(64)}`, metadataHash: `0x${'7'.repeat(64)}`,
  metadataURI: 'ipfs://metadata', snapshotBlock: 100n});
const review = (id: Hash = projectId, account?: Address): ProjectReviewSnapshot => {
  const value = activeReviewFixture();
  return {...value, projectId: id, account: account ? {...value.account!, account} : undefined};
};
let root: Root, navigate: NavigateFunction, account: ReviewerState;
let history: Deferred<HistoricalSnapshot>;
let registryReads: {id: Hash; deferred: Deferred<RegistryProject>}[];
let reviewReads: Map<string, Deferred<ProjectReviewSnapshot>>;
let escrowSnapshots: Map<string, OnchainSnapshot>;
let consoleError: ReturnType<typeof vi.spyOn>;
const reviewerAddress = activeReviewFixture().account!.account;
function session(address?: Address, detectedChainId = 11155111): ReviewerState {
  return {wallet: address ? {account: address, expectedChainId: 11155111, detectedChainId,
    connected: true, providerLabel: 'Read-only test provider', providerSource: 'test', candidateCount: 1} : undefined,
  snapshot: address ? {...activeReviewFixture().account!, account: address} : undefined,
  loading: false, stale: false, busy: false, error: '', diagnostic: '', notice: '', updating: false, tx: {phase: 'idle'},
  history: [], blocked: detectedChainId !== 11155111, execute: mocks.execute, connect: mocks.connect,
  refresh: mocks.refresh, recheck: vi.fn(async () => {})};
}
const readKey = (id: Hash, address?: Address) => `${id}:${address ?? 'public'}`;
function reviewRead(id: Hash = projectId, address = account.wallet?.account) {
  const key = readKey(id, address);
  let item = reviewReads.get(key);
  if (!item) {item = deferred<ProjectReviewSnapshot>(); reviewReads.set(key, item);}
  return item;
}
function escrowSnapshot(): OnchainSnapshot {
  const s = activeReviewFixture();
  return {blockNumber: s.blockNumber, blockTimestamp: s.timestamp, creator,
    reviewer: reviewConfig.coordinatorAddress, fundingToken: reviewConfig.mockUSDCAddress,
    fundingGoal: 1_000_000n, fundingDeadline: s.timestamp + 10_000n, reviewPeriod: 172_800n, retryPeriod: 172_800n,
    projectState: s.projectState, currentMilestoneId: s.currentMilestone, totalContributed: 1_000_000n,
    totalReleaseCredited: 0n, creatorWithdrawable: 0n, totalCreatorWithdrawn: 0n, remainingRefundPool: 0n, totalRefunded: 0n,
    milestones: [{...s.milestone, allocation: 1_000_000n, submissionDeadline: s.timestamp + 10_000n, retryDeadline: 0n}],
    account: reviewerAddress, accountEthBalance: 1n, accountTokenBalance: 1n, accountAllowance: 0n,
    accountContribution: 0n, accountRefundClaimed: false};
}
function Navigation() {navigate = useNavigate(); return null;}
async function render() {
  await act(async () => {root.render(<StrictMode><Session.Provider value={account}>
    <MemoryRouter initialEntries={[`/sepolia/projects/${projectId}`]}><Navigation/><Routes>
      <Route path="/sepolia/projects/:projectId" element={<SepoliaProjectPage/>}/>
    </Routes></MemoryRouter>
  </Session.Provider></StrictMode>);});
}
const panel = () => document.querySelector<HTMLElement>('#review')!;
function onePanel() {
  expect(document.querySelectorAll('#review')).toHaveLength(1);
  expect([...document.querySelectorAll('h2')].filter(node => node.textContent === 'Đánh giá milestone')).toHaveLength(1);
}
function ready(id: Hash = projectId, address = account.wallet?.account) {
  onePanel();
  expect(panel().textContent).not.toContain('Đang đọc trạng thái đánh giá');
  expect(panel().textContent).toContain('Đã chấp nhận lời mời · chưa quyết định milestone.');
  expect(panel().textContent).toContain('Đang khóa 100 mUSDC');
  expect(panel().textContent).toContain(id);
  if (address === reviewerAddress) expect(panel().textContent).toContain('Chấp thuận xác nhận bằng chứng đáp ứng tiêu chí');
}
async function verify(id: Hash = projectId) {
  const pending = [...registryReads].reverse().find(item => item.id === id)!;
  await act(async () => {pending.deferred.resolve(project(id));});
}
async function settleReview(id: Hash = projectId, address = account.wallet?.account) {
  await act(async () => {reviewRead(id, address).resolve(review(id, address));});
}
async function click(text: string) {
  const control = [...document.querySelectorAll('button')].find(node => node.textContent === text)!;
  expect(control).toBeDefined();
  await act(async () => {control.click();});
}
async function enterReason(value: string) {
  const area = panel().querySelector('textarea')!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(area, value);
    area.dispatchEvent(new Event('input', {bubbles: true}));
  });
}
function noKeyWarnings() {
  expect(consoleError.mock.calls.filter((args: unknown[]) => args.join(' ').includes('same key'))).toHaveLength(0);
}
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  vi.clearAllMocks(); sessionStorage.clear(); localStorage.clear();
  history = deferred<HistoricalSnapshot>(); registryReads = []; reviewReads = new Map();
  escrowSnapshots = new Map([projectId, otherId].map(id => [id, escrowSnapshot()]));
  mocks.historical.mockReturnValue(history.promise);
  mocks.registry = {readProject: vi.fn((id: Hash) => {
    const item = deferred<RegistryProject>(); registryReads.push({id, deferred: item}); return item.promise;
  }), readVerifiedMetadata: vi.fn(async () => ({title: 'Live project', description: '', milestones: []}))} as unknown as RegistryGateway;
  mocks.readReview.mockImplementation((_gateway: unknown, id: Hash, address?: Address) => reviewRead(id, address).promise);
  account = session(reviewerAddress);
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById('root')!);
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(async () => {
  await act(async () => {root.unmount();});
  expect(mocks.execute).not.toHaveBeenCalled(); expect(mocks.connect).not.toHaveBeenCalled();
  consoleError.mockRestore(); document.body.innerHTML = '';
});

describe('project reviewer identity during Registry hydration', () => {
  it('keeps distinct historical activity and canonical history without orphaning a pending reviewer panel', async () => {
    writeCachedProject(reviewConfig, project()); await render();
    onePanel(); expect(document.querySelector('[data-testid="historical-activity"]')).not.toBeNull();
    expect(panel().textContent).toContain('Đang đồng bộ đánh giá với trạng thái escrow');
    await verify(); await settleReview();
    ready(); expect(document.querySelectorAll('[data-testid="historical-activity"]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-testid="financial-history"]')).toHaveLength(1);
    noKeyWarnings();
  });

  it('keeps one reviewer through a cold Registry read and canonical history insertion', async () => {
    await render(); onePanel();
    expect(panel().textContent).toContain('Đang đồng bộ đánh giá với trạng thái escrow');
    expect(mocks.readReview).not.toHaveBeenCalled();
    expect(document.querySelector('[aria-label="Đang tải bố cục dự án"]')).not.toBeNull();
    await verify(); await settleReview(); ready(); noKeyWarnings();
  });

  it('keeps archived values explicitly historical beside one verified live reviewer', async () => {
    await render();
    await act(async () => {history.resolve({projects: [{record: project()}]} as HistoricalSnapshot);});
    expect(document.querySelector('[data-testid="historical-project"]')).not.toBeNull();
    expect(document.querySelector('[data-testid="historical-activity"]')).not.toBeNull();
    await verify(); await settleReview(); ready();
    expect(document.querySelector('[data-testid="historical-project"]')?.getAttribute('data-live')).toBe('true'); noKeyWarnings();
  });

  it('retains the same reviewer instance and decision guidance when verification completes', async () => {
    writeCachedProject(reviewConfig, project()); await render(); await settleReview();
    const existing = panel();
    expect(existing.querySelector('textarea')).toBeNull();
    await verify(); ready();
    expect(panel()).toBe(existing);
    expect(panel().textContent).toContain('Lý do quyết định (không ghi lên blockchain)');
    expect(panel().querySelector('textarea')?.disabled).toBe(false); noKeyWarnings();
  });

  it('retains one panel and the typed rationale while the shared state is read again', async () => {
    writeCachedProject(reviewConfig, project()); await render(); await verify(); await settleReview();
    await enterReason('Evidence checked; keep this review rationale.');
    const existing = panel();
    expect(existing.querySelector('textarea')?.value).toBe('Evidence checked; keep this review rationale.');
    for (let iteration = 0; iteration < 2; iteration++) {
      await click('Cập nhật dự án'); onePanel();
      expect(panel()).toBe(existing); expect(panel().querySelector('textarea')?.disabled).toBe(false);
      expect(panel().querySelector('textarea')?.value).toBe('Evidence checked; keep this review rationale.');
      expect(panel().textContent).toContain('Đang cập nhật, chờ vài giây');
      await verify(); ready(); expect(panel()).toBe(existing);
      expect(panel().querySelector('textarea')?.value).toBe('Evidence checked; keep this review rationale.');
    }
    noKeyWarnings();
  });

  it('resets reviewer identity on project navigation and ignores a late previous read', async () => {
    writeCachedProject(reviewConfig, project()); writeCachedProject(reviewConfig, project(otherId));
    await render(); await verify();
    const previous = panel();
    await act(async () => {navigate(`/sepolia/projects/${otherId}`);}); onePanel();
    expect(panel()).not.toBe(previous);
    await settleReview(projectId); onePanel();
    expect(panel().textContent).not.toContain('Đã chấp nhận lời mời');
    await verify(otherId); await settleReview(otherId); ready(otherId); noKeyWarnings();
  });

  it('retains one parent panel across reviewer/Creator account changes and clears old rationale', async () => {
    writeCachedProject(reviewConfig, project()); await render(); await verify(); await settleReview();
    await enterReason('Old account rationale'); const existing = panel();
    account = session(creator); await render(); await verify(); await settleReview(projectId, creator);
    onePanel(); expect(panel()).toBe(existing); expect(panel().querySelector('textarea')).toBeNull();
    expect(panel().textContent).toContain('Chỉ đọc — thao tác dành cho reviewer hiện tại');
    account = session(reviewerAddress); await render(); await verify(); await settleReview(); ready();
    expect(panel().querySelector('textarea')?.value).toBe(''); noKeyWarnings();
  });

  it('keeps public and wrong-network reads usable with actions gated until recovery', async () => {
    account = session(); writeCachedProject(reviewConfig, project()); await render(); await verify(); await settleReview(); ready();
    const existing = panel(); expect(panel().querySelector('textarea')).toBeNull();
    account = session(reviewerAddress, 1); await render(); await verify(); await settleReview(); ready();
    expect(panel()).toBe(existing);
    for (const label of ['Duyệt milestone', 'Từ chối']) expect([...panel().querySelectorAll('button')].find(b => b.textContent?.includes(label))?.disabled).toBe(true);
    account = session(reviewerAddress); await render(); await verify(); await settleReview(); ready();
    expect(panel().querySelector('textarea')?.disabled).toBe(false); noKeyWarnings();
  });

  it('shows an explicit no-reviewer empty state without a stale loading panel', async () => {
    writeCachedProject(reviewConfig, project()); await render(); await verify();
    const empty = review(projectId, reviewerAddress);
    empty.review.state = 0; empty.review.assignedReviewer = zeroAddress;
    empty.proposal.exists = false; empty.proposal.open = false;
    empty.project.openReview = zeroHash; empty.project.openProposal = zeroHash;
    empty.lock = [zeroAddress, zeroAddress, 0, false];
    await act(async () => {reviewRead().resolve(empty);});
    onePanel(); expect(panel().textContent).not.toContain('Đang đọc trạng thái đánh giá');
    expect(panel().textContent).toContain('Chưa có lời mời · đánh giá chưa bắt đầu');
    expect(panel().textContent).toContain('Chưa có reviewer đang hoạt động.');
    expect(panel().querySelector('[aria-label="Đánh giá milestone"]')).toBeNull(); noKeyWarnings();
  });

  it('renders a completed archived project with settled reviewer status and no decision actions', async () => {
    await render();
    await act(async () => {history.resolve({projects: [{record: project(), state: {projectState: 3}}]} as HistoricalSnapshot);});
    expect(document.querySelector('[data-testid="historical-project"]')).not.toBeNull();
    const completed = review(projectId, reviewerAddress);
    completed.review.state = 2; completed.currentReviewState = 2;
    completed.projectState = 3; completed.milestone.state = 5;
    const completedEscrow = escrowSnapshots.get(projectId)!;
    escrowSnapshots.set(projectId, {...completedEscrow, projectState: 3, milestones: [{...completedEscrow.milestones[0], state: 5}]});
    completed.project.closed = true; completed.project.openReview = zeroHash;
    completed.lock = [reviewerAddress, creator, 2, false];
    await verify(); await act(async () => {reviewRead().resolve(completed);});
    onePanel(); expect(panel().textContent).not.toContain('Đang đọc trạng thái đánh giá');
    expect(panel().textContent).toContain('Đã chấp nhận milestone');
    expect(panel().textContent).toContain('Tài sản bảo đảm đã được giải phóng.');
    expect(panel().querySelector('textarea')).toBeNull();
    expect(document.querySelector('[data-testid="historical-project"]')?.getAttribute('data-live')).toBe('true'); noKeyWarnings();
  });

  it('reconstructs one reviewer panel on full parent unmount and cached reload', async () => {
    await render(); await verify(); await settleReview(); ready();
    const previous = panel();
    await act(async () => {root.unmount();});
    expect(document.contains(previous)).toBe(false);
    document.body.innerHTML = '<div id="root"></div>';
    root = createRoot(document.getElementById('root')!);
    await render(); onePanel();
    expect(panel()).not.toBe(previous);
    expect(document.querySelector('[data-testid="historical-activity"]')).not.toBeNull();
    await verify(); ready();
    expect(document.querySelectorAll('[data-testid="financial-history"]')).toHaveLength(1); noKeyWarnings();
  });

});


it.each([
  ['0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38', 'Chương trình tài trợ nghiên cứu', 'D2'],
  ['0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840', 'Quỹ đổi mới cộng đồng', 'D2-M'],
])('keeps %s display headings separate from verified raw metadata and route identity', async (id, title, fixture) => {
  const canonical = {version: 1 as const, title: 'Original fixture title', description: 'Canonical metadata description.', milestones: [{criteria: 'Canonical criterion'}]};
  vi.mocked(mocks.registry.readVerifiedMetadata).mockResolvedValue(canonical);
  escrowSnapshots.set(id, escrowSnapshot());
  await render();
  await act(async () => {navigate(`/sepolia/projects/${id}?from=explore`);});
  await verify(id as Hash);
  expect(document.querySelector('h1')?.textContent).toContain(title);
  expect(document.querySelector('.project-description')?.textContent).not.toContain(canonical.description);
  expect(document.querySelector('.project-description')?.textContent).toContain('Metadata gốc và tiêu chí milestone khớp hash on-chain.');
  expect(document.querySelector('.project-description')?.textContent).toContain('Canonical criterion');
  const technical = document.querySelector<HTMLDetailsElement>('.project-technical-details')!;
  expect(technical.open).toBe(false);
  for (const value of [fixture, canonical.title, canonical.description, id, project(id as Hash).metadataHash, project(id as Hash).escrow]) expect(technical.textContent).toContain(value);
  expect(mocks.registry.readProject).toHaveBeenCalledWith(id);
  expect(mocks.registry.readVerifiedMetadata).toHaveBeenCalledWith(project(id as Hash));
  expect(canonical.description).toBe('Canonical metadata description.');
});
