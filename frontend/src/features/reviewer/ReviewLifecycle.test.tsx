// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {zeroHash, keccak256, toBytes, type Address} from 'viem';
import {ProjectReviewerPanel} from './ProjectReviewerPanel';
import {ReviewerInvitations} from './ReviewerInvitations';
import {ReviewTransaction} from './ReviewTransaction';
import {ReviewerRewardCard, CompensationCard} from './FinancialClaimCards';
import {ReviewerStakeForm} from './ReviewerStakingCards';
import {useReviewerAccount} from './useReviewerAccount';
import {ReviewerGateway} from '../../blockchain/reviewerGateway';
import {creator, projectId, proposalFixture, reviewConfig, reviewFixture, activeReviewFixture} from '../../blockchain/reviewFixtures.test-support';
import type {ReviewerAction} from '../../blockchain/reviewerModel';
import type {ProjectReviewSnapshot} from '../../blockchain/reviewModel';
import type {OnchainSnapshot, TransactionUpdate} from '../../blockchain/types';
const mocks = vi.hoisted(() => ({closeHistory: vi.fn(), metadata: vi.fn(), read: vi.fn(), readProject: vi.fn(), readDisplay: vi.fn(), discover: vi.fn(), execute: vi.fn(), recheck: vi.fn(), account: undefined as string | undefined, chain: 11155111, change: undefined as (() => void) | undefined}));
vi.mock('../../blockchain/registry', async original => ({...await original<typeof import('../../blockchain/registry')>(), fetchVerifiedProjectMetadata: mocks.metadata}));
vi.mock('../../blockchain/config', async original => ({...await original<typeof import('../../blockchain/config')>(), readReviewerConfig: () => reviewConfig}));
vi.mock('../../blockchain/reviewerGateway', () => ({ReviewerGateway: class {config = reviewConfig; read = mocks.read; readForDisplay = mocks.read; execute = mocks.execute; recheck = mocks.recheck;}}));
vi.mock('../../blockchain/reviewGateway', () => ({readProjectReviewForPreflight: mocks.readProject, readProposalCloseHistory: mocks.closeHistory, readProjectReview: mocks.readProject, readProjectReviewForDisplay: mocks.readDisplay}));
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
  vi.clearAllMocks(); mocks.closeHistory.mockResolvedValue({}); s = reviewFixture(); mocks.account = s.account!.account; mocks.chain = 11155111;
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);
  mocks.read.mockImplementation(async (account: Address) => ({...s.account!, account}));
  mocks.readProject.mockImplementation(async (_g: unknown, _id: unknown, account?: Address) => ({...s, account: account ? {...s.account!, account} : undefined}));
  mocks.readDisplay.mockImplementation((...args: unknown[]) => mocks.readProject(...args));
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
it('same-block account reads retain the project base; a newer receipt/head requests a refresh', async () => {
  const snapshot = {blockNumber: 100n, projectState: s.projectState, currentMilestoneId: s.currentMilestone,
    milestones: [s.milestone]} as unknown as OnchainSnapshot;
  const refresh = vi.fn();
  await act(async () => root.render(<MemoryRouter><ProjectReviewerPanel projectId={projectId} escrowAddress={s.escrow}
    currentSnapshot={snapshot} currentStateVerified={true} onRefresh={refresh}/></MemoryRouter>));
  expect(refresh).not.toHaveBeenCalled(); expect(mocks.readDisplay).toHaveBeenCalled();
  mocks.account = creator; await act(async () => mocks.change?.());
  expect(refresh).not.toHaveBeenCalled();
  s.account!.blockNumber = 101n; await act(async () => mocks.change?.());
  expect(refresh).toHaveBeenCalledTimes(1);
  await act(async () => root.render(<MemoryRouter><ProjectReviewerPanel projectId={projectId} escrowAddress={s.escrow}
    currentSnapshot={{...snapshot}} currentStateVerified={true} onRefresh={refresh}/></MemoryRouter>));
  expect(refresh).toHaveBeenCalledTimes(1);
});
it('project public readback works without a wallet and never prompts', async () => {
  mocks.account = undefined; await mount(); expect(body()).toContain('Đang chờ reviewer'); expect(body()).toContain('Hạn chấp nhận'); expect(button('Nhận đánh giá')).toBeUndefined(); expect(mocks.readProject).toHaveBeenCalledWith(expect.anything(), projectId, undefined, undefined);
});
it('creator proposal confirms and refreshes coordinator readback after receipt, retaining hash', async () => {
  s = proposalFixture(); mocks.account = creator; await mount(); await input('proposal-reviewer', s.proposal.proposedReviewer); await click('Mời reviewer'); await click('Gửi lời mời đánh giá');
  expect(mocks.execute.mock.calls[0][2].kind).toBe('proposeReview'); expect(body()).toContain(hash); expect(body()).toContain('Đang chờ reviewer'); expect(body()).toContain('Đã xác nhận'); expect(mocks.readProject.mock.calls.length).toBeGreaterThan(1); expect(button('Mời reviewer').disabled).toBe(true);
});
it('stake using Step 1 refreshes invitation then accept readback shows bond/count/available', async () => {
  Object.assign(s.account!, {principal: 0n, locked: 0n, active: 0n, available: 0n, capacity: 0n, eligible: false, allowance: 100_000_000n}); await mount(true);
  expect(button('Nhận đánh giá').disabled).toBe(true); await input('stake-amount', '100'); await click('Stake mUSDC'); expect(mocks.execute).not.toHaveBeenCalled(); await click('Tiếp tục đến ví'); expect(button('Nhận đánh giá').disabled).toBe(false);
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
it('focus and visibility refresh discovery without signing', async () => {
  await mount(true); const count = mocks.discover.mock.calls.length; await act(async () => {window.dispatchEvent(new Event('focus')); document.dispatchEvent(new Event('visibilitychange'));}); expect(mocks.discover.mock.calls.length).toBeGreaterThan(count); expect(mocks.execute).not.toHaveBeenCalled();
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
  await click('Kiểm tra lại giao dịch'); expect(body()).toContain('Đã xác nhận'); expect(body()).toContain('Đang khóa 100 mUSDC'); expect(mocks.execute).toHaveBeenCalledTimes(1); expect(mocks.read.mock.calls.length).toBeGreaterThan(2);
});
it('automatically continues beyond the first window without manual Project ID input', async () => {
  mocks.discover.mockResolvedValueOnce({cursor: {account: mocks.account, next: 20001n, through: 50000n, candidates: []}, cards: [], complete: false, total: 0, page: 0});
  await mount(true); expect(mocks.discover.mock.calls[1][2]).toMatchObject({next: 20001n}); expect(body()).toContain('Reviewer được mời');
  expect((document.getElementById('invitation-project-id') as HTMLInputElement).value).toBe('');
  await input('invitation-project-id', projectId); expect(body()).toContain('Mở dự án và đọc lời mời từ chain'); expect(mocks.execute).not.toHaveBeenCalled();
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

async function prepareDecision(approved = true) {
  const checkbox = document.querySelector('input[type="checkbox"]') as HTMLInputElement;
  await act(async () => checkbox.click());
  const area = document.querySelector('textarea')!;
  await act(async () => {Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(area, 'Checked evidence.'); area.dispatchEvent(new Event('input', {bubbles: true}));});
  await click(approved ? 'Duyệt milestone' : 'Từ chối milestone');
}
it.each([true, false])('active decision %s confirms clearly and refreshes all readback after receipt', async approved => {
  s = activeReviewFixture(); await mount(true); expect(body()).toContain('Đánh giá cần xử lý'); expect(body()).toContain('Hash tiêu chí milestone'); expect(body()).toContain('Hash bằng chứng'); expect(body()).toContain('Hạn đánh giá');
  expect(button('Duyệt milestone').disabled).toBe(true);
  mocks.execute.mockImplementation(async (_p: unknown, _a: unknown, action: ReviewerAction, update: (u: TransactionUpdate) => void) => {
    expect(action.kind).toBe('recordDecision'); update({phase: 'pending', hash});
    s.review.state = approved ? 2 : 3; s.milestone.state = approved ? 3 : 4; s.project.openReview = zeroHash; s.project.reserved = 0n; s.lock = [s.review.assignedReviewer, creator, 2, false];
    Object.assign(s.account!, {locked: 0n, available: 200_000_000n, active: 0n, capacity: 2n, rewardAvailable: 10_000_000n}); update({phase: 'confirmed', hash}); return {status: 'success', blockNumber: 100n};
  });
  await prepareDecision(approved); const dialog = document.querySelector('[role="dialog"]')!; expect(dialog.textContent).toContain(approved ? 'duyệt' : 'từ chối'); expect(dialog.textContent).toContain('Hash lý do');
  const controls = dialog.querySelectorAll<HTMLElement>('button, summary'); const last = controls[controls.length - 1]; last.focus(); await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab', bubbles: true, cancelable: true}))); expect(document.activeElement).toBe(controls[0]);
  await act(async () => last.click()); expect(body()).toContain(approved ? 'Đã chấp nhận milestone' : 'Đã từ chối milestone'); expect(body()).toContain('Tài sản bảo đảm đã được giải phóng'); expect(body()).toContain('Phần thưởng có thể nhận: 10 mUSDC'); expect(mocks.read.mock.calls.length).toBeGreaterThan(1); expect(mocks.discover.mock.calls.length).toBeGreaterThan(1); expect(mocks.execute).toHaveBeenCalledTimes(1);
});
it('unknown decision retains exact sender/attempt/type/hash, blocks duplicate, receipt recheck refreshes', async () => {
  s = activeReviewFixture(); const {TransactionFlowError} = await import('../../blockchain/transactions');
  mocks.execute.mockImplementation(async (_p: unknown, _a: unknown, _action: unknown, update: (u: TransactionUpdate) => void) => {update({phase: 'confirmation_unknown', hash}); throw new TransactionFlowError('confirmation_unknown', new Error('timeout'), hash);});
  await mount(); await prepareDecision(false); const confirm = [...document.querySelectorAll('button')].filter(n => n.textContent === 'Từ chối milestone').at(-1)!; await act(async () => confirm.click());
  expect(body()).toContain(hash); expect(body()).toContain('Từ chối'); expect(body()).toContain('Lần 1'); expect(body()).toContain('Chưa xác định'); expect(button('Duyệt milestone').disabled).toBe(true); expect(body()).toContain('Đang khóa 100');
  mocks.recheck.mockImplementation(async () => {s.review.state = 3; s.milestone.state = 4; s.project.openReview = zeroHash; s.lock = [s.review.assignedReviewer, creator, 2, false]; return {status: 'success', blockNumber: 100n};});
  await click('Kiểm tra lại giao dịch'); expect(body()).toContain('Đã từ chối milestone'); expect(mocks.execute).toHaveBeenCalledTimes(1); expect(mocks.readProject.mock.calls.length).toBeGreaterThan(1);
});
it('escrow forwarding failure preserves authoritative review/lock and allows manual refresh', async () => {
  s = activeReviewFixture(); mocks.execute.mockRejectedValue({data: {errorName: 'EscrowStateMismatch'}}); await mount(); await prepareDecision(); const confirm = [...document.querySelectorAll('button')].filter(n => n.textContent === 'Duyệt milestone').at(-1)!; await act(async () => confirm.click());
  expect(body()).toContain('Giao dịch hoàn tác'); expect(body()).toContain('Đang khóa 100'); expect(body()).toContain('Đang chờ reviewer'); expect(body()).not.toContain('Reward available: 10'); await click('Đọc lại từ chain'); expect(body()).toContain('Đang khóa 100');
});
it.each(['account', 'chain'])('wallet %s invalidates decision dialog and rationale before signing', async kind => {
  s = activeReviewFixture(); await mount(); await prepareDecision(); if (kind === 'account') mocks.account = creator; else mocks.chain = 1; await act(async () => mocks.change!()); expect(document.querySelector('[role="dialog"]')).toBeNull(); expect(mocks.execute).not.toHaveBeenCalled();
});
it('public active review displays status/evidence but has no decision controls', async () => {s = activeReviewFixture(); mocks.account = undefined; await mount(); expect(body()).toContain('Đang chờ reviewer'); expect(body()).toContain('Hash bằng chứng'); expect(button('Duyệt milestone')).toBeUndefined();});
it('replacement attempt closes prepared confirmation and clears rationale', async () => {
  s = activeReviewFixture(); await mount(); await prepareDecision();
  s = {...s, reviewId: hash, project: {...s.project, openReview: hash}, milestone: {...s.milestone, rejectionCount: 1}, review: {...s.review, snapshot: {...s.review.snapshot, attempt: 2}}};
  await act(async () => mocks.change!()); expect(document.querySelector('[role="dialog"]')).toBeNull(); expect(document.querySelector('textarea')?.value).toBe(''); expect(mocks.execute).not.toHaveBeenCalled();
});
it('attempt2 reject readback shows Failed escrow and settled coordinator without suggesting attempt3', async () => {
  s = activeReviewFixture(); s.review.snapshot.attempt = 2; s.milestone.rejectionCount = 1; await mount();
  mocks.execute.mockImplementation(async (_p: unknown, _a: unknown, action: ReviewerAction, update: (u: TransactionUpdate) => void) => {expect(action.kind).toBe('recordDecision'); s.review.state = 3; s.milestone.state = 6; s.projectState = 2; s.milestone.rejectionCount = 2; s.milestone.reviewDeadline = 0n; s.project.openReview = zeroHash; s.lock = [s.review.assignedReviewer, creator, 2, false]; update({phase:'confirmed',hash}); return {status:'success',blockNumber:100n};});
  await prepareDecision(false); const confirm = [...document.querySelectorAll('button')].filter(n => n.textContent === 'Từ chối milestone').at(-1)!; await act(async () => confirm.click()); expect(body()).toContain('Đã từ chối milestone'); expect(body()).toContain('Trạng thái milestone hiện tại: Không hoàn thành'); expect(body()).toContain('Lần đánh giá 2 / 2'); expect(button('Từ chối milestone')).toBeUndefined();
});
it('unsafe evidence URI is never an executable external link', async () => {
  const {evidenceLink} = await import('./ReviewDecisionCard');
  const {ipfsGateways} = await import('../../utils/ipfs');
  const cid = 'bafkreigvgljeyqhy6exxzugt3j6b6akdxl2zwwvhsbj6zbk5nhy6zdlw7i';
  expect(evidenceLink('javascript:alert(1)')).toBeUndefined();
  expect(evidenceLink('https://user:pass@example.test')).toBeUndefined();
  expect(evidenceLink('ipfs://b' + 'a'.repeat(58))).toBeUndefined();
  expect(evidenceLink(`ipfs://${cid}`)).toBe(`${ipfsGateways()[0]}${cid}`);
});

it('verified criterion text appears; hash mismatch never claims verified contents', async () => {
  s = activeReviewFixture(); s.metadataURI = 'https://example.test/meta'; s.metadataHash = hash; s.review.snapshot.criteriaHash = keccak256(toBytes('Verify result'));
  mocks.metadata.mockResolvedValue({metadata: {title:'Research project', milestones:[{criteria:'Verify result'}]}}); await mount(); expect(body()).toContain('Tiêu chí milestone đã xác minh: Verify result'); expect(body()).toContain('Research project');
  s = {...s, metadataHash: zeroHash}; mocks.metadata.mockResolvedValue({metadata:{title:'Bad metadata', milestones:[{criteria:'Other result'}]}}); await act(async () => mocks.change!()); expect(body()).toContain('Không xác minh được metadata/tiêu chí'); expect(body()).not.toContain('Tiêu chí milestone đã xác minh: Other result'); expect(button('Duyệt milestone').disabled).toBe(true);
});
it('downloaded rationale bytes match the hash preview and decision payload', async () => {
  s = activeReviewFixture(); await mount();
  const text = '  lý do\nEvidence checked.  ', area = document.querySelector('textarea')!;
  await act(async () => {Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(area, text); area.dispatchEvent(new Event('input', {bubbles:true}));});
  const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:fixture'), revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {}), anchor = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  try {await click('Tải lý do .txt'); const blob = create.mock.calls[0][0] as Blob; expect(await blob.text()).toBe(text); expect(body()).toContain(keccak256(toBytes(await blob.text()))); expect(revoke).toHaveBeenCalledWith('blob:fixture'); expect(mocks.execute).not.toHaveBeenCalled();}
  finally {create.mockRestore(); revoke.mockRestore(); anchor.mockRestore();}
});
it('unknown timeout retains hash and old collateral, blocks duplicate, receipt-only recheck settles readback', async () => {
  s = activeReviewFixture(); s.timestamp = s.review.snapshot.deadline + 1n; mocks.account = creator;
  const {TransactionFlowError} = await import('../../blockchain/transactions');
  mocks.execute.mockImplementation(async (_p: unknown, _a: unknown, _action: unknown, update: (u: TransactionUpdate) => void) => {update({phase:'confirmation_unknown',hash});throw new TransactionFlowError('confirmation_unknown',new Error('poll timeout'),hash);});
  await mount(); await click('Xử lý đánh giá quá hạn'); await click('Xác nhận xử lý quá hạn');
  expect(body()).toContain(hash); expect(body()).toContain('Chưa xác định'); expect(body()).toContain('Đang khóa 100');
  expect(button('Xử lý đánh giá quá hạn').disabled).toBe(true); await click('Xử lý đánh giá quá hạn'); expect(document.querySelector('[role="dialog"]')).toBeNull(); expect(mocks.execute).toHaveBeenCalledTimes(1);
  mocks.recheck.mockImplementation(async()=>{s.review.state=4;s.lock=[s.review.assignedReviewer,creator,2,true];s.project.openReview=zeroHash;s.milestone.state=4;s.milestone.rejectionCount=1;s.milestone.retryDeadline=s.timestamp+172800n;return {status:'success',blockNumber:100n};});
  await click('Kiểm tra lại giao dịch'); expect(body()).toContain('Đã xử lý quá hạn'); expect(body()).toContain('Đang chờ bằng chứng mới');expect(mocks.execute).toHaveBeenCalledTimes(1);
});
it('attempt2 terminal has explicit exhaustion and no invite or decision controls', async()=>{
  s=activeReviewFixture();s.review.snapshot.attempt=2;s.review.state=4;s.milestone.rejectionCount=2;s.milestone.state=6;s.projectState=2;s.project.openReview=zeroHash;mocks.account=creator;
  await mount();expect(body()).toContain('Đã hết lượt đánh giá lại');expect(button('Mời reviewer')).toBeUndefined();expect(button('Duyệt milestone')).toBeUndefined();
});

function FinancialHarness(){const state=useReviewerAccount(gateway);return <><ReviewTransaction state={state}/><ReviewerRewardCard snapshot={state.snapshot} blocked={state.blocked} execute={state.execute}/>{state.snapshot&&<CompensationCard snapshot={state.snapshot} blocked={state.blocked} execute={state.execute}/>}</>;}
async function mountFinancial(){await act(async()=>root.render(<MemoryRouter><FinancialHarness/></MemoryRouter>));}
const claimCases=[['claimRewards','Nhận phần thưởng reviewer','rewardAvailable'],['claimSlashCredit','Nhận bồi thường quá hạn','compensationAvailable'],['claimProjectRefund','Nhận lại ngân sách reviewer','refundable']] as const;
function financialFixture(){s.projectState=3;s.project.closed=true;s.project.openProposal=zeroHash;s.project.openReview=zeroHash;s.project.reserved=0n;s.project.refundable=10_000_000n;s.reviewerBudgetFunded=20_000_000n;Object.assign(s.account!,{rewardAvailable:12_345_678n,compensationAvailable:20_000_000n});mocks.account=creator;}
it('multi-role wallet sees three distinct amounts, causes and global/project scopes',async()=>{
 financialFixture();await mountFinancial();expect(body()).toContain('12,345678 mUSDC');expect(body()).toContain('20 mUSDC');expect(body()).toContain('Tổng phần thưởng của ví trên các dự án');expect(body()).toContain('Khoản bồi thường Creator có thể nhận trên tất cả dự án');
 await mount();expect(body()).toContain('Ngân sách reviewer chưa dùng có thể hoàn lại10 mUSDC');expect(body()).toContain('thuộc riêng dự án');expect(body()).toContain('Bồi thường do reviewer quá hạn');expect(button('Nhận phần thưởng reviewer')).toBeUndefined();expect(button('Nhận lại ngân sách reviewer').disabled).toBe(false);expect(button('Nhận bồi thường quá hạn').disabled).toBe(false);
});
it('zero rewards and compensation disable claims; unknown balances are not fabricated as zero',async()=>{
 financialFixture();s.account!.rewardAvailable=0n;s.account!.compensationAvailable=0n;await mountFinancial();expect(button('Nhận phần thưởng reviewer').disabled).toBe(true);expect(button('Nhận bồi thường quá hạn').disabled).toBe(true);
 s.account!.rewardAvailable=undefined;await act(async()=>mocks.change!());expect(body()).toContain('Chưa đọc được');expect(button('Nhận phần thưởng reviewer').disabled).toBe(true);
});
it('unrelated wallet and disconnected observer never see project refund or creator compensation actions',async()=>{
 financialFixture();mocks.account=reviewConfig.registryAddress;await mount();expect(body()).toContain('10 mUSDC');expect(button('Nhận lại ngân sách reviewer')).toBeUndefined();expect(button('Nhận bồi thường quá hạn')).toBeUndefined();
 mocks.account=undefined;await act(async()=>mocks.change!());expect(button('Nhận lại ngân sách reviewer')).toBeUndefined();
});
it.each(claimCases)('%s confirmation specifies amount/type and successful claim refreshes authoritative accounting',async(kind,label,field)=>{
 financialFixture();
 mocks.execute.mockImplementation(async(_p:unknown,_a:unknown,action:ReviewerAction,update:(u:TransactionUpdate)=>void)=>{expect(action.kind).toBe(kind);update({phase:'pending',hash});if(field==='refundable')s.project.refundable=0n;else s.account![field]=0n;s.account!.balance+=action.kind==='claimRewards'?12_345_678n:10_000_000n;update({phase:'confirmed',hash});return {status:'success',blockNumber:101n};});
 if(kind==='claimProjectRefund')await mount();else await mountFinancial();
 await click(label);expect(document.querySelector('[role="dialog"]')!.textContent).toContain('Bạn sẽ nhận');expect(document.querySelector('[role="dialog"]')!.textContent).toContain(creator);
 await click('Xác nhận: '+label);expect(body()).toContain('Đã xác nhận');expect(body()).toContain(hash);expect(button(label).disabled).toBe(true);await click(label);expect(mocks.execute).toHaveBeenCalledTimes(1);expect(mocks.read).toHaveBeenLastCalledWith(creator,101n);
});
it.each(claimCases)('unknown %s retains hash/sender/type/amount and blocks all writes; recheck refreshes without resend',async(kind,label,field)=>{
 financialFixture();const {TransactionFlowError}=await import('../../blockchain/transactions');
 mocks.execute.mockImplementation(async(_p:unknown,_a:unknown,_action:unknown,update:(u:TransactionUpdate)=>void)=>{update({phase:'confirmation_unknown',hash});throw new TransactionFlowError('confirmation_unknown',new Error('poll timeout'),hash);});
 if(kind==='claimProjectRefund')await mount();else await mountFinancial();await click(label);await click('Xác nhận: '+label);
 expect(body()).toContain(hash);expect(body()).toContain(creator);expect(body()).toContain(label);expect(body()).toContain('Chưa xác định');expect(button(label).disabled).toBe(true);if(kind!=='claimProjectRefund')expect(button(kind==='claimRewards'?'Nhận bồi thường quá hạn':'Nhận phần thưởng reviewer').disabled).toBe(true);await click(label);expect(document.querySelector('[role="dialog"]')).toBeNull();
 mocks.recheck.mockImplementation(async()=>{if(field==='refundable')s.project.refundable=0n;else s.account![field]=0n;return {status:'success',blockNumber:101n};});
 await click('Kiểm tra lại giao dịch');expect(body()).toContain('Đã xác nhận');expect(button(label).disabled).toBe(true);expect(mocks.execute).toHaveBeenCalledTimes(1);expect(mocks.recheck).toHaveBeenCalledWith(hash,creator,expect.objectContaining({kind}));expect(mocks.read).toHaveBeenLastCalledWith(creator,101n);
});
it.each(claimCases)('%s failed payout preserves confirmed credit and maps actual NothingToClaim',async(kind,label,field)=>{
 financialFixture();mocks.execute.mockRejectedValue({data:{errorName:'NothingToClaim'}});if(kind==='claimProjectRefund')await mount();else await mountFinancial();await click(label);await click('Xác nhận: '+label);expect(body()).toContain(kind==='claimRewards'?'Chưa có reviewer reward':kind==='claimSlashCredit'?'Chưa có khoản bù inactivity':'Chưa có ngân sách reviewer hoàn lại');expect(field==='refundable'?s.project.refundable:s.account![field]).toBeGreaterThan(0n);expect(button(label).disabled).toBe(false);
});
it.each(claimCases)('%s prepared dialog closes on wallet or network change before signing',async(kind,label)=>{
 financialFixture();if(kind==='claimProjectRefund')await mount();else await mountFinancial();await click(label);mocks.chain=1;await act(async()=>mocks.change!());expect(document.querySelector('[role="dialog"]')).toBeNull();expect(mocks.execute).not.toHaveBeenCalled();
 mocks.chain=11155111;await act(async()=>mocks.change!());await click(label);mocks.account=reviewConfig.registryAddress;await act(async()=>mocks.change!());expect(document.querySelector('[role="dialog"]')).toBeNull();expect(mocks.execute).not.toHaveBeenCalled();
});
it('terminal budget close readback unlocks a separate refund confirmation without auto-claiming',async()=>{
 financialFixture();s.project.closed=false;s.project.refundable=0n;s.project.available=10_000_000n;
 mocks.execute.mockImplementation(async(_p:unknown,_a:unknown,action:ReviewerAction,update:(u:TransactionUpdate)=>void)=>{expect(action.kind).toBe('closeProjectBudget');s.project.closed=true;s.project.available=0n;s.project.refundable=10_000_000n;update({phase:'confirmed',hash});return {status:'success',blockNumber:100n};});
 await mount();await click('Chốt ngân sách reviewer');await click('Xác nhận: Chốt ngân sách reviewer');expect(button('Nhận lại ngân sách reviewer').disabled).toBe(false);expect(mocks.execute).toHaveBeenCalledTimes(1);expect(body()).toContain('10 mUSDC');
});
it('claim dialogs trap focus, Escape returns focus, changed amount invalidates preparation',async()=>{
 financialFixture();await mountFinancial();await click('Nhận phần thưởng reviewer');const dialog=document.querySelector('[role="dialog"]')!;const controls=dialog.querySelectorAll<HTMLElement>('button, summary');controls[controls.length-1].focus();await act(async()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'Tab',cancelable:true,bubbles:true})));expect(document.activeElement).toBe(controls[0]);await act(async()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})));expect(document.querySelector('[role="dialog"]')).toBeNull();
 await click('Nhận phần thưởng reviewer');s.account!.rewardAvailable=30_000_000n;await act(async()=>mocks.change!());expect(document.querySelector('[role="dialog"]')).toBeNull();expect(mocks.execute).not.toHaveBeenCalled();
});

