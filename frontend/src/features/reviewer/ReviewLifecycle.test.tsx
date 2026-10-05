// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {zeroHash, type Address} from 'viem';
import {ProjectReviewerPanel} from './ProjectReviewerPanel';
import {ReviewerInvitations} from './ReviewerInvitations';
import {ReviewerStakeForm} from './ReviewerStakingCards';
import {useReviewerAccount} from './useReviewerAccount';
import {ReviewerGateway} from '../../blockchain/reviewerGateway';
import {creator, projectId, proposalFixture, reviewConfig, reviewFixture} from '../../blockchain/reviewFixtures.test-support';
import type {ReviewerAction} from '../../blockchain/reviewerModel';
import type {ProjectReviewSnapshot} from '../../blockchain/reviewModel';
import type {TransactionUpdate} from '../../blockchain/types';
const mocks = vi.hoisted(() => ({read: vi.fn(), readProject: vi.fn(), discover: vi.fn(), execute: vi.fn(), recheck: vi.fn(), account: undefined as string | undefined, chain: 11155111, change: undefined as (() => void) | undefined}));
vi.mock('../../blockchain/config', async original => ({...await original<typeof import('../../blockchain/config')>(), readReviewerConfig: () => reviewConfig}));
vi.mock('../../blockchain/reviewerGateway', () => ({ReviewerGateway: class {config = reviewConfig; read = mocks.read; execute = mocks.execute; recheck = mocks.recheck;}}));
vi.mock('../../blockchain/reviewGateway', () => ({readProjectReview: mocks.readProject}));
vi.mock('../../blockchain/reviewDiscovery', () => ({discoverInvitations: mocks.discover}));
vi.mock('../../blockchain/walletProvider', () => ({selectWalletProvider: vi.fn(async () => ({provider: {}, label: 'Test wallet'})), inspectProvider: vi.fn(async () => ({account: mocks.account, detectedChainId: mocks.chain})), watchProviderChanges: (_p: unknown, cb: () => void) => {mocks.change = cb; return () => {};}, walletRequestWithTimeout: (p: unknown) => p}));
let root: Root, s: ProjectReviewSnapshot; const hash = `0x${'f'.repeat(64)}` as const;
const body = () => document.body.textContent!;
const button = (text: string) => [...document.querySelectorAll('button')].find(node => node.textContent!.includes(text))!;
const click = async (text: string) => {await act(async () => button(text).click());};
const input = async (id: string, value: string) => {const node = document.getElementById(id) as HTMLInputElement; await act(async () => {Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(node, value); node.dispatchEvent(new Event('input', {bubbles: true}));});};
const gateway = new ReviewerGateway(reviewConfig);
function DashboardHarness() {const state = useReviewerAccount(gateway); return <><ReviewerInvitations gateway={gateway} state={state}/>{state.snapshot && <ReviewerStakeForm snapshot={state.snapshot} blocked={state.blocked} execute={state.execute}/>}</>;}
const mount = async (dashboard = false) => {await act(async () => root.render(<MemoryRouter>{dashboard ? <DashboardHarness/> : <ProjectReviewerPanel projectId={projectId}/>}</MemoryRouter>));};
beforeEach(() => {
  vi.clearAllMocks(); s = reviewFixture(); mocks.account = s.account!.account; mocks.chain = 11155111;
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);
  mocks.read.mockImplementation(async (account: Address) => ({...s.account!, account}));
  mocks.readProject.mockImplementation(async (_g: unknown, _id: unknown, account?: Address) => ({...s, account: account ? {...s.account!, account} : undefined}));
  mocks.discover.mockImplementation(async (_g: unknown, account: Address) => ({cursor: {next: 101n, through: 100n, candidates: [s.projectId], account}, complete: true, total: 1, page: 0, cards: [{...s, account: {...s.account!, account}}]}));
  mocks.execute.mockImplementation(async (_p: unknown, _account: unknown, action: ReviewerAction, update: (u: TransactionUpdate) => void) => {
    update({phase: 'pending', hash});
    if (action.kind === 'proposeReview') {s.proposal.exists = true; s.proposal.open = true; s.project.openProposal = s.proposal.id;}
    if (action.kind === 'stake') Object.assign(s.account!, {principal: 100_000_000n, available: 100_000_000n, capacity: 1n, eligible: true});
    if (action.kind === 'acceptReview') {s.proposal.open = false; s.project.openProposal = zeroHash; s.project.openReview = s.reviewId; s.review.state = 1; s.review.assignedReviewer = s.account!.account; s.lock = [s.account!.account, creator, 1, false]; Object.assign(s.account!, {locked: 100_000_000n, active: 1n, available: 0n, capacity: 0n, eligible: false});}
    update({phase: 'confirmed', hash}); return {status: 'success', blockNumber: 100n};
  });
});
afterEach(async () => {await act(async () => root.unmount());});
it('project public readback works without a wallet and never prompts', async () => {
  mocks.account = undefined; await mount(); expect(body()).toContain('Đang chờ reviewer'); expect(body()).toContain('Hạn chấp nhận'); expect(button('Nhận đánh giá')).toBeUndefined(); expect(mocks.readProject).toHaveBeenCalledWith(expect.anything(), projectId, undefined, undefined);
});
it('creator proposal confirms and refreshes coordinator readback after receipt, retaining hash', async () => {
  s = proposalFixture(); mocks.account = creator; await mount(); await input('proposal-reviewer', s.proposal.proposedReviewer); await click('Mời reviewer'); await click('Gửi lời mời review');
  expect(mocks.execute.mock.calls[0][2].kind).toBe('proposeReview'); expect(body()).toContain(hash); expect(body()).toContain('Đang chờ reviewer'); expect(body()).toContain('Confirmed'); expect(mocks.readProject.mock.calls.length).toBeGreaterThan(1); expect(button('Mời reviewer').disabled).toBe(true);
});
it('stake using Step 1 refreshes invitation then accept readback shows bond/count/available', async () => {
  Object.assign(s.account!, {principal: 0n, locked: 0n, active: 0n, available: 0n, capacity: 0n, eligible: false, allowance: 100_000_000n}); await mount(true);
  expect(button('Nhận đánh giá').disabled).toBe(true); await input('stake-amount', '100'); await click('Stake mUSDC'); expect(button('Nhận đánh giá').disabled).toBe(false);
  await click('Nhận đánh giá'); await click('Nhận đánh giá và khóa bảo đảm'); expect(body()).toContain('Đã chấp nhận'); expect(body()).toContain('Đang khóa 100 mUSDC'); expect(body()).toContain('Stake khả dụng: 0 mUSDC'); expect(body()).toContain('Đang hoạt động: 1 / 4'); expect(mocks.discover.mock.calls.length).toBeGreaterThan(2);
});
it('account change invalidates old invitation list and ignores old asynchronous discovery', async () => {
  let resolve!: (v: unknown) => void; mocks.discover.mockImplementationOnce(() => new Promise(r => {resolve = r;})); await mount(true); const first = mocks.account;
  mocks.account = reviewConfig.registryAddress; mocks.discover.mockResolvedValue({cursor: {account: mocks.account, next: 101n, through: 100n}, cards: [], complete: true, total: 0, page: 0});
  await act(async () => mocks.change!()); expect(body()).not.toContain('Reviewer được mời');
  await act(async () => resolve({cursor: {account: first, next: 101n, through: 100n}, cards: [s], complete: true, total: 1, page: 0})); expect(body()).not.toContain('Reviewer được mời');
});
it('chain change removes prepared acceptance and discovery; manual refresh and RPC failure stay fail closed', async () => {
  await mount(true); await click('Nhận đánh giá'); mocks.chain = 1; await act(async () => mocks.change!()); expect(document.querySelector('[role="dialog"]')).toBeNull(); expect(button('Nhận đánh giá')).toBeUndefined();
  mocks.chain = 11155111; await act(async () => mocks.change!()); expect(button('Nhận đánh giá').disabled).toBe(false);
  mocks.discover.mockRejectedValue(new Error('RPC unavailable')); await click('Đọc lại lời mời'); expect(body()).toContain('Chưa đọc được lời mời'); expect(button('Nhận đánh giá').disabled).toBe(true);
});
it('account changes clear proposal input and confirmation before another account can submit', async () => {
  s = proposalFixture(); mocks.account = creator; await mount(); await input('proposal-reviewer', s.proposal.proposedReviewer); await click('Mời reviewer');
  mocks.account = reviewConfig.registryAddress; await act(async () => mocks.change!()); expect(document.querySelector('[role="dialog"]')).toBeNull(); expect(document.getElementById('proposal-reviewer')).toBeNull(); expect(mocks.execute).not.toHaveBeenCalled();
});
it('focus and visibility do not refetch project or invitations', async () => {
  await mount(true); const count = mocks.discover.mock.calls.length; await act(async () => {window.dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange'));}); expect(mocks.discover).toHaveBeenCalledTimes(count);
});
it('project read failure is explicit and manual refresh recovers without signing', async () => {
  mocks.readProject.mockRejectedValue(new Error('RPC')); await mount(); expect(body()).toContain('Chưa đọc được chain'); expect(button('Nhận đánh giá')).toBeUndefined();
  mocks.readProject.mockImplementation(async () => s); await click('Đọc lại từ chain'); expect(body()).toContain('Đang chờ reviewer'); expect(mocks.execute).not.toHaveBeenCalled();
});
it('unknown acceptance retains original sender/hash, blocks resend, and receipt recheck refreshes both ledgers', async () => {
  const {TransactionFlowError} = await import('../../blockchain/transactions');
  mocks.execute.mockImplementation(async (_p: unknown, _a: unknown, _action: unknown, update: (u: TransactionUpdate) => void) => {update({phase: 'pending', hash}); update({phase: 'confirmation_unknown', hash}); throw new TransactionFlowError('confirmation_unknown', new Error('timeout'), hash);});
  await mount(); await click('Nhận đánh giá'); await click('Nhận đánh giá và khóa bảo đảm'); expect(body()).toContain('Chưa xác định được trạng thái xác nhận'); expect(body()).toContain(hash); expect(body()).toContain(s.account!.account); expect(button('Nhận đánh giá').disabled).toBe(true); expect(body()).not.toContain('Đang khóa 100 mUSDC');
  mocks.recheck.mockImplementation(async () => {s.proposal.open = false; s.project.openProposal = zeroHash; s.project.openReview = s.reviewId; s.review.state = 1; s.review.assignedReviewer = s.account!.account; s.lock = [s.account!.account, creator, 1, false]; Object.assign(s.account!, {locked: 200_000_000n, active: 2n, available: 100_000_000n, capacity: 1n}); return {status: 'success', blockNumber: 100n};});
  await click('Kiểm tra lại giao dịch'); expect(body()).toContain('Confirmed'); expect(body()).toContain('Đang khóa 100 mUSDC'); expect(mocks.execute).toHaveBeenCalledTimes(1); expect(mocks.read.mock.calls.length).toBeGreaterThan(2);
});
it('partial discovery exposes coverage/continue and never claims an empty complete inbox; direct ID stays available', async () => {
  mocks.discover.mockResolvedValueOnce({cursor: {account: mocks.account, next: 20001n, through: 50000n, candidates: []}, cards: [], complete: false, total: 0, page: 0});
  await mount(true); expect(body()).toContain('Danh sách có thể chưa đầy đủ'); expect(body()).not.toContain('Không có lời mời trong toàn bộ phạm vi');
  await input('invitation-project-id', projectId); expect(body()).toContain('Mở dự án và đọc lời mời từ chain');
  await click('Tải tiếp danh sách'); expect(mocks.discover.mock.calls[1][2]).toMatchObject({next: 20001n}); expect(body()).toContain('Reviewer được mời');
});
it('cancel and watchdog stop a stalled discovery while leaving Step 1 staking usable', async () => {
  mocks.discover.mockImplementation(() => new Promise(() => {})); await mount(true); await click('Dừng tải'); expect(body()).toContain('Đã dừng tải'); expect(body()).not.toContain('Đang tìm lời mời'); expect(document.getElementById('stake-amount')).not.toBeNull();
  vi.useFakeTimers();
  try {await click('Đọc lại lời mời'); await act(async () => {await vi.advanceTimersByTimeAsync(30000);}); expect(body()).toContain('Đã dừng tải'); expect(body()).not.toContain('Đang tìm lời mời');}
  finally {vi.useRealTimers();}
});
it('wallet changes while pending preserve sender/hash and refresh the new observer at or after receipt', async () => {
  let settle!: (receipt: unknown) => void;
  mocks.execute.mockImplementation(async (_p: unknown, _a: unknown, _action: unknown, update: (u: TransactionUpdate) => void) => {update({phase: 'pending', hash}); const receipt = await new Promise(resolve => {settle = resolve;}); update({phase: 'confirmed', hash}); return receipt;});
  await mount(); const sender = mocks.account!; await click('Nhận đánh giá'); await click('Nhận đánh giá và khóa bảo đảm'); mocks.account = reviewConfig.registryAddress; await act(async () => mocks.change!());
  expect(body()).toContain(hash); expect(body()).toContain(`Ví gửi: ${sender}`); expect(button('Nhận đánh giá')).toBeUndefined();
  s.proposal.open = false; s.project.openProposal = zeroHash; s.project.openReview = s.reviewId; s.review.state = 1; s.review.assignedReviewer = sender as Address; s.lock = [sender as Address, creator, 1, false];
  s.account!.blockNumber = 101n;
  await act(async () => settle({status: 'success', blockNumber: 101n}));
  expect(mocks.read).toHaveBeenLastCalledWith(reviewConfig.registryAddress, 101n); expect(body()).toContain('Đã chấp nhận'); expect(body()).toContain(hash); expect(body()).toContain(`Ví gửi: ${sender}`);
});
it('an old account read watchdog cannot overwrite the refreshed wallet state', async () => {
  vi.useFakeTimers();
  try {
    mocks.read.mockImplementationOnce(() => new Promise(() => {})); await mount(); mocks.account = reviewConfig.registryAddress;
    await act(async () => mocks.change!()); expect(body()).not.toContain('Chưa đọc được chain');
    await act(async () => {await vi.advanceTimersByTimeAsync(30000);}); expect(body()).not.toContain('Chưa đọc được chain'); expect(document.querySelector('[role="alert"]')).toBeNull();
  } finally {vi.useRealTimers();}
});
it('parent Registry refresh preserves submitted hash/controller while disabling review writes', async () => {
  const {TransactionFlowError} = await import('../../blockchain/transactions');
  mocks.execute.mockImplementation(async (_p: unknown, _a: unknown, _action: unknown, update: (u: TransactionUpdate) => void) => {update({phase: 'confirmation_unknown', hash}); throw new TransactionFlowError('confirmation_unknown', new Error('timeout'), hash);});
  await mount(); await click('Nhận đánh giá'); await click('Nhận đánh giá và khóa bảo đảm');
  await act(async () => root.render(<MemoryRouter><ProjectReviewerPanel projectId={projectId} registryVerified={false}/></MemoryRouter>));
  expect(body()).toContain(hash); expect(body()).toContain('Chưa xác định được trạng thái xác nhận'); expect(button('Nhận đánh giá').disabled).toBe(true); expect(mocks.execute).toHaveBeenCalledTimes(1);
});
