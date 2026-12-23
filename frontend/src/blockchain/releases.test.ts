import {beforeEach, describe, expect, it, vi} from 'vitest';
import {zeroAddress} from 'viem';

vi.mock('./deploymentBundle.json', async () => ({default: (await import('./deployments.test-support')).v2TestBundle()}));
import {readLegacyRegistryConfig, readRegistryConfig, readReviewerConfig, REMEDIATED_STACK} from './config';
import {readReleaseContributionGuard, contributionGuardMessage} from './contributionGuard';
import {readCredentialConfig} from './credential';
import {milestoneEscrowAbi} from './abi';
import {V2_TEST_STACK as V2} from './deployments.test-support';
import {SepoliaGateway} from './gateway';
import {RegistryGateway} from './registryGateway';
import {releaseInfo, reviewerConfigFor, reviewerTrust, SUPERSEDED_CREATE_TEXT} from './releases';

// Every test here runs with a chain index that marks v2 as current on Sepolia.
const account = `0x${'a'.repeat(40)}` as const, other = `0x${'b'.repeat(40)}` as const, escrow = `0x${'e'.repeat(40)}` as const;
const H48 = 172_800n;
const v1Config = {chainId: 11155111, escrowAddress: escrow, registryAddress: REMEDIATED_STACK.registry} as const;
const v2Config = {chainId: 11155111, escrowAddress: escrow, registryAddress: V2.registry} as const;
const snapshot = (over = {}) => ({reviewer: V2.coordinator, enrollmentRegistry: V2.registry, reviewPeriod: H48, retryPeriod: H48, blockNumber: 5n, ...over}) as never;
const reader = (enrolled = true) => ({readContract: vi.fn(async ({functionName}: {functionName: string}) => functionName === 'isEnrolledEscrow' ? enrolled : H48)});
beforeEach(() => {vi.unstubAllEnvs();});

describe('configuration once v2 is current', () => {
  it('defaults to the manifest addresses and still reads v1 on request', () => {
    expect(readRegistryConfig()).toMatchObject({registryAddress: V2.registry, registryDeploymentBlock: 100n, mockUSDCAddress: V2.fundingToken});
    expect(readReviewerConfig()).toMatchObject({coordinatorAddress: V2.coordinator, stakingAddress: V2.staking, coordinatorDeploymentBlock: 100n});
    vi.stubEnv('DEV', false);
    expect(readRegistryConfig('v1')).toMatchObject({registryAddress: REMEDIATED_STACK.registry});
    expect(readReviewerConfig('v1')).toMatchObject({coordinatorAddress: REMEDIATED_STACK.coordinator});
  });
  it('the mint configuration comes from the manifest, and only in the Full DApp', () => {
    vi.stubEnv('VITE_APP_PRESENTATION', 'full-dapp');
    expect(readCredentialConfig()).toMatchObject({credentialAddress: V2.credential, registryAddress: V2.registry, coordinatorAddress: V2.coordinator});
    vi.stubEnv('VITE_APP_PRESENTATION', 'owner-review');
    expect(readCredentialConfig()).toBeNull();
  });
  it('the ABIs in use are the manifest ones', () => {
    expect(milestoneEscrowAbi.some(item => item.type === 'function' && (item.name as string) === 'MAX_PROJECT_DURATION')).toBe(true);
  });
});

describe('releaseInfo', () => {
  it('v1, the legacy Registry and the standalone escrow are all superseded; v2 is not', () => {
    expect(releaseInfo(v2Config)).toEqual({release: 'v2', superseded: false, registry: V2.registry, coordinator: V2.coordinator});
    expect(releaseInfo(v1Config)).toMatchObject({release: 'v1', superseded: true, coordinator: REMEDIATED_STACK.coordinator});
    expect(releaseInfo(readLegacyRegistryConfig()!)).toEqual({release: 'legacy', superseded: true});
    expect(releaseInfo({chainId: 11155111})).toEqual({release: 'legacy', superseded: true});
  });
  it('picks the reviewer stack of the same release', () => {
    expect(reviewerConfigFor(v2Config)?.coordinatorAddress).toBe(V2.coordinator);
    vi.stubEnv('DEV', false);
    expect(reviewerConfigFor(v1Config)?.coordinatorAddress).toBe(REMEDIATED_STACK.coordinator);
  });
});

describe('F8 reviewerTrust', () => {
  const stack = releaseInfo(v2Config);
  it('needs both addresses to match', () => {
    expect(reviewerTrust({reviewer: V2.coordinator, enrollmentRegistry: V2.registry}, stack)).toBe('trusted');
    expect(reviewerTrust({reviewer: V2.coordinator.toLowerCase() as typeof account, enrollmentRegistry: V2.registry}, stack)).toBe('trusted');
    expect(reviewerTrust({reviewer: other, enrollmentRegistry: V2.registry}, stack)).toBe('untrusted');
    expect(reviewerTrust({reviewer: V2.coordinator, enrollmentRegistry: zeroAddress}, stack)).toBe('untrusted');
    expect(reviewerTrust({reviewer: V2.coordinator, enrollmentRegistry: null}, stack)).toBe('untrusted');
  });
  it('is unknown, never trusted, when anything was not read', () => {
    expect(reviewerTrust({reviewer: V2.coordinator}, stack)).toBe('unknown');
    expect(reviewerTrust({enrollmentRegistry: V2.registry}, stack)).toBe('unknown');
    expect(reviewerTrust({reviewer: V2.coordinator, enrollmentRegistry: V2.registry}, {})).toBe('unknown');
  });
});