it('confirmed financial receipt with failed readback retains hash and prior credit, then manual refresh reads zero',async()=>{
 financialFixture();await mountFinancial();mocks.execute.mockImplementation(async(_p:unknown,_a:unknown,_action:unknown,update:(u:TransactionUpdate)=>void)=>{update({phase:'confirmed',hash});mocks.read.mockRejectedValue(new Error('RPC unavailable'));return {status:'success',blockNumber:101n};});
 await click('Nhận phần thưởng reviewer');await click('Xác nhận: Nhận phần thưởng reviewer');expect(body()).toContain(hash);expect(body()).toContain('Đã xác nhận');expect(body()).toContain('12,345678 mUSDC');expect(button('Nhận phần thưởng reviewer').disabled).toBe(true);
 s.account!.rewardAvailable=0n;mocks.read.mockImplementation(async(account:Address)=>({...s.account!,account}));await act(async()=>mocks.change!());expect(body()).toContain('0 mUSDC');expect(mocks.execute).toHaveBeenCalledTimes(1);
});
it('confirmed refund and compensation keep separate amounts and hashes in serialized transaction history',async()=>{
 financialFixture();let count=0;mocks.execute.mockImplementation(async(_p:unknown,_a:unknown,action:ReviewerAction,update:(u:TransactionUpdate)=>void)=>{const txHash=count++===0?hash:projectId;if(action.kind==='claimProjectRefund')s.project.refundable=0n;if(action.kind==='claimSlashCredit')s.account!.compensationAvailable=0n;update({phase:'confirmed',hash:txHash});return {status:'success',blockNumber:100n};});
 await mount();await click('Nhận lại ngân sách reviewer');await click('Xác nhận: Nhận lại ngân sách reviewer');await click('Nhận bồi thường quá hạn');await click('Xác nhận: Nhận bồi thường quá hạn');expect(body()).toContain('Giao dịch trước đó trong phiên');expect(body()).toContain('Nhận lại ngân sách reviewer · 10 mUSDC');expect(body()).toContain('Nhận bồi thường quá hạn · 20 mUSDC');expect(body()).toContain(hash);expect(body()).toContain(projectId);expect(mocks.execute).toHaveBeenCalledTimes(2);
});

