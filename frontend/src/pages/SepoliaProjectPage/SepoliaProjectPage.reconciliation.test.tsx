// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {zeroHash} from 'viem';
import {SepoliaProjectPage} from './SepoliaProjectPage';
import {creator, projectId, reviewConfig, reviewFixture} from '../../blockchain/reviewFixtures.test-support';
import type {OnchainSnapshot} from '../../blockchain/types';
import type {ProjectReviewSnapshot} from '../../blockchain/reviewModel';
import type {HistoricalSnapshot} from '../../blockchain/historicalSnapshot';

const mocks = vi.hoisted(() => ({escrow: undefined as unknown, registry: undefined as unknown,
  reviewer: undefined as unknown, account: undefined as unknown, reviewRead: vi.fn(), history: vi.fn()}));
vi.mock('../../blockchain/config', async original => ({...await original<typeof import('../../blockchain/config')>(),
  readRegistryConfig: () => reviewConfig, readReviewerConfig: () => reviewConfig}));
vi.mock('../../blockchain/registryGateway', () => ({RegistryGateway: class {constructor() {return mocks.registry as object;}}}));
vi.mock('../../blockchain/gateway', () => ({SepoliaGateway: class {constructor() {return mocks.escrow as object;}}}));
vi.mock('../../blockchain/reviewerGateway', () => ({ReviewerGateway: class {constructor() {return mocks.reviewer as object;}}}));
vi.mock('../../blockchain/reviewGateway', () => ({readProjectReviewForPreflight: mocks.reviewRead, readProposalCloseHistory: async () => ({}), readProjectReview: mocks.reviewRead, readProjectReviewForDisplay: (gateway: unknown, id: unknown, account: unknown, _escrow: unknown, snapshot: {blockNumber: bigint}) => mocks.reviewRead(gateway, id, account, snapshot.blockNumber)}));
vi.mock('../../features/reviewer/useReviewerAccount', () => ({useReviewerAccount: () => mocks.account}));
vi.mock('../../blockchain/historicalSnapshot', () => ({loadHistoricalSnapshot: mocks.history}));
vi.mock('../../blockchain/readModel', () => ({indexedActivity: vi.fn(async () => ({items: [], indexedBlock: 99n}))}));

let root: Root, current: OnchainSnapshot, review: ProjectReviewSnapshot;
let resolveHistory: (value: HistoricalSnapshot) => void;
let history: HistoricalSnapshot;
const text = () => document.body.textContent!;
const button = (label: string, last = false) => {
  const nodes = [...document.querySelectorAll('button')].filter(n => n.textContent?.includes(label));
  return last ? nodes.at(-1)! : nodes[0];
};
async function click(label: string, last = false) {await act(async () => button(label, last).click());}
function completed() {
  current = {...current, blockNumber: 101n, projectState: 3, totalReleaseCredited: 1_000_000n,
    creatorWithdrawable: 1_000_000n, milestones: [{...current.milestones[0], state: 5}]};
  review = {...review, blockNumber: 101n, projectState: 3, milestone: {...review.milestone, state: 5}};
}
async function mount() {
  await act(async () => root.render(<MemoryRouter initialEntries={[`/sepolia/projects/${projectId}`]}>
    <Routes><Route path="/sepolia/projects/:projectId" element={<SepoliaProjectPage/>}/></Routes>
  </MemoryRouter>));
}
beforeEach(() => {
  vi.clearAllMocks(); sessionStorage.clear(); Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);
  review = reviewFixture();
  review = {...review, projectState: 1, currentMilestone: 0n, blockNumber: 100n,
    milestone: {...review.milestone, state: 3},
    project: {...review.project, closed: false, available: 10_000_000n, reserved: 0n, refundable: 0n,
      openProposal: zeroHash, openReview: zeroHash}};
  current = {blockNumber: 100n, blockTimestamp: review.timestamp, creator, reviewer: reviewConfig.coordinatorAddress,
    fundingToken: reviewConfig.mockUSDCAddress, fundingGoal: 1_000_000n, fundingDeadline: review.timestamp + 10000n,
    reviewPeriod: 172800n, retryPeriod: 172800n, projectState: 1, currentMilestoneId: 0n,
    totalContributed: 1_000_000n, totalReleaseCredited: 0n, creatorWithdrawable: 0n,
    totalCreatorWithdrawn: 0n, remainingRefundPool: 0n, totalRefunded: 0n,
    milestones: [{...review.milestone, retryDeadline: review.milestone.retryDeadline ?? 0n,
      allocation: 1_000_000n, submissionDeadline: review.timestamp + 10000n}],
    account: creator, accountEthBalance: 1n, accountTokenBalance: 1n, accountAllowance: 0n,
    accountContribution: 1_000_000n, accountRefundClaimed: false};
  const record = {projectId, creator, escrow: review.escrow, slugHash: zeroHash, metadataHash: zeroHash,
    metadataURI: 'ipfs://metadata', snapshotBlock: 99n};
  history = {projects: [{record, state: {...current, blockNumber: 99n}}], throughBlock: 99n,
    throughBlockHash: zeroHash, generatedAt: '2026-10-08'} as unknown as HistoricalSnapshot;
  const historyPromise = new Promise<HistoricalSnapshot>(resolve => {resolveHistory = resolve;});
  mocks.history.mockReturnValue(historyPromise);
  mocks.registry = {readProject: vi.fn(async () => record), readVerifiedMetadata: vi.fn(async () => ({title: 'Project', description: '', milestones: []}))};
  mocks.escrow = {read: vi.fn(async () => current), authorizedAccount: vi.fn(async () => ({account: creator, chainId: 11155111})),
    selectedProvider: vi.fn(), publicClient: {readContract: vi.fn(async () => true)}, execute: vi.fn()};
  mocks.reviewer = {};
  // This wallet snapshot deliberately remains at the pre-finalization block.
  mocks.account = {wallet: {account: creator, detectedChainId: 11155111}, snapshot: {...review.account!, account: creator, blockNumber: 100n},
    blocked: false, busy: false, refresh: vi.fn(), execute: vi.fn(), tx: {phase: 'idle'}, history: []};
  const approved = review;
  mocks.reviewRead.mockImplementation(async (_g, _id, account, block) => ({...(block === 100n ? approved : review),
    account: {...review.account!, account, blockNumber: block ?? review.blockNumber}}));
});
afterEach(async () => {await act(async () => root.unmount()); document.body.innerHTML = '';});

