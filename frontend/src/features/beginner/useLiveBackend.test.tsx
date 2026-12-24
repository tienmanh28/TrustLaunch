// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {encodeAbiParameters, encodeEventTopics, type Abi, type Address, type Hash} from 'viem';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {mockUSDCAbi} from '../../blockchain/abi';
import {TransactionFlowError} from '../../blockchain/transactions';
import type {TransactionUpdate} from '../../blockchain/types';
import type {Backend} from './types';

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
const address = (byte: string) => `0x${byte.repeat(20)}` as Address, hash = `0x${'aa'.repeat(32)}` as Hash, projectId = `0x${'01'.repeat(32)}` as Hash, blockHash = `0x${'bb'.repeat(32)}`;
const account = address('11'), token = address('22'), escrow = address('33');
const m = vi.hoisted(() => ({execute: vi.fn(), projects: [] as string[], client: {getTransactionReceipt: vi.fn(), getBlock: vi.fn(), getTransactionCount: vi.fn(), getBlockNumber: vi.fn()}}));
vi.mock('../../app/presentation', async original => ({...await original<object>(), isOwnerReview: () => false}));
vi.mock('../../blockchain/config', async original => ({...await original<object>(), readRegistryConfig: () => ({chainId: 11155111, registryAddress: address('44'), registryDeploymentBlock: 1n, mockUSDCAddress: token}),
  readReviewerConfig: () => ({chainId: 11155111, mockUSDCAddress: token, stakingAddress: address('55'), coordinatorAddress: address('66'), registryAddress: address('44')}), escrowConfigForProject: () => ({chainId: 11155111, mockUSDCAddress: token, escrowAddress: escrow})}));
vi.mock('../../blockchain/gateway', () => ({SepoliaGateway: class {
  authorizedAccount = async () => ({account, chainId: 11155111}); read = async () => ({projectState: 0, fundingDeadline: 0n, blockTimestamp: 1n}); execute = m.execute;
}}));
vi.mock('../../blockchain/registryGateway', () => ({RegistryGateway: class {
  publicClient = m.client; listProjectIds = async () => ({projectIds: m.projects, total: BigInt(m.projects.length), snapshotBlock: 1n});
  readProject = async (id: string) => {if (!id) throw new TypeError('no id'); return {projectId: id, escrow, creator: account, metadataURI: '', metadataHash: hash};}; readVerifiedMetadata = async () => {throw new Error('offline');};
}}));
vi.mock('../../blockchain/reviewerGateway', () => ({ReviewerGateway: class {publicClient = m.client; readForDisplay = async (_: unknown, minimum = 0n) => ({account, blockNumber: minimum > 1n ? minimum : 1n});}}));
vi.mock('../../blockchain/portfolio', () => ({readPortfolio: async () => ({created: [], contributed: []})}));
vi.mock('../../blockchain/walletProvider', async original => ({...await original<object>(), selectWalletProvider: async () => ({provider: {}}), inspectProvider: async () => ({account, detectedChainId: 11155111}), watchProviderChanges: () => () => {}}));
const {useLiveBackend} = await import('./useLiveBackend');

