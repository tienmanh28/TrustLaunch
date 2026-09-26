import {describe, expect, it, vi} from 'vitest';
import type {EIP1193Provider} from 'viem';
import {prepareProjectMetadata} from './registry';
import {RegistryGateway} from './registryGateway';

const registryAddress = `0x${'1'.repeat(40)}` as const;
const tokenAddress = `0x${'2'.repeat(40)}` as const;
const escrowAddress = `0x${'3'.repeat(40)}` as const;
const creator = `0x${'4'.repeat(40)}` as const;
const projectId = `0x${'5'.repeat(64)}` as const;

describe('RegistryGateway', () => {
  it('reads a bounded project page at one snapshot block', async () => {
    const gateway = new RegistryGateway({chainId: 11155111, registryAddress, registryDeploymentBlock: 10n, mockUSDCAddress: tokenAddress});
    vi.spyOn(gateway.publicClient, 'getChainId').mockResolvedValue(11155111);
    vi.spyOn(gateway.publicClient, 'getBlockNumber').mockResolvedValue(200n);
    vi.spyOn(gateway.publicClient, 'getCode').mockResolvedValue('0x6000');
    const readContract = vi.spyOn(gateway.publicClient, 'readContract').mockImplementation(async (call: any) => {
      if (call.functionName === 'fundingToken') return tokenAddress;
      if (call.functionName === 'projectCount') return 2n;
      if (call.functionName === 'projectIdAt') return projectId;
      throw new Error('Unexpected read');
    });
    await expect(gateway.listProjectIds(1n)).resolves.toEqual({projectIds: [projectId], total: 2n, snapshotBlock: 200n});
    expect(readContract).toHaveBeenCalledWith(expect.objectContaining({functionName: 'projectIdAt', args: [1n], blockNumber: 200n}));
    await expect(gateway.listProjectIds(0n, 21n)).rejects.toThrow(/không hợp lệ/);
  });

  it('rejects an RPC chain mismatch before reading Registry data', async () => {
    const gateway = new RegistryGateway({chainId: 11155111, registryAddress, registryDeploymentBlock: 10n, mockUSDCAddress: tokenAddress});
    vi.spyOn(gateway.publicClient, 'getChainId').mockResolvedValue(31337);
    const readContract = vi.spyOn(gateway.publicClient, 'readContract');
    await expect(gateway.listProjectIds()).rejects.toThrow(/RPC trả chain 31337/);
    expect(readContract).not.toHaveBeenCalled();
  });

  it('resolves a project from one block and verifies its independent escrow', async () => {
    const gateway = new RegistryGateway({chainId: 11155111, registryAddress, registryDeploymentBlock: 10n, mockUSDCAddress: tokenAddress});
    vi.spyOn(gateway.publicClient, 'getChainId').mockResolvedValue(11155111);
    vi.spyOn(gateway.publicClient, 'getBlockNumber').mockResolvedValue(100n);
    const getCode = vi.spyOn(gateway.publicClient, 'getCode').mockResolvedValue('0x6000');
    const readContract = vi.spyOn(gateway.publicClient, 'readContract').mockImplementation(async (call: any) => {
      switch (call.functionName) {
        case 'fundingToken': return tokenAddress;
        case 'getProject': return {creator, escrow: escrowAddress, slugHash: projectId, metadataHash: projectId, metadataURI: 'ipfs://example'};
        case 'projectIdByEscrow': return projectId;
        case 'creator': return creator;
        default: throw new Error('Unexpected read');
      }
    });
    await expect(gateway.readProject(projectId)).resolves.toMatchObject({projectId, creator, escrow: escrowAddress, snapshotBlock: 100n});
    expect(getCode).toHaveBeenCalledWith({address: registryAddress, blockNumber: 100n});
    expect(getCode).toHaveBeenCalledWith({address: escrowAddress, blockNumber: 100n});
    for (const [call] of readContract.mock.calls) expect(call.blockNumber).toBe(100n);
  });

  it('rejects a registry configured for a different funding token', async () => {
    const gateway = new RegistryGateway({chainId: 11155111, registryAddress, registryDeploymentBlock: 10n, mockUSDCAddress: tokenAddress});
    vi.spyOn(gateway.publicClient, 'getChainId').mockResolvedValue(11155111);
    vi.spyOn(gateway.publicClient, 'getBlockNumber').mockResolvedValue(100n);
    vi.spyOn(gateway.publicClient, 'getCode').mockResolvedValue('0x6000');
    vi.spyOn(gateway.publicClient, 'readContract').mockImplementation(async (call: any) => {
      if (call.functionName === 'fundingToken') return registryAddress;
      return {creator, escrow: escrowAddress, slugHash: projectId, metadataHash: projectId, metadataURI: 'ipfs://example'};
    });
    await expect(gateway.readProject(projectId)).rejects.toThrow(/không khớp cấu hình/);
  });

  it('rejects metadata whose criteria differ from the escrow commitment', async () => {
    const gateway = new RegistryGateway({chainId: 11155111, registryAddress, registryDeploymentBlock: 10n, mockUSDCAddress: tokenAddress});
    vi.spyOn(gateway.publicClient, 'getChainId').mockResolvedValue(11155111);
    const metadata = {version: 1 as const, title: 'Research', description: 'Test', milestones: [{criteria: 'Deliver report'}]};
    const prepared = prepareProjectMetadata(metadata);
    vi.stubGlobal('fetch', vi.fn(async () => ({ok: true, arrayBuffer: async () => prepared.bytes.buffer})));
    vi.spyOn(gateway.publicClient, 'readContract').mockImplementation(async (call: any) => {
      if (call.functionName === 'milestoneCount') return 1n;
      return {criteriaHash: projectId};
    });
    await expect(gateway.readVerifiedMetadata({
      projectId, creator, escrow: escrowAddress, slugHash: projectId,
      metadataHash: prepared.hash, metadataURI: 'https://example.test/metadata.json', snapshotBlock: 100n,
    })).rejects.toThrow(/Tiêu chí/);
    vi.unstubAllGlobals();
  });

  it('does not ask for a transaction when Registry token differs from configuration', async () => {
    const gateway = new RegistryGateway({chainId: 11155111, registryAddress, registryDeploymentBlock: 10n, mockUSDCAddress: tokenAddress});
    vi.spyOn(gateway.publicClient, 'getChainId').mockResolvedValue(11155111);
    vi.stubGlobal('window', {ethereum: {request: async ({method}: {method: string}) => {
      if (method === 'eth_chainId') return '0xaa36a7';
      if (method === 'eth_accounts') return [creator];
      throw new Error(`Unexpected wallet method: ${method}`);
    }}});
    vi.spyOn(gateway.publicClient, 'getBlockNumber').mockResolvedValue(100n);
    vi.spyOn(gateway.publicClient, 'getCode').mockResolvedValue('0x6000');
    vi.spyOn(gateway.publicClient, 'readContract').mockResolvedValue(registryAddress as never);
    const simulate = vi.spyOn(gateway.publicClient, 'simulateContract');
    await expect(gateway.createProject(creator, {
      slug: 'research-alpha', reviewer: tokenAddress, fundingGoal: 100n, fundingDeadline: 200n,
      reviewPeriod: 10n, retryPeriod: 10n, metadataHash: projectId, metadataURI: 'ipfs://example',
      milestones: [{allocation: 100n, submissionDeadline: 300n, criteriaHash: projectId}],
    }, () => {})).rejects.toThrow(/Registry hoặc funding token/);
    expect(simulate).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe('RegistryGateway selected wallet provider', () => {
  it('uses the provider selected by the form even when window.ethereum points to another wallet', async () => {
    const gateway = new RegistryGateway({chainId: 11155111, registryAddress, registryDeploymentBlock: 10n, mockUSDCAddress: tokenAddress});
    vi.spyOn(gateway.publicClient, 'getChainId').mockResolvedValue(11155111);
    vi.spyOn(gateway.publicClient, 'getBlockNumber').mockResolvedValue(100n);
    vi.spyOn(gateway.publicClient, 'getCode').mockResolvedValue('0x6000');
    vi.spyOn(gateway.publicClient, 'readContract').mockResolvedValue(tokenAddress as never);
    vi.spyOn(gateway.publicClient, 'simulateContract').mockRejectedValue(new Error('Stopped before signature'));
    const wrongGlobal = {request: vi.fn(async () => '0x1')};
    const selected = {request: vi.fn(async ({method}: {method: string}) => {
      if (method === 'eth_chainId') return '0xaa36a7';
      if (method === 'eth_accounts') return [creator];
      throw new Error(`Unexpected ${method}`);
    })};
    vi.stubGlobal('window', {ethereum: wrongGlobal});
    await expect(gateway.createProject(creator, {
      slug: 'provider-test', reviewer: tokenAddress, fundingGoal: 100n, fundingDeadline: 200n,
      reviewPeriod: 10n, retryPeriod: 10n, metadataHash: projectId, metadataURI: 'ipfs://example',
      milestones: [{allocation: 100n, submissionDeadline: 300n, criteriaHash: projectId}],
    }, () => {}, selected as unknown as EIP1193Provider)).rejects.toThrow('Stopped before signature');
    expect(selected.request.mock.calls.map(([request]) => request.method)).toEqual(['eth_chainId', 'eth_accounts']);
    expect(wrongGlobal.request).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