it.each(['proposal','accepted','retry','approved'] as const)('creator budget stays nonrefundable while %s is active',async category=>{
 financialFixture();s.project.closed=false;s.project.refundable=0n;s.projectState=1;
 if(category==='proposal')s.project.openProposal=s.proposal.id;if(category==='accepted')s.project.openReview=s.reviewId;if(category==='retry')s.milestone.state=4;if(category==='approved')s.milestone.state=3;
 await mount();expect(button('Chốt ngân sách reviewer').disabled).toBe(true);expect(button('Nhận lại ngân sách reviewer')).toBeUndefined();expect(body()).toContain('ngân sách còn dành cho các lần đánh giá');expect(mocks.execute).not.toHaveBeenCalled();
});
it('new global reviewer credit after a prior claim re-enables a fresh separately confirmed claim',async()=>{
 financialFixture();s.account!.rewardAvailable=0n;await mountFinancial();expect(button('Nhận phần thưởng reviewer').disabled).toBe(true);
 s.account!.rewardAvailable=10_000_000n;await act(async()=>mocks.change!());expect(button('Nhận phần thưởng reviewer').disabled).toBe(false);await click('Nhận phần thưởng reviewer');expect(document.querySelector('[role="dialog"]')!.textContent).toContain('10 mUSDC từ khoản phần thưởng reviewer');expect(mocks.execute).not.toHaveBeenCalled();
});
const newCases = [
 ['approveReviewBudget','1. Cấp quyền ngân sách reviewer'], ['registerProject','2. Đăng ký hệ thống reviewer'],
 ['cancelProposal','Hủy lời mời reviewer'], ['expireProposal','Dọn lời mời hết hạn'],
] as const;
function setupNewAction(kind: typeof newCases[number][0]) {
 mocks.account=creator;
 if(kind==='approveReviewBudget'||kind==='registerProject') {Object.assign(s,{projectState:0,reviewPeriod:172800n,retryPeriod:172800n,reviewerBudgetFunded:20_000_000n,coordinatorAllowance:kind==='registerProject'?20_000_000n:0n});s.project.exists=false;s.milestone.state=0;}
 if(kind==='expireProposal'){s.timestamp=s.proposal.acceptBy+1n;mocks.account=reviewConfig.registryAddress;}
}
it.each(newCases)('unknown %s retains sender/context/hash, blocks duplicate, receipt-only recheck', async (kind,label) => {
 setupNewAction(kind); const sender=mocks.account; const {TransactionFlowError}=await import('../../blockchain/transactions');
 mocks.execute.mockImplementation(async(_p:unknown,_a:unknown,action:ReviewerAction,update:(u:TransactionUpdate)=>void)=>{expect(action.kind).toBe(kind);update({phase:'confirmation_unknown',hash});throw new TransactionFlowError('confirmation_unknown',new Error('timeout'),hash);});
 await mount(); await click(label); await act(async () => (document.querySelector('[role=dialog]')!.querySelectorAll('button:not(.term-trigger)').item(1) as HTMLButtonElement).click());
 expect(body()).toContain(hash);expect(body()).toContain(sender!);expect(body()).toContain('Chưa xác định được trạng thái xác nhận');expect(button(label).disabled).toBe(true);
 mocks.recheck.mockImplementation(async()=>{if(kind==='registerProject')s.project.exists=true;if(kind==='approveReviewBudget')s.coordinatorAllowance=20_000_000n;if(kind==='cancelProposal'||kind==='expireProposal'){s.proposal.open=false;s.project.openProposal=zeroHash;s.project.reserved=0n;s.project.available+=s.reward;}return {status:'success',blockNumber:100n};});
 await click('Kiểm tra lại giao dịch');expect(mocks.execute).toHaveBeenCalledTimes(1);expect(mocks.recheck).toHaveBeenCalledWith(hash,sender,expect.objectContaining({kind}));expect(body()).toContain('Đã xác nhận');
 if(kind==='registerProject')expect(body()).toContain('Đã đăng ký hệ thống reviewer');
});
it.each(newCases)('%s prepared confirmation invalidates on account/network changes',async(kind,label)=>{
 setupNewAction(kind);await mount();await click(label);expect(document.querySelector('[role="dialog"]')).not.toBeNull();mocks.chain=1;await act(async()=>mocks.change!());expect(document.querySelector('[role="dialog"]')).toBeNull();expect(mocks.execute).not.toHaveBeenCalled();
});
it('wallet-free public enrollment state and wrong wallet enrollment gate',async()=>{
 setupNewAction('registerProject');mocks.account=undefined;await mount();expect(body()).toContain('Chưa đăng ký hệ thống reviewer');expect(document.querySelector('button[aria-describedby="enrollment-reasons"]')).toBeNull();mocks.account=reviewConfig.registryAddress;await act(async()=>mocks.change!());expect(document.querySelector('button[aria-describedby="enrollment-reasons"]')).toBeNull();
});