it.each(['reviewer', 'escrow', 'registry'])('%s refresh reconciles Approved/Active to Released/Completed at the escrow block', async source => {
  await mount();
  expect(text()).toContain('Trạng thái: Đang thực hiện');
  expect(text()).toContain('Milestone 1 · Đã duyệt');
  expect(text()).toContain('Dự án chưa kết thúc');
  expect(button('Chốt ngân sách reviewer').disabled).toBe(true);
  completed();
  if (source === 'registry') await click('Cập nhật dự án');
  else await click('Đọc lại từ chain', source === 'escrow');
  expect(text()).toContain('Trạng thái: Đã hoàn tất');
  expect(text()).toContain('Milestone 1 · Đã chốt');
  expect(text()).toContain('Creator rút tiền (1)');
  expect(button('Creator rút tiền').disabled).toBe(false);
  expect(button('Chốt milestone').disabled).toBe(true);
  expect(text()).not.toContain('Dự án chưa kết thúc');
  expect(button('Chốt ngân sách reviewer').disabled).toBe(false);
  const budget = document.querySelector('[aria-label="Ngân sách reviewer của dự án"]')!;
  expect(budget.textContent).toContain('10 mUSDC');
  expect(budget.textContent).toContain('Đang giữ (số gốc): 0');
  expect(mocks.reviewRead).toHaveBeenLastCalledWith(mocks.reviewer, projectId, creator, 101n);
  expect(document.querySelector('[aria-label="Tổng quan vốn và milestone"]')?.textContent).toContain('Khoản giải ngân đã ghi nhận1 mUSDC');
  // Late historical data remains explicitly historical and cannot restore Active.
  await act(async () => resolveHistory(history));
  expect(document.querySelector('[aria-label="Tổng quan vốn và milestone"]')?.textContent).toContain('Trạng thái: Đã hoàn tất');
  expect(document.querySelector('.historical-project-notice')?.textContent).toContain('Trạng thái: Đang thực hiện');
  expect(button('Chốt ngân sách reviewer').disabled).toBe(false);
  expect((mocks.account as {execute: ReturnType<typeof vi.fn>}).execute).not.toHaveBeenCalled();
  expect((mocks.escrow as {execute: ReturnType<typeof vi.fn>}).execute).not.toHaveBeenCalled();
});

it('drops a late pre-finalization reviewer response after the fresh escrow snapshot wins', async () => {
  let resolveOld!: (value: ProjectReviewSnapshot) => void;
  const old = review;
  mocks.reviewRead.mockImplementationOnce(() => new Promise(resolve => {resolveOld = resolve;}));
  await mount();
  completed();
  await click('Đọc lại từ chain');
  await act(async () => resolveOld(old));
  expect(text()).toContain('Trạng thái: Đã hoàn tất');
  expect(text()).not.toContain('Dự án chưa kết thúc');
  expect(button('Chốt ngân sách reviewer').disabled).toBe(false);
});

it('finalization receipt readback updates both sections without another reviewer action', async () => {
  const escrow = mocks.escrow as {execute: ReturnType<typeof vi.fn>};
  escrow.execute.mockImplementation(async (_account, action, update) => {
    expect(action).toEqual({kind: 'finalize', milestoneId: 0n});
    completed();
    update({phase: 'confirmed', hash: zeroHash});
    return {status: 'success', blockNumber: 101n};
  });
  await mount();
  expect(button('Chốt milestone').disabled).toBe(false);
  await click('Chốt milestone');
  expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  await click('Tiếp tục đến ví');
  expect(text()).toContain('Trạng thái: Đã hoàn tất');
  expect(text()).toContain('Milestone 1 · Đã chốt');
  expect(text()).toContain('Creator rút tiền (1)');
  expect(button('Chốt ngân sách reviewer').disabled).toBe(false);
  expect(mocks.reviewRead).toHaveBeenLastCalledWith(mocks.reviewer, projectId, creator, 101n);
  expect(escrow.execute).toHaveBeenCalledTimes(1);
});

it('keeps the last review data on screen but fails closed when the shared escrow refresh fails', async () => {
  await mount();
  const read = (mocks.escrow as {read: ReturnType<typeof vi.fn>}).read;
  read.mockRejectedValueOnce(new Error('RPC unavailable'));
  await click('Đọc lại từ chain', true);
  expect(text()).toContain('Tạm không đọc được Sepolia');
  // The last read stays visible so a half-typed form is not lost, but nothing in the review panel can be sent.
  expect(text()).toContain('Chưa đọc được trạng thái escrow mới nên chưa thể ký');
  for (const send of document.querySelectorAll<HTMLButtonElement>('[aria-label="Ngân sách reviewer của dự án"] button')) expect(send.disabled).toBe(true);
  expect(button('Chốt milestone').disabled).toBe(true);
  completed();
  await click('Thử lại');
  expect(button('Chốt ngân sách reviewer').disabled).toBe(false);
});
