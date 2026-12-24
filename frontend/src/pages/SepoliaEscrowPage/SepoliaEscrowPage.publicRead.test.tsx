// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {zeroHash} from 'viem';
import {REMEDIATED_STACK} from '../../blockchain/config';
import {UNKNOWN_REVIEWER_TEXT, UNTRUSTED_REVIEWER_TEXT} from '../../blockchain/releases';
import type {OnchainSnapshot} from '../../blockchain/types';
import {SepoliaEscrowPage} from './SepoliaEscrowPage';

const mocks = vi.hoisted(() => ({gateway: undefined as unknown}));
vi.mock('../../blockchain/gateway', async original => ({...await original<typeof import('../../blockchain/gateway')>(), SepoliaGateway: class {constructor() {return mocks.gateway as object;}}}));

const creator = '0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce' as const, stranger = '0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69' as const;
const config = {chainId: 11155111 as const, registryAddress: REMEDIATED_STACK.registry, mockUSDCAddress: REMEDIATED_STACK.token, escrowAddress: '0x4358D56F29aEDb5Ddb630669D830594E16d54F51' as const, escrowDeploymentBlock: 1n, rpcUrl: 'https://rpc.invalid'};
const DAY = 86400n, NOW = 1_800_000_000n;
const milestone = {allocation: 400_000_000n, submissionDeadline: NOW + 20n * DAY, reviewDeadline: 0n, retryDeadline: 0n, rejectionCount: 0, criteriaHash: zeroHash, evidenceHash: zeroHash, evidenceURI: '', state: 0};
const snapshot = (extra: Partial<OnchainSnapshot> = {}): OnchainSnapshot => ({blockNumber: 500n, blockTimestamp: NOW, creator, reviewer: REMEDIATED_STACK.coordinator, enrollmentRegistry: REMEDIATED_STACK.registry, activationDeadline: NOW + 12n * DAY,
  fundingToken: config.mockUSDCAddress, fundingGoal: 1_000_000_000n, fundingDeadline: NOW + 5n * DAY, reviewPeriod: 2n * DAY, retryPeriod: 2n * DAY, projectState: 0, currentMilestoneId: 0n, totalContributed: 250_000_000n, totalReleaseCredited: 0n,
  creatorWithdrawable: 0n, totalCreatorWithdrawn: 0n, remainingRefundPool: 0n, totalRefunded: 0n, milestones: [milestone, {...milestone, allocation: 600_000_000n, submissionDeadline: NOW + 40n * DAY}],
  accountEthBalance: 0n, accountTokenBalance: 0n, accountAllowance: 0n, accountContribution: 0n, accountRefundClaimed: false, ...extra});

let root: Root, read: ReturnType<typeof vi.fn>, authorizedAccount: ReturnType<typeof vi.fn>, walletRequest: ReturnType<typeof vi.fn>;
const text = () => document.body.textContent!;
async function open(state: OnchainSnapshot) {
  read = vi.fn(async () => state); authorizedAccount = vi.fn(async () => ({}));
  mocks.gateway = {read, authorizedAccount, selectedProvider: () => undefined, publicClient: {readContract: vi.fn(async () => true)}, readEvents: vi.fn(async (toBlock: bigint) => ({events: [], fromBlock: toBlock, toBlock})), execute: vi.fn(), connect: vi.fn()};
  await act(async () => root.render(<MemoryRouter><SepoliaEscrowPage projectConfig={config}/></MemoryRouter>));
}
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); sessionStorage.clear(); vi.stubEnv('VITE_APP_PRESENTATION', 'owner-review');
  walletRequest = vi.fn(); vi.stubGlobal('ethereum', {request: walletRequest, isMetaMask: true});
  document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);
});
afterEach(async () => {await act(async () => root.unmount()); document.body.innerHTML = ''; vi.unstubAllEnvs(); vi.unstubAllGlobals();});

it('a visitor without a wallet sees state, funding, every milestone and its deadlines; no wallet is contacted', async () => {
  await open(snapshot());
  expect(read).toHaveBeenCalledWith(undefined);
  expect(text()).toContain('Trạng thái: Đang gọi vốn'); expect(text()).toContain('250 / 1.000 mUSDC');
  expect(document.querySelectorAll('.project-schedule ol > li')).toHaveLength(2);
  expect(text()).toContain('Có thể kích hoạt tới'); expect(text()).not.toContain('Chưa đọc được dữ liệu');
  expect(authorizedAccount).not.toHaveBeenCalled(); expect(walletRequest).not.toHaveBeenCalled();
  expect(document.querySelector('[data-testid="reviewer-warning"]')).toBeNull();
});
it('an overdue activation is visible without a wallet', async () => {
  await open(snapshot({totalContributed: 1_000_000_000n, blockTimestamp: NOW + 12n * DAY + 1n}));
  expect(document.querySelector('[data-testid="activation-overdue"]')).not.toBeNull(); expect(walletRequest).not.toHaveBeenCalled();
});
it('F8: a foreign reviewer, a foreign Registry and an unread binding each show a warning', async () => {
  for (const [extra, warning] of [[{reviewer: stranger}, UNTRUSTED_REVIEWER_TEXT], [{enrollmentRegistry: stranger}, UNTRUSTED_REVIEWER_TEXT], [{enrollmentRegistry: undefined}, UNKNOWN_REVIEWER_TEXT]] as const) {
    await open(snapshot(extra)); expect(document.querySelector('[data-testid="reviewer-warning"]')?.textContent).toContain(warning);
    await act(async () => root.unmount()); sessionStorage.clear(); root = createRoot(document.getElementById('root')!);
  }
});
