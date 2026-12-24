import {beforeEach, expect, it, vi} from 'vitest';
import {address, digest, escrow, historyFlow, historyIdentity, project} from './reviewerHistory.test-support';

// A chain whose v2 manifest names exactly the stack of the history fixtures, deployed at block 1.
// Written out here because importing the fixtures inside the mock would import this very bundle again and never finish.
vi.mock('./deploymentBundle.json', async () => {
  const bundle = (await import('./deployments.test-support')).v2TestBundle(31337), manifest = bundle.chains[31337].v2.manifest;
  const at = (n: number) => `0x${n.toString(16).padStart(40, '0')}`;
  manifest.fundingToken = at(4);
  Object.assign(manifest.contracts.projectRegistry, {address: at(1), blockNumber: 1}); Object.assign(manifest.contracts.reviewCoordinator, {address: at(2), blockNumber: 1});
  Object.assign(manifest.contracts.reviewerStaking, {address: at(3), blockNumber: 1});
  return {default: bundle};
});
import {HistoryUnavailable, readCanonicalReviewerHistory, readProjectFinancialHistory} from './canonicalFinancialHistory';
import type {ReviewerGateway} from './reviewerGateway';

const client = {getChainId: vi.fn(), getBlock: vi.fn(), getLogs: vi.fn(), readContract: vi.fn()};
const config = {chainId: historyIdentity.chainId, registryAddress: historyIdentity.registry, registryDeploymentBlock: 1n, mockUSDCAddress: historyIdentity.token,
  coordinatorAddress: historyIdentity.coordinator, stakingAddress: historyIdentity.staking, coordinatorDeploymentBlock: 1n};
const gateway = {config, publicClient: client} as unknown as ReviewerGateway;
const signal = () => new AbortController().signal;
const FINALIZED = 9n;
beforeEach(() => {
  vi.resetAllMocks(); vi.stubGlobal('fetch', vi.fn());
  client.getChainId.mockResolvedValue(historyIdentity.chainId);
  client.getBlock.mockImplementation(async ({blockNumber}) => ({number: blockNumber ?? FINALIZED, hash: digest(Number(blockNumber ?? FINALIZED))}));
  client.getLogs.mockImplementation(async ({address: from}: {address: string[]}) => historyFlow().map(log => ({...log, blockNumber: BigInt(log.blockNumber), removed: false})).filter(log => from.includes(log.address)));
  client.readContract.mockImplementation(async ({functionName}) => functionName === 'policyHash' ? historyIdentity.policyHash : 10_000_000n);
});

it('reads the history of the v2 deployment from its own events, without the v1 snapshot file', async () => {
  const read = await readProjectFinancialHistory(gateway, project, escrow, signal());
  expect(fetch).not.toHaveBeenCalled(); expect(read.snapshot.identity).toEqual(historyIdentity); expect(read.snapshot.throughBlock).toBe('9');
  expect(client.getLogs.mock.calls[0][0].fromBlock).toBe(1n);
  expect(read.entries.find(e => e.category === 'REWARD_EARNED')?.amount).toBe('10000000');
});
it('still rejects a stack that is neither v1 nor the v2 of the manifest', async () => {
  const other = {config: {...config, stakingAddress: address(77)}, publicClient: client} as unknown as ReviewerGateway;
  await expect(readCanonicalReviewerHistory(other, signal())).rejects.toThrow('deployment'); expect(client.getLogs).not.toHaveBeenCalled();
});
it('fails when the chain or an enrolled policy disagrees with the deployment', async () => {
  client.getChainId.mockResolvedValue(1); await expect(readCanonicalReviewerHistory(gateway, signal())).rejects.toThrow('canonical');
  client.getChainId.mockResolvedValue(historyIdentity.chainId); client.readContract.mockImplementation(async ({functionName}) => functionName === 'policyHash' ? digest(5) : 10_000_000n);
  await expect(readCanonicalReviewerHistory(gateway, signal())).rejects.toThrow('policy');
});
it('separates "nothing to show yet" from a failed verification', async () => {
  await expect(readProjectFinancialHistory(gateway, digest(4242), escrow, signal())).rejects.toBeInstanceOf(HistoryUnavailable);
  const foreign = await readProjectFinancialHistory(gateway, project, address(88), signal()).catch(error => error);
  expect(foreign).toBeInstanceOf(Error); expect(foreign).not.toBeInstanceOf(HistoryUnavailable);
  client.getBlock.mockImplementation(async ({blockNumber}) => ({number: blockNumber ?? 900_000n, hash: digest(Number(blockNumber ?? 900_000n))}));
  await expect(readCanonicalReviewerHistory(gateway, signal())).rejects.toBeInstanceOf(HistoryUnavailable);
});
