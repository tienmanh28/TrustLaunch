// @vitest-environment happy-dom
// Gate 2.1: reading the chain again in the background must never lock a field, lose a draft or close a dialog.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import type {Address} from 'viem';
import {ProjectReviewerPanel} from './ProjectReviewerPanel';
import {ReviewerInvitations} from './ReviewerInvitations';
import {ReviewerStakeForm} from './ReviewerStakingCards';
import {ReviewerRewardCard} from './FinancialClaimCards';
import {useReviewerAccount} from './useReviewerAccount';
import {ReviewerGateway} from '../../blockchain/reviewerGateway';
import {activeReviewFixture, creator, projectId, proposalFixture, reviewConfig, reviewFixture} from '../../blockchain/reviewFixtures.test-support';
import type {ProjectReviewSnapshot} from '../../blockchain/reviewModel';
import type {OnchainSnapshot} from '../../blockchain/types';
const mocks = vi.hoisted(() => ({metadata: vi.fn(), read: vi.fn(), readProject: vi.fn(), discover: vi.fn(), execute: vi.fn(), account: undefined as string | undefined, chain: 11155111, change: undefined as ((change?: unknown) => void) | undefined}));
vi.mock('../../blockchain/registry', async original => ({...await original<typeof import('../../blockchain/registry')>(), fetchVerifiedProjectMetadata: mocks.metadata}));
vi.mock('../../blockchain/config', async original => ({...await original<typeof import('../../blockchain/config')>(), readReviewerConfig: () => reviewConfig}));
vi.mock('../../blockchain/reviewerGateway', () => ({ReviewerGateway: class {config = reviewConfig; read = mocks.read; readForDisplay = mocks.read; execute = mocks.execute;}}));
vi.mock('../../blockchain/reviewGateway', () => ({readProjectReviewForPreflight: mocks.readProject, readProposalCloseHistory: vi.fn(async () => ({})), readProjectReview: mocks.readProject, readProjectReviewForDisplay: mocks.readProject}));
vi.mock('../../blockchain/reviewDiscovery', () => ({discoverInvitations: mocks.discover}));
vi.mock('../../blockchain/walletProvider', () => ({selectWalletProvider: vi.fn(async () => ({provider: {}, label: 'Test wallet'})), inspectProvider: vi.fn(async () => ({account: mocks.account, detectedChainId: mocks.chain})), watchProviderChanges: (_p: unknown, cb: () => void) => {mocks.change = cb; return () => {};}, walletRequestWithTimeout: (p: unknown) => p}));
const WAIT = 'Đang cập nhật, chờ vài giây';
let root: Root, s: ProjectReviewSnapshot, release: () => void;
const body = () => document.body.textContent!;
const dialog = () => document.querySelector('[role="dialog"]');
const button = (text: string, inside: ParentNode = document) => [...inside.querySelectorAll('button')].find(node => node.textContent!.includes(text))!;
const click = async (text: string, inside?: ParentNode) => {await act(async () => button(text, inside).click());};
const type = async (node: HTMLInputElement | HTMLTextAreaElement, value: string) => {await act(async () => {Object.getOwnPropertyDescriptor(Object.getPrototypeOf(node), 'value')!.set!.call(node, value); node.dispatchEvent(new Event('input', {bubbles: true}));});};
const reason = () => document.querySelector('textarea')!;
const tick = () => document.querySelector('input[type="checkbox"]') as HTMLInputElement;
const amount = () => document.getElementById('stake-amount') as HTMLInputElement;
/** Every later account read waits until release() is called: a slow RPC. */
const slow = () => {const gate = new Promise<void>(resolve => {release = resolve;}); mocks.read.mockImplementation(async (account: Address) => {await gate; return {...s.account!, account};});};
const comeBack = async () => {await act(async () => {window.dispatchEvent(new Event('focus'));});};
const gateway = new ReviewerGateway(reviewConfig);
function Dashboard() {const state = useReviewerAccount(gateway); const controls = {blocked: state.blocked, updating: state.updating, execute: state.execute};
  return <>{state.notice && <p role="status">{state.notice}</p>}<ReviewerInvitations gateway={gateway} state={state}/>{state.snapshot && <><ReviewerStakeForm snapshot={state.snapshot} {...controls}/><ReviewerRewardCard snapshot={state.snapshot} {...controls}/></>}</>;}
