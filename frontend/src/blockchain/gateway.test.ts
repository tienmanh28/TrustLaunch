import {encodeAbiParameters, encodeEventTopics} from 'viem';
import {describe, expect, it, vi} from 'vitest';
import {milestoneEscrowAbi} from './abi';
import {SepoliaGateway, WalletUnavailableError} from './gateway';

// These tests describe v1 while it was the current release; v2 has its own (*.release.test.tsx, releases.test.ts).
vi.mock('./deploymentBundle.json', async () => ({default: (await import('./deployments.test-support')).v1TestBundle()}));

describe('SepoliaGateway wallet connection', () => {
  it('reports a missing browser wallet before requesting any account or transaction', async () => {
    vi.stubGlobal('window', new EventTarget());
    try {
      const gateway = new SepoliaGateway({
        chainId: 11155111,
        mockUSDCAddress: `0x${'2'.repeat(40)}`,
        escrowAddress: `0x${'3'.repeat(40)}`,
        escrowDeploymentBlock: 10n,
      });
      await expect(gateway.connect()).rejects.toBeInstanceOf(WalletUnavailableError);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('reconnects an existing EIP-6963 MetaMask session to the account returned by eth_requestAccounts', async () => {
    const creator = `0x${'a'.repeat(40)}` as const;
    const reviewer = `0x${'b'.repeat(40)}` as const;
    let authorized = creator;
    const metamask = {isMetaMask: true, request: vi.fn(async ({method}: {method: string}) => {
      if (method === 'eth_chainId') return '0xaa36a7';
      if (method === 'eth_accounts') return [authorized];
      if (method === 'eth_requestAccounts') { authorized = reviewer; return [reviewer]; }
      throw new Error(`Unexpected ${method}`);
    })};
    const browser = new EventTarget();
    browser.addEventListener('eip6963:requestProvider', () => browser.dispatchEvent(Object.assign(new Event('eip6963:announceProvider'), {
      detail: {info: {rdns: 'io.metamask', name: 'MetaMask', uuid: 'selected'}, provider: metamask},
    })));
    vi.stubGlobal('window', browser);
    try {
      const gateway = new SepoliaGateway({chainId: 11155111, mockUSDCAddress: `0x${'2'.repeat(40)}`,
        escrowAddress: `0x${'3'.repeat(40)}`, escrowDeploymentBlock: 10n});
      expect((await gateway.authorizedAccount()).account?.toLowerCase()).toBe(creator);
      const onDiagnostic = vi.fn();
      const connected = await gateway.connect({previousAccount: creator, onDiagnostic});
      expect(connected.account.toLowerCase()).toBe(reviewer);
      expect(connected.diagnostic.account?.toLowerCase()).toBe(reviewer);
      expect(connected.diagnostic.providerUuid).toBe('selected');
      expect((await gateway.authorizedAccount()).account?.toLowerCase()).toBe(reviewer);
      expect(gateway.selectedProvider()).toBe(metamask);
      expect(metamask.request.mock.calls.filter(([p]) => p.method === 'eth_requestAccounts')).toHaveLength(1);
      expect(onDiagnostic).toHaveBeenLastCalledWith(expect.objectContaining({stage: 'complete',
        requestStatus: 'resolved', returnedAccounts: [reviewer], accountUnchanged: false,
        provider: expect.objectContaining({source: 'eip6963', uuid: 'selected'})}));
      expect(metamask.request).not.toHaveBeenCalledWith(expect.objectContaining({method: 'eth_sendTransaction'}));
    } finally { vi.unstubAllGlobals(); }
  });

  it('blocks reconnection when requested and authorized accounts disagree on the same provider', async () => {
    const creator = `0x${'a'.repeat(40)}` as const;
    const reviewer = `0x${'b'.repeat(40)}` as const;
    const metamask = {isMetaMask: true, request: vi.fn(async ({method}: {method: string}) => {
      if (method === 'eth_chainId') return '0xaa36a7';
      if (method === 'eth_accounts') return [creator];
      if (method === 'eth_requestAccounts') return [reviewer];
      throw new Error(`Unexpected ${method}`);
    })};
    vi.stubGlobal('window', Object.assign(new EventTarget(), {ethereum: metamask}));
    try {
      const gateway = new SepoliaGateway({chainId: 11155111, mockUSDCAddress: `0x${'2'.repeat(40)}`,
        escrowAddress: `0x${'3'.repeat(40)}`, escrowDeploymentBlock: 10n});
      const onDiagnostic = vi.fn();
      await expect(gateway.connect({onDiagnostic})).rejects.toThrow(/provider dùng để ký vẫn trả/);
      expect(onDiagnostic).toHaveBeenLastCalledWith(expect.objectContaining({stage: 'failed',
        requestStatus: 'resolved', returnedAccounts: [reviewer],
        error: expect.objectContaining({stage: 'verifying_accounts'})}));
      expect(metamask.request).not.toHaveBeenCalledWith(expect.objectContaining({method: 'eth_sendTransaction'}));
    } finally { vi.unstubAllGlobals(); }
  });

  it('blocks a transaction when the selected provider changes account after the read', async () => {
    const expected = `0x${'a'.repeat(40)}` as const;
    const other = `0x${'b'.repeat(40)}` as const;
    let selectedAccount = expected;
    const provider = {
      isMetaMask: true,
      request: vi.fn(async ({method}: {method: string}) => {
        if (method === 'eth_chainId') return '0xaa36a7';
        if (method === 'eth_accounts') return [selectedAccount];
        throw new Error(`Unexpected ${method}`);
      }),
    };
    vi.stubGlobal('window', Object.assign(new EventTarget(), {ethereum: provider}));
    try {
      const gateway = new SepoliaGateway({
        chainId: 11155111,
        mockUSDCAddress: `0x${'2'.repeat(40)}`,
        escrowAddress: `0x${'3'.repeat(40)}`,
        escrowDeploymentBlock: 10n,
      });
      vi.spyOn(gateway.publicClient, 'getChainId').mockResolvedValue(11155111);
      const simulate = vi.spyOn(gateway.publicClient, 'simulateContract');
      expect((await gateway.authorizedAccount()).account?.toLowerCase()).toBe(expected);
      selectedAccount = other;
      await expect(gateway.execute(expected, {kind: 'faucet'}, vi.fn())).rejects.toThrow(/Provider\/account không khớp/);
      expect(simulate).not.toHaveBeenCalled();
      expect(provider.request).not.toHaveBeenCalledWith(expect.objectContaining({method: 'eth_sendTransaction'}));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('blocks a transaction when account changes during simulation', async () => {
    const expected = `0x${'a'.repeat(40)}` as const;
    const other = `0x${'b'.repeat(40)}` as const;
    let selectedAccount = expected;
    const provider = {
      isMetaMask: true,
      request: vi.fn(async ({method}: {method: string}) => {
        if (method === 'eth_chainId') return '0xaa36a7';
        if (method === 'eth_accounts') return [selectedAccount];
        throw new Error(`Unexpected ${method}`);
      }),
    };
    vi.stubGlobal('window', Object.assign(new EventTarget(), {ethereum: provider}));
    try {
      const gateway = new SepoliaGateway({
        chainId: 11155111,
        mockUSDCAddress: `0x${'2'.repeat(40)}`,
        escrowAddress: `0x${'3'.repeat(40)}`,
        escrowDeploymentBlock: 10n,
      });
      vi.spyOn(gateway.publicClient, 'getChainId').mockResolvedValue(11155111);
      vi.spyOn(gateway.publicClient, 'simulateContract').mockImplementation(async () => {
        selectedAccount = other;
        return {request: {}} as never;
      });
      expect((await gateway.authorizedAccount()).account?.toLowerCase()).toBe(expected);
      await expect(gateway.execute(expected, {kind: 'faucet'}, vi.fn())).rejects.toThrow(/Provider\/account không khớp/);
      expect(provider.request).not.toHaveBeenCalledWith(expect.objectContaining({method: 'eth_sendTransaction'}));
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('SepoliaGateway account-only refresh', () => {
  it('reads only wallet-dependent fields at the existing snapshot block', async () => {
    const account = `0x${'a'.repeat(40)}` as const;
    const gateway = new SepoliaGateway({chainId: 11155111,
      mockUSDCAddress: `0x${'2'.repeat(40)}`, escrowAddress: `0x${'3'.repeat(40)}`,
      escrowDeploymentBlock: 10n});
    vi.spyOn(gateway.publicClient, 'getChainId').mockResolvedValue(11155111);
    const getBalance = vi.spyOn(gateway.publicClient, 'getBalance').mockResolvedValue(7n);
    const readContract = vi.spyOn(gateway.publicClient, 'readContract').mockImplementation(async request => {
      if (request.functionName === 'refundClaimed') return false as never;
      return 3n as never;
    });
    const getBlockNumber = vi.spyOn(gateway.publicClient, 'getBlockNumber');
    const result = await gateway.readAccount(account, 11800190n);
    expect(result).toMatchObject({account, accountEthBalance: 7n,
      accountTokenBalance: 3n, accountAllowance: 3n, accountContribution: 3n,
      accountRefundClaimed: false});
    expect(getBalance).toHaveBeenCalledWith({address: account, blockNumber: 11800190n});
    expect(readContract.mock.calls.map(([request]) => request.functionName)).toEqual([
      'balanceOf', 'allowance', 'contributions', 'refundClaimed',
    ]);
    expect(readContract.mock.calls.every(([request]) => request.blockNumber === 11800190n)).toBe(true);
    expect(getBlockNumber).not.toHaveBeenCalled();
  });
});

describe('SepoliaGateway pinned snapshot', () => {
  it('reads project and account fields at one block despite parallel groups', async () => {
    const account = `0x${'a'.repeat(40)}` as const;
    const token = `0x${'2'.repeat(40)}` as const;
    const gateway = new SepoliaGateway({chainId: 11155111, mockUSDCAddress: token,
      escrowAddress: `0x${'3'.repeat(40)}`, escrowDeploymentBlock: 10n});
    vi.spyOn(gateway.publicClient, 'getChainId').mockResolvedValue(11155111);
    vi.spyOn(gateway.publicClient, 'getBlockNumber').mockResolvedValue(123n);
    vi.spyOn(gateway.publicClient, 'getBlock').mockResolvedValue({timestamp: 999n} as never);
    vi.spyOn(gateway.publicClient, 'getCode').mockResolvedValue('0x1234');
    vi.spyOn(gateway.publicClient, 'getBalance').mockResolvedValue(5n);
    const responses: Record<string, unknown> = {creator: account, reviewer: `0x${'b'.repeat(40)}`,
      fundingToken: token, fundingGoal: 100n, fundingDeadline: 200n, reviewPeriod: 10n,
      retryPeriod: 20n, projectState: 1, currentMilestoneId: 0n, totalContributed: 100n,
      totalReleaseCredited: 0n, creatorWithdrawable: 0n, totalCreatorWithdrawn: 0n,
      remainingRefundPool: 0n, totalRefunded: 0n, milestoneCount: 2n,
      balanceOf: 9n, allowance: 0n, contributions: 0n, refundClaimed: false,
      enrollmentRegistry: `0x${'c'.repeat(40)}`, activationDeadline: 605_000n,
      getMilestone: {state: 0, allocation: 50n}};
    const readContract = vi.spyOn(gateway.publicClient, 'readContract').mockImplementation(async request =>
      responses[request.functionName] as never);
    const result = await gateway.read(account);
    expect(result).toMatchObject({blockNumber: 123n, blockTimestamp: 999n, account,
      accountEthBalance: 5n, totalContributed: 100n, enrollmentRegistry: `0x${'c'.repeat(40)}`, activationDeadline: 605_000n});
    expect(result.milestones).toHaveLength(2);
    // 22 fields before v2, plus enrollmentRegistry (F8) and activationDeadline, all at the same block.
    expect(readContract.mock.calls).toHaveLength(24);
    expect(readContract.mock.calls.every(([request]) => request.blockNumber === 123n)).toBe(true);
  });
});

describe('SepoliaGateway event history', () => {
  it('queries one bounded page and decodes real escrow logs', async () => {
    const contributor = `0x${'1'.repeat(40)}` as const;
    const transactionHash = `0x${'a'.repeat(64)}` as const;
    const gateway = new SepoliaGateway({
      chainId: 11155111,
      mockUSDCAddress: `0x${'2'.repeat(40)}`,
      escrowAddress: `0x${'3'.repeat(40)}`,
      escrowDeploymentBlock: 10n,
    });
    vi.spyOn(gateway.publicClient, 'getChainId').mockResolvedValue(11155111);
    const getLogs = vi.spyOn(gateway.publicClient, 'getLogs').mockResolvedValue([{
      topics: encodeEventTopics({abi: milestoneEscrowAbi, eventName: 'ContributionReceived', args: {contributor}}),
      data: encodeAbiParameters([{type: 'uint256'}, {type: 'uint256'}], [100_000_000n, 100_000_000n]),
      blockNumber: 3_000n,
      logIndex: 1,
      transactionHash,
    }] as never);

    const page = await gateway.readEvents(4_000n, 3_000n);

    expect(getLogs).toHaveBeenCalledWith({
      address: gateway.config.escrowAddress,
      fromBlock: 1_001n,
      toBlock: 3_000n,
    });
    expect(page.nextToBlock).toBe(1_000n);
    expect(page.events).toMatchObject([{
      eventName: 'ContributionReceived',
      blockNumber: 3_000n,
      transactionHash,
      args: {contributor, receivedAmount: 100_000_000n},
    }]);
  });
});

it('activation preparation invalidates on wallet event even when account returns before signing', async () => {
 const account=`0x${'a'.repeat(40)}` as const, callbacks=new Map<string,()=>void>();
 const provider={isMetaMask:true,on:vi.fn((event:string,fn:()=>void)=>callbacks.set(event,fn)),removeListener:vi.fn(),request:vi.fn(async({method}:{method:string})=>{if(method==='eth_chainId')return '0xaa36a7';if(method==='eth_accounts')return [account];throw new Error(`Unexpected ${method}`);})};
 vi.stubGlobal('window',Object.assign(new EventTarget(),{ethereum:provider}));
 try {
  const gateway=new SepoliaGateway({chainId:11155111,mockUSDCAddress:`0x${'2'.repeat(40)}`,escrowAddress:`0x${'3'.repeat(40)}`,escrowDeploymentBlock:1n});
  vi.spyOn(gateway.publicClient,'getChainId').mockResolvedValue(11155111);
  vi.spyOn(gateway,'read').mockResolvedValue({creator:account,reviewer:`0x${'b'.repeat(40)}`,fundingToken:`0x${'2'.repeat(40)}`,projectState:0,totalContributed:100n,fundingGoal:100n,blockNumber:100n,milestones:[{}]} as never);
  vi.spyOn(gateway.publicClient,'getCode').mockResolvedValue('0x');vi.spyOn(gateway.publicClient,'getBlock').mockResolvedValue({hash:`0x${'f'.repeat(64)}`} as never);
  vi.spyOn(gateway.publicClient,'simulateContract').mockImplementation(async()=>{callbacks.get('accountsChanged')!();return {request:{}} as never;});
  await gateway.authorizedAccount();await expect(gateway.execute(account,{kind:'activate'},vi.fn())).rejects.toThrow('đổi phiên');
  expect(provider.request).not.toHaveBeenCalledWith(expect.objectContaining({method:'eth_sendTransaction'}));expect(provider.removeListener).toHaveBeenCalled();
 } finally {vi.unstubAllGlobals();}
});

it('G2-H1: contribution preparation re-reads enrollment and refuses to simulate or sign when not enrolled', async () => {
 const account=`0x${'a'.repeat(40)}` as const, coordinator='0x7526bDd1F33f98fb30FA60eaeA404A2023713555';
 const provider={isMetaMask:true,on:vi.fn(),removeListener:vi.fn(),request:vi.fn(async({method}:{method:string})=>{if(method==='eth_chainId')return '0xaa36a7';if(method==='eth_accounts')return [account];throw new Error(`Unexpected ${method}`);})};
 vi.stubGlobal('window',Object.assign(new EventTarget(),{ethereum:provider}));
 try {
  const gateway=new SepoliaGateway({chainId:11155111,mockUSDCAddress:`0x${'2'.repeat(40)}`,escrowAddress:`0x${'3'.repeat(40)}`,escrowDeploymentBlock:1n});
  vi.spyOn(gateway.publicClient,'getChainId').mockResolvedValue(11155111);
  vi.spyOn(gateway,'read').mockResolvedValue({creator:`0x${'c'.repeat(40)}`,reviewer:coordinator,reviewPeriod:172800n,retryPeriod:172800n,projectState:0,totalContributed:0n,fundingGoal:100n,blockNumber:100n,milestones:[{}]} as never);
  const reads=vi.spyOn(gateway.publicClient,'readContract').mockImplementation((async({functionName}:{functionName:string})=>({enrollmentRegistry:'0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547',isEnrolledEscrow:false,REVIEW_PERIOD:172800n,RETRY_PERIOD:172800n} as Record<string,unknown>)[functionName]) as never);
  const simulate=vi.spyOn(gateway.publicClient,'simulateContract');
  await gateway.authorizedAccount();const failure=await gateway.execute(account,{kind:'contribute',amount:1n},vi.fn()).catch((error:Error)=>error);expect(failure).toMatchObject({phase:'preparation_failed'});expect(String((failure as Error).message)).toContain('Chưa thể góp vốn');
  expect(reads).toHaveBeenCalledWith(expect.objectContaining({functionName:'isEnrolledEscrow',blockNumber:100n}));
  expect(simulate).not.toHaveBeenCalled();
  expect(provider.request).not.toHaveBeenCalledWith(expect.objectContaining({method:'eth_sendTransaction'}));
 } finally {vi.unstubAllGlobals();}
});