it('reload/remount rediscovers the wallet invitation with empty technical lookup and no signatures', async () => {
  await mount(true); expect(body()).toContain('Reviewer được mời');
  await act(async () => root.unmount());
  root = createRoot(document.getElementById('root')!);
  await mount(true);
  expect(body()).toContain(projectId);
  expect((document.getElementById('invitation-project-id') as HTMLInputElement).value).toBe('');
  expect(mocks.execute).not.toHaveBeenCalled();
});
it('same-wallet stale discovery cannot erase a newer invitation', async () => {
  let resolve!: (v: unknown) => void;
  mocks.discover.mockImplementationOnce(() => new Promise(r => {resolve = r;}));
  await mount(true);
  await act(async () => {window.dispatchEvent(new Event('focus'));});
  expect(body()).toContain('Reviewer được mời');
  await act(async () => resolve({cursor: {account: mocks.account, next: 101n, through: 100n}, complete: true, total: 0, page: 0, cards: []}));
  expect(body()).toContain('Reviewer được mời'); expect(mocks.execute).not.toHaveBeenCalled();
});
it('terminal reviews leave the active section and remain available as historical decisions', async () => {
  s = activeReviewFixture(); await mount(true);
  expect(document.querySelector('.active-review-tasks')!.textContent).toContain('Đã chấp nhận lời mời');
  s.review.state = 2; s.project.openReview = zeroHash; s.lock = [s.lock[0], s.lock[1], 2, s.lock[3]];
  await click('Đọc lại lời mời');
  expect(document.querySelector('.active-review-tasks')!.querySelector('article')).toBeNull();
  expect(body()).toContain('Đã chấp nhận milestone'); expect(mocks.execute).not.toHaveBeenCalled();
});
it('a decided review shows the decision, not its closed invitation as no longer valid', async () => {
  s = activeReviewFixture(); s.review.state = 2; s.proposal.open = false; s.project.openProposal = zeroHash; s.project.openReview = zeroHash;
  await mount();
  expect(document.querySelector('.review-overview-strip')!.textContent).toContain('Đã chấp nhận milestone');
  expect(body()).not.toContain('Đã thay thế / không còn hiệu lực');
});
it('does not present an empty result while automatic coverage is still loading', async () => {
  mocks.discover.mockImplementation(() => new Promise(() => {}));
  await mount(true);
  expect(body()).toContain('Đang tải lời mời reviewer...');
  expect(body()).not.toContain('Hiện chưa có lời mời'); expect(mocks.execute).not.toHaveBeenCalled();
});

