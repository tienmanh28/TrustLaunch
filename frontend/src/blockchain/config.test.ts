import {describe, expect, it, vi} from 'vitest';
import {chainForId, chainLabel, escrowConfigForProject, readRegistryConfig, configuredChainId} from './config';

// These tests describe v1 while it was the current release; v2 has its own (*.release.test.tsx, releases.test.ts).
vi.mock('./deploymentBundle.json', async () => ({default: (await import('./deployments.test-support')).v1TestBundle()}));

describe('Registry project escrow configuration', () => {
  it('pins real production identities and ignores local proxy, secret URL and Anvil overrides', () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_SEPOLIA_RPC_URL', '/api/sepolia-rpc?apiKey=must-not-ship');
    vi.stubEnv('VITE_ONCHAIN_CHAIN_ID', '31337');
    try {
      expect(configuredChainId()).toBe(11155111);
      expect(readRegistryConfig()).toMatchObject({chainId:11155111, rpcUrl:undefined,
        registryAddress:'0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547', registryDeploymentBlock:11852376n});
      expect(() => chainForId(31337)).toThrow(/Unsupported/);
    } finally { vi.unstubAllEnvs(); }
  });
  it('labels and selects explicit local Anvil without treating it as Sepolia', () => {
    expect(chainForId(31337).id).toBe(31337);
    expect(chainLabel(31337)).toBe('Anvil local');
    expect(chainLabel(11155111)).toBe('Sepolia');
    expect(() => chainForId(1)).toThrow(/Unsupported/);
  });
  it('uses the registered escrow and registry deployment as the history lower bound', () => {
    const token = `0x${'1'.repeat(40)}` as const;
    const escrow = `0x${'2'.repeat(40)}` as const;
    expect(escrowConfigForProject({
      chainId: 11155111,
      rpcUrl: 'https://rpc.example',
      registryAddress: `0x${'3'.repeat(40)}`,
      registryDeploymentBlock: 100n,
      mockUSDCAddress: token,
    }, escrow)).toEqual({
      chainId: 11155111,
      rpcUrl: 'https://rpc.example',
      mockUSDCAddress: token,
      escrowAddress: escrow,
      escrowDeploymentBlock: 100n,
      registryAddress: `0x${'3'.repeat(40)}`,
    });
  });
});
