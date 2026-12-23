import {afterEach, expect, it, vi} from 'vitest';
import {readRegistryConfig, readReviewerConfig, readLegacyRegistryConfig, REMEDIATED_STACK} from './config';
import {isSnapshotNotApplicable, loadHistoricalSnapshot} from './historicalSnapshot';
import {readFileSync} from 'node:fs';

// These tests describe v1 while it was the current release; v2 has its own (*.release.test.tsx, releases.test.ts).
vi.mock('./deploymentBundle.json', async () => ({default: (await import('./deployments.test-support')).v1TestBundle()}));
afterEach(() => vi.unstubAllEnvs());
it('uses the verified production stack even when build variables name obsolete contracts or Anvil', () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_ONCHAIN_CHAIN_ID', '31337');
  for (const key of ['VITE_SEPOLIA_REGISTRY_ADDRESS', 'VITE_SEPOLIA_MOCK_USDC_ADDRESS', 'VITE_SEPOLIA_REVIEWER_STAKING_ADDRESS', 'VITE_SEPOLIA_REVIEW_COORDINATOR_ADDRESS']) vi.stubEnv(key, `0x${'d'.repeat(40)}`);
  vi.stubEnv('VITE_SEPOLIA_REGISTRY_DEPLOYMENT_BLOCK', '1');
  vi.stubEnv('VITE_SEPOLIA_REVIEW_COORDINATOR_DEPLOYMENT_BLOCK', '1');
  expect(readReviewerConfig()).toMatchObject({chainId:11155111, registryAddress:REMEDIATED_STACK.registry, registryDeploymentBlock:11852376n,
    mockUSDCAddress:REMEDIATED_STACK.token, stakingAddress:REMEDIATED_STACK.staking, coordinatorAddress:REMEDIATED_STACK.coordinator,
    coordinatorDeploymentBlock:11852524n, rpcUrl:undefined});
});
it('works in production without reviewer build variables', () => {
  vi.stubEnv('DEV', false);
  vi.stubEnv('VITE_SEPOLIA_REVIEWER_STAKING_ADDRESS', '');
  vi.stubEnv('VITE_SEPOLIA_REVIEW_COORDINATOR_ADDRESS', '');
  expect(readReviewerConfig()?.coordinatorAddress).toBe(REMEDIATED_STACK.coordinator);
});
it('rejects the old snapshot for canonical discovery and preserves it for the historical Registry', async () => {
  vi.stubEnv('DEV', false);
  const bytes = readFileSync(new URL('../../public/historical/sepolia-v1.json', import.meta.url), 'utf8');
  const fetcher = (async () => new Response(bytes)) as typeof fetch;
  await expect(loadHistoricalSnapshot(readRegistryConfig()!, fetcher)).rejects.toThrow('identity invalid');
  // The v1 snapshot is simply not for the Phase 3 registry: the UI shows a neutral note, not a warning.
  expect(isSnapshotNotApplicable(await loadHistoricalSnapshot(readRegistryConfig()!, fetcher).catch((e: unknown) => e))).toBe(true);
  await expect(loadHistoricalSnapshot(readLegacyRegistryConfig()!, fetcher)).resolves.toMatchObject({registry:readLegacyRegistryConfig()!.registryAddress});
});