describe('readReleaseContributionGuard', () => {
  it('v1 takes no new money, whatever the chain says about the project', async () => {
    const client = reader();
    const guard = await readReleaseContributionGuard(client as never, v1Config, snapshot({reviewer: REMEDIATED_STACK.coordinator, enrollmentRegistry: REMEDIATED_STACK.registry}));
    expect(guard).toEqual({status: 'blocked', reason: 'superseded'});
    expect(contributionGuardMessage(guard)).toContain('đã được thay thế');
    expect(client.readContract).not.toHaveBeenCalled();
  });
  it('v2 opens only for an enrolled project of the TrustLaunch Coordinator', async () => {
    await expect(readReleaseContributionGuard(reader() as never, v2Config, snapshot())).resolves.toEqual({status: 'allowed', enrollmentRequired: true});
    await expect(readReleaseContributionGuard(reader(false) as never, v2Config, snapshot())).resolves.toEqual({status: 'blocked', reason: 'not-enrolled'});
  });
  it.each([['wallet reviewer', {reviewer: other, enrollmentRegistry: zeroAddress}], ['foreign coordinator', {reviewer: other}], ['foreign Registry', {enrollmentRegistry: other}]])('v2 blocks a %s', async (_, over) => {
    const guard = await readReleaseContributionGuard(reader() as never, v2Config, snapshot(over));
    expect(guard).toEqual({status: 'blocked', reason: 'untrusted-reviewer'});
    expect(contributionGuardMessage(guard)).toContain('không phải Coordinator của TrustLaunch');
  });
  it('v2 blocks when the enrollmentRegistry read failed', async () => {
    await expect(readReleaseContributionGuard(reader() as never, v2Config, snapshot({enrollmentRegistry: undefined}))).resolves.toEqual({status: 'blocked', reason: 'read-failed'});
  });
});

describe('transaction layer', () => {
  function connected(config: typeof v1Config | typeof v2Config, read: unknown) {
    const provider = {request: vi.fn(async ({method}: {method: string}) => method === 'eth_chainId' ? '0xaa36a7' : method === 'eth_accounts' || method === 'eth_requestAccounts' ? [account] : `0x${'1'.repeat(64)}`)};
    vi.stubGlobal('window', Object.assign(new EventTarget(), {ethereum: provider}));
    vi.stubEnv('VITE_APP_PRESENTATION', 'full-dapp');
    const gateway = new SepoliaGateway({...config, mockUSDCAddress: V2.fundingToken, escrowDeploymentBlock: 1n});
    vi.spyOn(gateway.publicClient, 'getChainId').mockResolvedValue(11155111);
    vi.spyOn(gateway, 'read').mockResolvedValue(read as never);
    const simulate = vi.spyOn(gateway.publicClient, 'simulateContract').mockRejectedValue(new Error('simulate reached'));
    return {gateway, provider, simulate};
  }
  const sent = (provider: {request: ReturnType<typeof vi.fn>}) => provider.request.mock.calls.filter(([call]) => call.method === 'eth_sendTransaction');

  it.each([['contribute', {kind: 'contribute', amount: 1n}], ['approve', {kind: 'approve', amount: 1n}]] as const)('refuses %s on a superseded escrow before simulation', async (_, action) => {
    const {gateway, provider, simulate} = connected(v1Config, snapshot());
    await gateway.connect();
    await expect(gateway.execute(account, action, () => {})).rejects.toThrow('đã được thay thế');
    expect(simulate).not.toHaveBeenCalled(); expect(sent(provider)).toHaveLength(0);
  });
  it('refuses approve and contribute on a v2 escrow with a foreign reviewer', async () => {
    const {gateway, simulate} = connected(v2Config, snapshot({reviewer: other}));
    await gateway.connect();
    for (const kind of ['contribute', 'approve'] as const) await expect(gateway.execute(account, {kind, amount: 1n}, () => {})).rejects.toThrow('không phải Coordinator');
    expect(simulate).not.toHaveBeenCalled();
  });
  it('leaves refund, withdrawal and revoking an allowance open on a superseded escrow', async () => {
    const {gateway, simulate} = connected(v1Config, snapshot());
    await gateway.connect();
    for (const action of [{kind: 'triggerFundingRefund'}, {kind: 'claimRefund'}, {kind: 'withdraw'}, {kind: 'approve', amount: 0n}] as const)
      await expect(gateway.execute(account, action, () => {})).rejects.toThrow('simulate reached');
    expect(simulate).toHaveBeenCalledTimes(4);
  });
  it('refuses to create a project in a superseded Registry before touching a wallet', async () => {
    const request = vi.fn();
    const gateway = new RegistryGateway({chainId: 11155111, registryAddress: REMEDIATED_STACK.registry, registryDeploymentBlock: 1n, mockUSDCAddress: V2.fundingToken});
    await expect(gateway.createProject(account, {} as never, () => {}, {request} as never)).rejects.toThrow(SUPERSEDED_CREATE_TEXT);
    expect(request).not.toHaveBeenCalled();
  });
});