it('shows a pending retry invitation with its exact proposal ID and existing accept action', async () => {
  s.milestone.rejectionCount = 1;
  s.proposal.snapshot.attempt = 2;
  await mount(true);
  expect(body()).toContain(`Mã lời mời: ${s.proposal.id}`);
  expect(body()).toContain('Lần đánh giá 2 / 2');
  expect(button('Nhận đánh giá').disabled).toBe(false);
  expect(mocks.execute).not.toHaveBeenCalled();
});
it('renders a freshly verified attempt2 invitation despite pruned historical coverage without retry-looping', async () => {
  s.milestone.rejectionCount = 1; s.proposal.snapshot.attempt = 2;
  mocks.discover.mockImplementation(async (_g, account) => ({cursor: {account, next: 50n, through: 100n},
    cards: [s], complete: false, total: 1, page: 0, historyDegraded: true, historyError: 'pruned history unavailable'}));
  await mount(true);
  expect(body()).toContain(`Mã lời mời: ${s.proposal.id}`);
  expect(body()).toContain('Lịch sử lời mời chưa đầy đủ');
  expect(button('Nhận đánh giá').disabled).toBe(false);
  expect(mocks.discover).toHaveBeenCalledTimes(1);
  expect(mocks.execute).not.toHaveBeenCalled();
});
it('blocks a previously visible accept action when fresh direct proposal revalidation fails', async () => {
  await mount(true); expect(button('Nhận đánh giá').disabled).toBe(false);
  mocks.discover.mockRejectedValue(new Error('getProposal fresh read unavailable'));
  await click('Đọc lại lời mời');
  expect(button('Nhận đánh giá').disabled).toBe(true);
  expect(body()).toContain('Chưa đọc được lời mời');
  expect(mocks.execute).not.toHaveBeenCalled();
});
it.each(['closed', 'wrongReviewer'] as const)('does not render an actionable invitation when direct state is %s', async condition => {
  if (condition === 'closed') s.proposal.open = false;
  else s.proposal.proposedReviewer = reviewConfig.registryAddress;
  await mount(true);
  expect(button('Nhận đánh giá')).toBeUndefined();
  expect(mocks.execute).not.toHaveBeenCalled();
});

