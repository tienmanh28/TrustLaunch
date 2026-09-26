import {describe, expect, it} from 'vitest';
import {chainForId, chainLabel, escrowConfigForProject} from './config';

describe('Registry project escrow configuration', () => {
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
    });
  });
});
