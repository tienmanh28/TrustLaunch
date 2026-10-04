import {describe, it, expect, vi} from 'vitest';
import type {Address, Hex} from 'viem';
import {readPortfolio} from './portfolio';
import type {RegistryGateway, RegistryProject} from './registryGateway';
import type {SepoliaGateway} from './gateway';
import type {OnchainSnapshot} from './types';
const account = `0x${'a'.repeat(40)}` as Address;
const other = `0x${'b'.repeat(40)}` as Address;
function setup(count = 21) {
  const ids = Array.from({length: count}, (_, i) => `0x${i.toString(16).padStart(64, '0')}` as Hex);
  const client = {getBalance: vi.fn(async () => 10n), readContract: vi.fn(async (args: {functionName: string}) => (args.functionName === 'remainingRefundPrincipal' ? 3n : 50n) as bigint)};
  const registry = {config: {chainId: 11155111, mockUSDCAddress: other}, publicClient: client,
    listProjectIds: vi.fn(async (start = 0n) => ({projectIds: ids.slice(Number(start), Number(start) + 20), total: BigInt(count), snapshotBlock: 100n})),
    readProject: vi.fn(async (id: Hex) => ({projectId: id, escrow: other, creator: id === ids[0] ? account : other, snapshotBlock: 100n} as RegistryProject))};
  const read = vi.fn(async () => ({blockNumber: 100n, account, creator: other, accountContribution: 2n, creatorWithdrawable: 7n,
    projectState: 2, accountRefundClaimed: false, remainingRefundPool: 5n} as OnchainSnapshot));
  const factory = (project: RegistryProject) => ({read: async (...args: unknown[]) => ({...await read(), creator: project.creator})} as unknown as SepoliaGateway);
  return {registry: registry as unknown as RegistryGateway, client, read, factory};
}
describe('live selected-account portfolio', () => {
  it('includes post-first-page projects, pins every read, and does not duplicate wallet balances', async () => {
    const {registry, factory, client} = setup();
    const result = await readPortfolio(registry, account, factory);
    expect(result.contributed).toHaveLength(21); expect(result.created).toHaveLength(1);
    expect(result.contributedTotal).toBe(42n); expect(result.refundClaimable).toBe(63n);
    expect(result.tokenBalance).toBe(50n); expect(client.getBalance).toHaveBeenCalledTimes(1);
    expect(registry.listProjectIds).toHaveBeenLastCalledWith(20n, 20n, 100n);
    expect(registry.readProject).toHaveBeenLastCalledWith(result.contributed[20].project.projectId, 100n);
  });
  it('reads balances even with no projects', async () => {
    const {registry, factory} = setup(0); const result = await readPortfolio(registry, account, factory);
    expect(result.tokenBalance).toBe(50n); expect(result.contributedTotal).toBe(0n);
  });
  it('fails the aggregate when one escrow fails or account changes', async () => {
    const {registry, factory, read} = setup(2); read.mockRejectedValueOnce(new Error('RPC unavailable'));
    await expect(readPortfolio(registry, account, factory)).rejects.toThrow('RPC unavailable');
    read.mockResolvedValue({blockNumber: 100n, account: other} as OnchainSnapshot);
    await expect(readPortfolio(registry, account, factory)).rejects.toThrow('mismatch');
  });
  it('uses the remaining pool for the last refund claimant and excludes already claimed refunds', async () => {
    const {registry, factory, client, read} = setup(1);
    client.readContract.mockResolvedValue(2n);
    expect((await readPortfolio(registry, account, factory)).refundClaimable).toBe(5n);
    read.mockResolvedValue({blockNumber: 100n, account, creator: account, accountContribution: 2n, creatorWithdrawable: 7n, projectState: 2, accountRefundClaimed: true} as OnchainSnapshot);
    expect((await readPortfolio(registry, account, factory)).refundClaimable).toBe(0n);
  });
});