it('hashless unknown submission blocks repeat actions across wallet changes and retains late original-sender hash', async () => {
  const {TransactionFlowError} = await import('../../blockchain/transactions');
  let updateLate!: (u: TransactionUpdate) => void;
  mocks.execute.mockImplementation(async (_p: unknown, _a: unknown, _action: unknown, update: (u: TransactionUpdate) => void) => {
    updateLate = update; update({phase: 'submission_unknown'}); throw new TransactionFlowError('submission_unknown', Error('transport lost'));
  });
  await mount(); const sender = mocks.account!; await click('Nhận đánh giá'); await click('Nhận đánh giá và khóa bảo đảm');
  expect(button('Nhận đánh giá').disabled).toBe(true); expect(body()).toContain('Chưa rõ'); expect(body()).not.toContain('đã hoàn tác');
  mocks.account = reviewConfig.registryAddress; await act(async () => mocks.change!());
  expect(body()).toContain(`Ví gửi: ${sender}`); expect(body()).toContain('Chưa rõ');
  await act(async () => updateLate({phase:'pending',hash})); expect(body()).toContain(hash); expect(body()).toContain(`Ví gửi: ${sender}`);
  await act(async () => updateLate({phase:'confirmation_unknown',hash}));
  expect(mocks.execute).toHaveBeenCalledTimes(1);
});
it('late confirmed receipt after unknown submission refreshes at its minimum block and unlocks only after receipt', async () => {
  const {TransactionFlowError} = await import('../../blockchain/transactions');
  let updateLate!: (u: TransactionUpdate) => void;
  mocks.execute.mockImplementation(async (_p: unknown, _a: unknown, _action: unknown, update: (u: TransactionUpdate) => void) => {
    updateLate = update; update({phase:'submission_unknown'}); throw new TransactionFlowError('submission_unknown',Error('timeout'));
  });
  await mount(); await click('Nhận đánh giá'); await click('Nhận đánh giá và khóa bảo đảm');
  s.account!.blockNumber = 101n;
  await act(async () => updateLate({phase:'confirmed',hash,receiptBlockNumber:101n}));
  expect(mocks.read).toHaveBeenLastCalledWith(mocks.account,101n); expect(body()).toContain('Đã xác nhận'); expect(body()).toContain(hash); expect(document.querySelector('[role="alert"]')).toBeNull();
});

it('closed-proposal background history can hang without delaying verified current project display', async () => {
  s.proposal.open = false; s.review.state = 0; mocks.account = creator;
  let resolve!: (history: unknown) => void;
  mocks.closeHistory.mockImplementationOnce(() => new Promise(r=>{resolve=r;}));
  await mount(); expect(mocks.closeHistory).toHaveBeenCalledTimes(1);
  expect(body()).not.toContain('Đang đọc trạng thái đánh giá'); expect(button('Đọc lại từ chain').disabled).toBe(false);
  await act(async()=>resolve({proposalHistoryError:'rate limited'}));
  expect(body()).not.toContain('Chưa đọc được chain'); expect(button('Đọc lại từ chain').disabled).toBe(false);
});
