import {describe, expect, it, vi} from 'vitest';
import {encodeAbiParameters, encodeEventTopics, type EIP1193Provider} from 'viem';
import {prepareProjectMetadata, projectRegistryAbi, projectIdFor} from './registry';
import {RegistryGateway} from './registryGateway';

// These tests describe v1 while it was the current release; v2 has its own (*.release.test.tsx, releases.test.ts).
vi.mock('./deploymentBundle.json', async () => ({default: (await import('./deployments.test-support')).v1TestBundle()}));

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

  it('shares Registry identity verification across reads pinned to the same block', async () => {
    const gateway = new RegistryGateway({chainId:11155111, registryAddress, registryDeploymentBlock:10n, mockUSDCAddress:tokenAddress});
    vi.spyOn(gateway.publicClient, 'getChainId').mockResolvedValue(11155111);
    vi.spyOn(gateway.publicClient, 'getBlockNumber').mockResolvedValue(200n);
    const code = vi.spyOn(gateway.publicClient, 'getCode').mockResolvedValue('0x6000');
    const read = vi.spyOn(gateway.publicClient, 'readContract').mockImplementation(async (call:any) => call.functionName === 'fundingToken' ? tokenAddress : 0n);
    await Promise.all([gateway.listProjectIds(), gateway.listProjectIds()]);
    expect(code).toHaveBeenCalledTimes(1);
    expect(read.mock.calls.filter(([call]) => call.functionName === 'fundingToken')).toHaveLength(1);
  });

  it('keeps submitted hash on failed post-receipt Registry readback and never resends', async () => {
    const gateway = new RegistryGateway({chainId:11155111, registryAddress, registryDeploymentBlock:10n, mockUSDCAddress:tokenAddress});
    const input = {slug:'receipt-unknown', reviewer:tokenAddress, fundingGoal:100n, fundingDeadline:200n,
      reviewPeriod:10n, retryPeriod:10n, metadataHash:projectId, metadataURI:'ipfs://example',
      milestones:[{allocation:100n, submissionDeadline:300n, criteriaHash:projectId}]};
    const hash = `0x${'a'.repeat(64)}` as const;
    const expectedId = projectIdFor(creator, input.slug);
    vi.spyOn(gateway.publicClient, 'getChainId').mockResolvedValue(11155111);
    vi.spyOn(gateway.publicClient, 'getBlockNumber').mockResolvedValue(100n);
    vi.spyOn(gateway.publicClient, 'getCode').mockResolvedValue('0x6000');
    vi.spyOn(gateway.publicClient, 'readContract').mockResolvedValue(tokenAddress as never);
    vi.spyOn(gateway.publicClient, 'simulateContract').mockResolvedValue({request:{account:creator,
      address:registryAddress, abi:projectRegistryAbi, functionName:'createProject', args:[input]}} as never);
    vi.spyOn(gateway.publicClient, 'getBlock').mockResolvedValue({number:100n, hash:projectId} as never);
    vi.spyOn(gateway.publicClient, 'waitForTransactionReceipt').mockResolvedValue({status:'success', transactionHash:hash, blockNumber:100n, blockHash:projectId,
      logs:[{address:registryAddress,
        topics:encodeEventTopics({abi:projectRegistryAbi,eventName:'ProjectCreated',args:{projectId:expectedId,creator,escrow:escrowAddress}}),
        data:encodeAbiParameters([{type:'bytes32'},{type:'bytes32'},{type:'string'}],[projectId,projectId,input.metadataURI])}]} as never);
    vi.spyOn(gateway, 'readProject').mockRejectedValue(new Error('readback timeout'));
    const provider = {request:vi.fn(async ({method}:{method:string}) => {
      if (method === 'eth_chainId') return '0xaa36a7';
      if (method === 'eth_accounts') return [creator];
      if (method === 'eth_sendTransaction') return hash;
      throw new Error(`Unexpected ${method}`);
    })};
    const updates = vi.fn();
    await expect(gateway.createProject(creator,input,updates,provider as unknown as EIP1193Provider))
      .rejects.toMatchObject({phase:'confirmation_unknown', hash});
    expect(updates).toHaveBeenLastCalledWith(expect.objectContaining({phase:'confirmation_unknown',hash}));
    expect(gateway.readProject).toHaveBeenCalledWith(expectedId);
    expect(provider.request.mock.calls.filter(([r]) => r.method === 'eth_sendTransaction')).toHaveLength(1);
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

  it('blocks create if the selected provider changes from Sepolia to Anvil after RPC simulation', async () => {
    const gateway = new RegistryGateway({chainId: 11155111, registryAddress, registryDeploymentBlock: 10n, mockUSDCAddress: tokenAddress});
    vi.spyOn(gateway.publicClient, 'getChainId').mockResolvedValue(11155111);
    vi.spyOn(gateway.publicClient, 'getBlockNumber').mockResolvedValue(100n);
    vi.spyOn(gateway.publicClient, 'getCode').mockResolvedValue('0x6000');
    vi.spyOn(gateway.publicClient, 'readContract').mockResolvedValue(tokenAddress as never);
    vi.spyOn(gateway.publicClient, 'simulateContract').mockResolvedValue({request: {
      account: creator, address: registryAddress, abi: projectRegistryAbi, functionName: 'createProject',
      args: [{slug: 'provider-test'}],
    }} as never);
    let chainChecks = 0;
    const selected = {request: vi.fn(async ({method}: {method: string}) => {
      if (method === 'eth_chainId') return ++chainChecks === 1 ? '0xaa36a7' : '0x7a69';
      if (method === 'eth_accounts') return [creator];
      throw new Error(`Unexpected ${method}`);
    })};
    const input = {
      slug: 'provider-test', reviewer: tokenAddress, fundingGoal: 100n, fundingDeadline: 200n,
      reviewPeriod: 10n, retryPeriod: 10n, metadataHash: projectId, metadataURI: 'ipfs://example',
      milestones: [{allocation: 100n, submissionDeadline: 300n, criteriaHash: projectId}],
    };
    await expect(gateway.createProject(creator, input, () => {}, selected as unknown as EIP1193Provider))
      .rejects.toThrow(/đã đổi sang chain 31337/);
    expect(selected.request.mock.calls.map(([request]) => request.method)).not.toContain('eth_sendTransaction');
  });
});