const mount = async () => {await act(async () => root.render(<MemoryRouter><Dashboard/></MemoryRouter>));};
beforeEach(() => {
  vi.clearAllMocks(); s = activeReviewFixture(); mocks.account = s.account!.account; mocks.chain = 11155111; mocks.metadata.mockRejectedValue(new Error('offline'));
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);
  mocks.read.mockImplementation(async (account: Address) => ({...s.account!, account}));
  mocks.readProject.mockImplementation(async (_g: unknown, _id: unknown, account?: Address) => ({...s, account: account ? {...s.account!, account} : undefined}));
  mocks.discover.mockImplementation(async (_g: unknown, account: Address) => ({cursor: {next: 101n, through: 100n, candidates: [s.projectId], account}, complete: true, total: 1, page: 0, cards: [{...s, account: {...s.account!, account}}]}));
});
afterEach(async () => {await act(async () => root.unmount());});

it('coming back to the page keeps the reason and tick, and both stay usable while the chain is read again', async () => {
  await mount(); await type(reason(), 'Đang gõ dở'); slow(); await comeBack();
  expect(reason().disabled).toBe(false); expect(tick().disabled).toBe(false); expect(reason().value).toBe('Đang gõ dở');
  await act(async () => tick().click()); await type(reason(), 'Đang gõ dở, gõ tiếp');
  expect(tick().checked).toBe(true); expect(body()).toContain(WAIT);
  await act(async () => release());
  expect(reason().value).toBe('Đang gõ dở, gõ tiếp'); expect(tick().checked).toBe(true); expect(body()).not.toContain(WAIT);
});
it('the open decision dialog survives the re-read; only the send button waits, and says so', async () => {
  await mount(); await type(reason(), 'Đạt tiêu chí'); await act(async () => tick().click()); await click('Duyệt milestone');
  expect(dialog()).not.toBeNull(); slow(); await comeBack();
  expect(dialog()).not.toBeNull(); expect(dialog()!.textContent).toContain(WAIT); expect(button('Duyệt milestone', dialog()!).disabled).toBe(true);
  await act(async () => release());
  expect(dialog()).not.toBeNull(); expect(button('Duyệt milestone', dialog()!).disabled).toBe(false); expect(mocks.execute).not.toHaveBeenCalled();
});
it('a repeated wallet event for the same account is only a background read', async () => {
  await mount(); await type(reason(), 'Giữ nguyên'); slow();
  await act(async () => mocks.change?.({kind: 'accountsChanged', value: [mocks.account]}));
  await act(async () => mocks.change?.({kind: 'chainChanged', value: '0xaa36a7'}));
  expect(reason()?.value).toBe('Giữ nguyên'); expect(reason().disabled).toBe(false);
  await act(async () => release()); expect(reason().value).toBe('Giữ nguyên');
});
it('a really different wallet clears the draft and the page says why', async () => {
  await mount(); await type(reason(), 'Của ví cũ'); mocks.account = creator;
  await act(async () => mocks.change?.({kind: 'accountsChanged', value: [creator]}));
  expect(document.querySelector('textarea')).toBeNull(); expect(body()).toContain('Ví đã đổi');
});
it('a different review attempt clears the draft and the card says why', async () => {
  await mount(); await type(reason(), 'Cho lần cũ'); await act(async () => tick().click());
  s = {...s, review: {...s.review, snapshot: {...s.review.snapshot, evidenceHash: `0x${'9'.repeat(64)}`}}}; await comeBack();
  expect(reason().value).toBe(''); expect(tick().checked).toBe(false); expect(body()).toContain('Lượt đánh giá đã đổi');
});
it('a failed re-read keeps the draft, blocks only sending and names the way out', async () => {
  await mount(); await type(reason(), 'Vẫn còn'); await act(async () => tick().click()); await click('Duyệt milestone');
  mocks.read.mockRejectedValue(new Error('RPC down')); await comeBack();
  expect(reason().value).toBe('Vẫn còn'); expect(reason().disabled).toBe(false); expect(dialog()).not.toBeNull();
  expect(button('Duyệt milestone', dialog()!).disabled).toBe(true); expect(dialog()!.textContent).toContain('Đọc lại từ chain');
});
it('stake amount, stake dialog and reward dialog survive the re-read', async () => {
  Object.assign(s.account!, {balance: 500_000_000n, allowance: 500_000_000n, rewardAvailable: 10_000_000n}); await mount();
  await type(amount(), '100'); await click('2. Stake mUSDC'); slow(); await comeBack();
  expect(dialog()!.textContent).toContain(WAIT); expect(amount().disabled).toBe(false); expect(amount().value).toBe('100');
  expect(button('Tiếp tục đến ví', dialog()!).disabled).toBe(true); await act(async () => release());
  expect(button('Tiếp tục đến ví', dialog()!).disabled).toBe(false); await click('Tiếp tục đến ví', dialog()!);
  expect(mocks.execute.mock.calls[0][2]).toEqual({kind: 'stake', amount: 100_000_000n});
});
it('a stake dialog closes with a reason when the chain made its terms wrong', async () => {
  Object.assign(s.account!, {balance: 500_000_000n, allowance: 0n}); await mount(); await type(amount(), '100'); await click('1. Cấp quyền mUSDC');
  expect(dialog()).not.toBeNull(); s.account = {...s.account!, allowance: 100_000_000n}; await comeBack();
  expect(dialog()).toBeNull(); expect(amount().value).toBe('100'); expect(body()).toContain('Dữ liệu trên chain đã đổi');
});
const panel = (current: OnchainSnapshot, verified = true) => <MemoryRouter><ProjectReviewerPanel projectId={projectId} escrowAddress={s.escrow} currentSnapshot={current} currentStateVerified={verified} onRefresh={() => {}}/></MemoryRouter>;
const base = () => ({blockNumber: s.blockNumber, projectState: s.projectState, currentMilestoneId: s.currentMilestone, milestones: [s.milestone]}) as unknown as OnchainSnapshot;
it('the project page keeps the reviewer address while project and review are read again', async () => {
  s = proposalFixture(); mocks.account = creator; await act(async () => root.render(panel(base())));
  const field = () => document.getElementById('proposal-reviewer') as HTMLInputElement;
  await type(field(), '0x1234'); await act(async () => root.render(panel(base(), false)));
  expect(field()?.value).toBe('0x1234'); expect(field().disabled).toBe(false); await type(field(), '0x12345');
  await act(async () => root.render(panel(base()))); expect(field().value).toBe('0x12345');
});
it('accepting an invitation keeps its dialog open during a re-read', async () => {
  s = reviewFixture(); mocks.account = s.account!.account; await mount(); await click('Nhận đánh giá'); expect(dialog()).not.toBeNull();
  slow(); await comeBack(); expect(dialog()!.textContent).toContain(WAIT); await act(async () => release()); expect(dialog()).not.toBeNull();
});