let host: HTMLDivElement, root: Root, backend: Backend;
function Probe() {backend = useLiveBackend('contributor', undefined, () => {}); return null;}
const settle = () => act(async () => {for (let turn = 0; turn < 30; turn++) await Promise.resolve(); await new Promise(resolve => setTimeout(resolve, 0));});
const mined = (logs: unknown[], status = 'success') => ({status, transactionHash: hash, blockNumber: 9n, blockHash, logs});
const claimed = () => ({address: token, topics: encodeEventTopics({abi: mockUSDCAbi as Abi, eventName: 'FaucetClaimed', args: {account}}), data: encodeAbiParameters([{type: 'uint256'}], [1_000_000_000n])});
const faucet = () => act(async () => {await backend.run({via: 'escrow', action: {kind: 'faucet'}}, {operation: 'Faucet', money: ''});});
/** What the gateway reports when the provider stops answering after the wallet sent the transaction, or before it said anything. */
const loses = (phase: 'confirmation_unknown' | 'submission_unknown') => m.execute.mockImplementation(async (_account: Address, _action: unknown, update: (value: TransactionUpdate) => void) => {
  update({phase: 'awaiting_signature'}); const sent = phase === 'confirmation_unknown' ? hash : undefined;
  if (sent) update({phase: 'pending', hash: sent}); update({phase, hash: sent}); throw new TransactionFlowError(phase, new Error('lost'), sent);
});
beforeEach(async () => {
  vi.clearAllMocks(); m.projects = [projectId]; m.client.getBlock.mockResolvedValue({hash: blockHash}); m.client.getBlockNumber.mockResolvedValue(9n); m.client.getTransactionCount.mockResolvedValue(7);
  host = document.createElement('div'); root = createRoot(host); await act(async () => root.render(<Probe/>)); await settle();
});
afterEach(async () => {await act(async () => root.unmount());});

it('never offers made-up words where the signature is real', () => {
  expect(backend.simulated).toBe(false); expect(backend.examples).toBeUndefined(); expect(backend.publish).toBeUndefined();
});
it('reading an unknown result again needs the event of the action, not only a successful transaction', async () => {
  loses('confirmation_unknown'); await faucet(); expect(backend.tx).toMatchObject({phase: 'confirmation_unknown', hash});
  // MetaMask's added protection: the outer transaction succeeds although the inner call did nothing.
  m.client.getTransactionReceipt.mockResolvedValue(mined([])); await act(() => backend.recheck());
  expect(backend.tx.phase).toBe('not_executed'); expect(backend.error?.phase).toBe('not_executed'); expect(m.execute).toHaveBeenCalledTimes(1);
});
it('confirms a late result from its event, and never from a block that left the chain', async () => {
  loses('confirmation_unknown'); await faucet();
  m.client.getTransactionReceipt.mockResolvedValue(mined([claimed()])); m.client.getBlock.mockResolvedValueOnce({hash: `0x${'cc'.repeat(32)}`}); await act(() => backend.recheck());
  expect(backend.tx.phase).toBe('confirmation_unknown');
  await act(() => backend.recheck()); expect(backend.tx.phase).toBe('confirmed'); expect(backend.error).toBeUndefined();
});
it('keeps a second signature locked while the chain shows that the wallet did send something', async () => {
  loses('submission_unknown'); await faucet(); expect(backend.tx.phase).toBe('submission_unknown');
  m.client.getTransactionCount.mockImplementation(async ({blockTag}: {blockTag?: string}) => blockTag === 'pending' ? 8 : 7);
  await act(async () => {await backend.dismissError();}); expect(backend.error?.phase).toBe('submission_unknown');
  await faucet(); expect(m.execute).toHaveBeenCalledTimes(1);
  m.client.getTransactionCount.mockRejectedValue(new Error('offline')); await act(async () => {await backend.dismissError();});
  await faucet(); expect(m.execute).toHaveBeenCalledTimes(1);
});
it('unlocks once the wallet sent nothing, or what it sent is already in the numbers on screen', async () => {
  loses('submission_unknown'); await faucet(); await act(async () => {await backend.dismissError();}); expect([backend.tx.phase, backend.error]).toEqual(['idle', undefined]);
  await faucet(); expect(m.execute).toHaveBeenCalledTimes(2);
  m.client.getTransactionCount.mockResolvedValue(8); await act(async () => {await backend.dismissError();}); expect(backend.tx.phase).toBe('idle');
});
it('says why the test token is not available when the registry has no project yet', async () => {
  m.projects = []; await faucet(); expect(m.execute).not.toHaveBeenCalled(); expect(backend.error?.text).toContain('chưa có dự án nào');
});