// Gate 2.2: the reason can come from a file, so its last line break is not lost on the way through the clipboard.
const pick = async (name: string, bytes: Uint8Array | string) => {
  const input = document.querySelector('.review-decision-card input[type="file"]') as HTMLInputElement;
  Object.defineProperty(input, 'files', {configurable: true, value: [new File([bytes as BlobPart], name, {type: 'text/plain'})]});
  await act(async () => {input.dispatchEvent(new Event('change', {bubbles: true})); await new Promise(done => setTimeout(done, 20));});
};
const PINNED = resolve('../contracts/deployments/demo-v2/pin/rationale.md');
it('a reason file keeps its last line break, so the signed hash is the one of the pinned file', async () => {
  await mount(); const bytes = new Uint8Array(readFileSync(PINNED)); await pick('rationale.md', bytes);
  expect(reason().value.endsWith('\n')).toBe(true); expect(body()).toContain('Đã nạp rationale.md');
  await act(async () => tick().click()); await click('Duyệt milestone'); await click('Duyệt milestone', dialog()!);
  expect(mocks.execute.mock.calls[0].find((x: unknown) => (x as {kind?: string})?.kind === 'recordDecision')).toMatchObject({approved: true, rationaleHash: '0x94c76d02b7752ac7da205967605c77d48134060604bdd000634d559acc82bfd8'});
});
it('says so when the file has Windows line breaks, and keeps the typed reason when a file cannot be used', async () => {
  await mount(); await pick('a.md', 'một\r\nhai\r\n'); expect(body()).toContain('Windows');
  await type(reason(), 'Đang gõ'); await pick('b.md', new Uint8Array([0xff, 0xfe, 0x00]));
  expect(body()).toContain('Chưa dùng được file này'); expect(reason().value).toBe('Đang gõ');
  await pick('c.md', ''); expect(reason().value).toBe('Đang gõ');
});
