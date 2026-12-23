import {decodeFunctionResult, parseAbi} from 'viem';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import type {ReviewerConfig} from './config';
import {ReviewerGateway} from './reviewerGateway';
import {inspectProvider, selectWalletProvider} from './walletProvider';
import {lastSimulatedLogs} from './contractLogs.test-support';
import {reviewerFixture} from './reviewerFixtures.test-support';
import type {SelectedWalletProvider} from './walletProvider';
const mocks = vi.hoisted(() => ({public: {getChainId: vi.fn(), getBlockNumber: vi.fn(), getBlock: vi.fn(), getCode: vi.fn(), readContract: vi.fn(), simulateContract: vi.fn(), waitForTransactionReceipt: vi.fn(), getTransactionReceipt: vi.fn()}, wallet: {getChainId: vi.fn(), writeContract: vi.fn()}}));
vi.mock('viem', async original => ({...await original<typeof import('viem')>(), createPublicClient: () => mocks.public, createWalletClient: () => mocks.wallet}));
vi.mock('./walletProvider', async original => ({...await original<typeof import('./walletProvider')>(), inspectProvider: vi.fn(), selectWalletProvider: vi.fn()}));
const account = reviewerFixture().account;
const config: ReviewerConfig = {chainId:11155111, registryAddress:`0x${'b'.repeat(40)}`, registryDeploymentBlock:1n, mockUSDCAddress:`0x${'c'.repeat(40)}`, stakingAddress:`0x${'d'.repeat(40)}`, coordinatorAddress:`0x${'e'.repeat(40)}`};
const provider = {provider: {}, label:'Wallet'} as SelectedWalletProvider;
const hash = `0x${'f'.repeat(64)}` as const;
it.each([
 {status:'success',transactionHash:`0x${'1'.repeat(64)}`},
 {status:'success'},
 {status:'unknown',transactionHash:hash},
])('receipt-only recheck rejects unproven identity case %# without resubmitting',async invalid=>{
 mocks.public.getTransactionReceipt.mockResolvedValue({...invalid,blockNumber:100n,blockHash:reviewerFixture().blockHash});
 const gateway=new ReviewerGateway(config);
 await expect(gateway.recheck(hash, account, {kind:'stake', amount:1n})).rejects.toMatchObject({phase:'confirmation_unknown',hash});
 expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
});
function reads() {
  const s = reviewerFixture();
  const values: Record<string, unknown> = {slashCredit: 0n, rewardCredit: 0n, principal:s.principal, lockedStake:s.locked, pendingWithdrawal:s.pending, withdrawalReadyAt:s.readyAt, activeReviewCount:s.active, availableStake:s.available, remainingCapacity:s.capacity, isEligible:s.eligible, balanceOf:s.balance, allowance:100_000_000n, MINIMUM_STAKE:s.minimum, BOND_PER_REVIEW:s.bond, MAX_CONCURRENT_REVIEWS:s.max, WITHDRAWAL_DELAY:s.delay};
  mocks.public.readContract.mockImplementation(async ({address, functionName}: {address:string; functionName:string}) => {
    if (functionName === 'token' || functionName === 'fundingToken') return config.mockUSDCAddress;
    if (functionName === 'coordinator') return config.coordinatorAddress;
    if (functionName === 'registry') return config.registryAddress;
    if (functionName === 'staking') return config.stakingAddress;
    if (functionName === 'decimals') return 6;
    if (!(functionName in values)) throw new Error(`unexpected ${address} ${functionName}`);
    return values[functionName];
  });
  return values;
}
beforeEach(() => {
  vi.resetAllMocks();
  mocks.public.getChainId.mockResolvedValue(11155111); mocks.wallet.getChainId.mockResolvedValue(11155111);
  mocks.public.getBlockNumber.mockResolvedValue(100n); mocks.public.getBlock.mockResolvedValue({hash:reviewerFixture().blockHash, timestamp:1000n});
  mocks.public.getCode.mockResolvedValue('0x1234'); reads();
  vi.mocked(selectWalletProvider).mockResolvedValue(provider); vi.mocked(inspectProvider).mockResolvedValue({account, detectedChainId:11155111} as never);
  mocks.public.simulateContract.mockResolvedValue({request:{}}); mocks.wallet.writeContract.mockResolvedValue(hash);
  mocks.public.waitForTransactionReceipt.mockImplementation(async () => ({status:'success', transactionHash:hash, blockNumber:100n, blockHash:reviewerFixture().blockHash, logs: lastSimulatedLogs(mocks.public.simulateContract)}));
});
describe('ReviewerGateway verified snapshots and writes', () => {
  it('pins every read and binding/code check to one block and uses authoritative getters', async () => {
    const s = await new ReviewerGateway(config).read(account);
    expect(s.available).toBe(200_000_000n); expect(s.capacity).toBe(2n);
    expect(mocks.public.readContract.mock.calls.every(([request]) => request.blockNumber === 100n)).toBe(true);
    expect(mocks.public.getCode.mock.calls.every(([request]) => request.blockNumber === 100n)).toBe(true);
    expect(mocks.public.readContract.mock.calls.find(([request]) => request.functionName === 'allowance')?.[0].args).toEqual([account,config.stakingAddress]);
  });
  it('fails closed for mismatched binding, missing code, policy or reorg', async () => {
    mocks.public.getCode.mockResolvedValueOnce('0x'); await expect(new ReviewerGateway(config).read(account)).rejects.toThrow('bytecode');
    const values = reads(); values.MAX_CONCURRENT_REVIEWS = 5n; await expect(new ReviewerGateway(config).read(account)).rejects.toThrow('policy');
    reads(); mocks.public.getBlock.mockResolvedValueOnce({hash:hash,timestamp:1000n}); await expect(new ReviewerGateway(config).read(account)).rejects.toThrow('reorg');
    mocks.public.readContract.mockResolvedValue(config.registryAddress); await expect(new ReviewerGateway(config).read(account)).rejects.toThrow('token');
  });
  it.each([{kind:'approve', amount:123456789n}, {kind:'stake', amount:100_000_000n}, {kind:'requestWithdraw', amount:50_000_000n}, {kind:'cancelWithdraw'}, {kind:'withdraw'}] as const)('simulates actual contract action $kind and verifies signer again', async action => {
    const values = reads();
    if (action.kind === 'cancelWithdraw' || action.kind === 'withdraw') Object.assign(values, {pendingWithdrawal:50_000_000n, withdrawalReadyAt:1000n, availableStake:150_000_000n, remainingCapacity:1n});
    const updates: unknown[] = [];
    await new ReviewerGateway(config).execute(provider,account,action, update => updates.push(update));
    const call = mocks.public.simulateContract.mock.calls[0][0];
    expect(call.functionName).toBe(action.kind);
    expect(call.blockNumber).toBe(100n);
    expect(call.address).toBe(action.kind === 'approve' ? config.mockUSDCAddress : config.stakingAddress);
    if (action.kind === 'approve') expect(call.args).toEqual([config.stakingAddress,123456789n]);
    expect(inspectProvider).toHaveBeenCalledTimes(3);
    expect(updates).toContainEqual(expect.objectContaining({phase:'confirmed',hash}));
  });
  it('rejects a wrong chain or changed signer before submission, including change during simulation', async () => {
    vi.mocked(inspectProvider).mockResolvedValueOnce({account, detectedChainId:1} as never);
    await expect(new ReviewerGateway(config).execute(provider,account,{kind:'stake',amount:1n},vi.fn())).rejects.toThrow('Wrong network');
    vi.mocked(inspectProvider).mockResolvedValueOnce({account, detectedChainId:11155111} as never).mockResolvedValueOnce({account, detectedChainId:11155111} as never).mockResolvedValueOnce({account:config.registryAddress, detectedChainId:11155111} as never);
    await expect(new ReviewerGateway(config).execute(provider,account,{kind:'stake',amount:1n},vi.fn())).rejects.toThrow();
    expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
  });
  it('rejects execution before maturity using fresh chain time', async () => {
    const values = reads(); Object.assign(values,{pendingWithdrawal:50_000_000n, withdrawalReadyAt:1001n, availableStake:150_000_000n, remainingCapacity:1n});
    await expect(new ReviewerGateway(config).execute(provider,account,{kind:'withdraw'},vi.fn())).rejects.toThrow('Chưa đến hạn');
    expect(mocks.public.simulateContract).not.toHaveBeenCalled();
  });
  it('preserves submitted hash on receipt timeout and can manually recheck without resending', async () => {
    mocks.public.waitForTransactionReceipt.mockRejectedValue(new Error('timeout'));
    const updates = vi.fn(); const gateway = new ReviewerGateway(config);
    await expect(gateway.execute(provider,account,{kind:'stake',amount:1n},updates)).rejects.toMatchObject({phase:'confirmation_unknown',hash});
    expect(updates).toHaveBeenLastCalledWith(expect.objectContaining({phase:'confirmation_unknown',hash}));
    mocks.public.getTransactionReceipt.mockImplementation(async () => ({status:'success', transactionHash:hash, blockNumber:100n, blockHash:reviewerFixture().blockHash, logs: lastSimulatedLogs(mocks.public.simulateContract)}));
    await gateway.recheck(hash, account, {kind:'stake',amount:1n}); expect(mocks.wallet.writeContract).toHaveBeenCalledTimes(1);
  });
});
it('rejects a read older than the known successful transaction receipt block',async()=>{
  await expect(new ReviewerGateway(config).read(account,101n)).rejects.toThrow('block xác nhận');
});

it.each(['claimRewards','claimSlashCredit'] as const)('reads own authoritative global balance and sends %s to the correct contract without approval',async kind=>{
  const values=reads(); values[kind==='claimRewards'?'rewardCredit':'slashCredit']=12_345_678n;
  const gateway=new ReviewerGateway(config), snapshot=await gateway.read(account);
  expect(snapshot[kind==='claimRewards'?'rewardAvailable':'compensationAvailable']).toBe(12_345_678n);
  await gateway.execute(provider,account,{kind,amount:12_345_678n},vi.fn());
  expect(mocks.public.simulateContract).toHaveBeenCalledWith(expect.objectContaining({address:kind==='claimRewards'?config.coordinatorAddress:config.stakingAddress,functionName:kind,args:[],blockNumber:100n}));
  expect(mocks.wallet.writeContract).toHaveBeenCalledTimes(1);
});
it.each(['claimRewards','claimSlashCredit'] as const)('fresh zero or changed %s balance cannot authorize a stale claim',async kind=>{
  const values=reads(), gateway=new ReviewerGateway(config);
  await expect(gateway.execute(provider,account,{kind,amount:10_000_000n},vi.fn())).rejects.toThrow('Chưa có');
  values[kind==='claimRewards'?'rewardCredit':'slashCredit']=20_000_000n;
  await expect(gateway.execute(provider,account,{kind,amount:10_000_000n},vi.fn())).rejects.toThrow('đã thay đổi');
  expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
});
it.each(['claimRewards','claimSlashCredit'] as const)('unknown %s preserves hash; canonical receipt-only recheck never resends',async kind=>{
  const values=reads();values[kind==='claimRewards'?'rewardCredit':'slashCredit']=10_000_000n;
  mocks.public.waitForTransactionReceipt.mockRejectedValue(new Error('poll timeout'));
  const gateway=new ReviewerGateway(config), updates=vi.fn();
  await expect(gateway.execute(provider,account,{kind,amount:10_000_000n},updates)).rejects.toMatchObject({phase:'confirmation_unknown',hash});
  expect(updates).toHaveBeenLastCalledWith(expect.objectContaining({phase:'confirmation_unknown',hash}));
  mocks.public.getTransactionReceipt.mockImplementation(async () => ({status:'success', transactionHash:hash,blockNumber:100n,blockHash:reviewerFixture().blockHash, logs: lastSimulatedLogs(mocks.public.simulateContract)}));
  await gateway.recheck(hash, account, {kind,amount:10_000_000n});expect(mocks.wallet.writeContract).toHaveBeenCalledTimes(1);
});
it.each(['claimRewards','claimSlashCredit'] as const)('checks changed wallet/network and session again before %s signing',async kind=>{
  const values=reads();values[kind==='claimRewards'?'rewardCredit':'slashCredit']=1n;
  vi.mocked(inspectProvider).mockResolvedValueOnce({account,detectedChainId:11155111} as never).mockResolvedValueOnce({account,detectedChainId:11155111} as never).mockResolvedValueOnce({account:config.registryAddress,detectedChainId:11155111} as never);
  await expect(new ReviewerGateway(config).execute(provider,account,{kind,amount:1n},vi.fn())).rejects.toThrow();expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
  vi.mocked(inspectProvider).mockResolvedValue({account,detectedChainId:1} as never);
  await expect(new ReviewerGateway(config).execute(provider,account,{kind,amount:1n},vi.fn())).rejects.toThrow('Wrong network');
});

// Production display reads must stay fresh and cannot relax execution preflight.
describe('display snapshot RPC reduction', () => {
  it('returns the identical pinned snapshot while retaining every authoritative getter', async () => {
    const gateway = new ReviewerGateway(config);
    const strict = await gateway.read(account, 100n, 100n);
    const strictGetters = mocks.public.readContract.mock.calls.map(([r]) => r);
    mocks.public.getCode.mockClear(); mocks.public.readContract.mockClear();
    expect(await gateway.readForDisplay(account, 100n, 100n)).toEqual(strict);
    expect(mocks.public.getCode.mock.calls.map(([r]) => r.address)).toEqual([config.stakingAddress, config.coordinatorAddress]);
    expect(mocks.public.getCode.mock.calls.every(([r]) => r.blockNumber === 100n)).toBe(true);
    expect(mocks.public.readContract.mock.calls.map(([r]) => r)).toEqual(strictGetters);
  });
  it.each(['decimals', 'fundingToken'] as const)('fails closed on empty-code ABI data for %s', async getter => {
    const implementation = mocks.public.readContract.getMockImplementation()!;
    mocks.public.readContract.mockImplementation(async request => request.functionName === getter
      ? decodeFunctionResult({abi:parseAbi([getter === 'decimals' ? 'function decimals() view returns (uint8)' : 'function fundingToken() view returns (address)']), functionName:getter, data:'0x'})
      : implementation(request));
    await expect(new ReviewerGateway(config).readForDisplay(account)).rejects.toThrow();
    expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
  });
  it.each(['decimals', 'fundingToken'] as const)('checks fresh %s binding on every display refresh', async getter => {
    const gateway = new ReviewerGateway(config); await gateway.readForDisplay(account);
    const implementation = mocks.public.readContract.getMockImplementation()!;
    mocks.public.readContract.mockImplementation(async request => request.functionName === getter
      ? getter === 'decimals' ? 18 : config.registryAddress : implementation(request));
    await expect(gateway.readForDisplay(account)).rejects.toThrow('token');
  });
  it('retains chain, minimum block, code, policy, accounting and canonical hash rejection', async () => {
    const gateway = new ReviewerGateway(config);
    mocks.public.getChainId.mockResolvedValueOnce(1);
    await expect(gateway.readForDisplay(account)).rejects.toThrow('chain');
    await expect(gateway.readForDisplay(account,101n)).rejects.toThrow('block xác nhận');
    mocks.public.getCode.mockResolvedValueOnce('0x');
    await expect(gateway.readForDisplay(account)).rejects.toThrow('bytecode');
    const values = reads(); values.MAX_CONCURRENT_REVIEWS = 5n;
    await expect(gateway.readForDisplay(account)).rejects.toThrow('policy');
    reads().availableStake = 1n;
    await expect(gateway.readForDisplay(account)).rejects.toThrow();
    reads(); mocks.public.getBlock.mockResolvedValueOnce({hash,timestamp:1000n});
    await expect(gateway.readForDisplay(account)).rejects.toThrow('reorg');
    expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
  });
  it('rereads a new account and block without caching code, balances or policy', async () => {
    const gateway = new ReviewerGateway(config); await gateway.readForDisplay(account);
    mocks.public.getCode.mockClear(); mocks.public.readContract.mockClear();
    mocks.public.getBlockNumber.mockResolvedValue(101n);
    const s = await gateway.readForDisplay(config.registryAddress, 101n);
    expect(s.account).toBe(config.registryAddress); expect(s.blockNumber).toBe(101n);
    expect(mocks.public.getCode).toHaveBeenCalledTimes(2);
    expect(mocks.public.readContract.mock.calls.every(([r]) => r.blockNumber === 101n)).toBe(true);
    expect(mocks.public.readContract).toHaveBeenCalledWith(expect.objectContaining({functionName:'principal',args:[config.registryAddress]}));
  });
  it('keeps four fresh code checks before execution even after a successful display read', async () => {
    const gateway = new ReviewerGateway(config); await gateway.readForDisplay(account);
    mocks.public.getCode.mockClear();
    mocks.public.getCode.mockImplementation(async ({address}) => address === config.mockUSDCAddress ? '0x' : '0x1234');
    await expect(gateway.execute(provider,account,{kind:'stake',amount:1n},vi.fn())).rejects.toThrow('bytecode');
    expect(mocks.public.getCode.mock.calls.map(([r]) => r.address)).toEqual([config.stakingAddress,config.coordinatorAddress,config.mockUSDCAddress,config.registryAddress]);
    expect(mocks.public.simulateContract).not.toHaveBeenCalled(); expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
  });
});

it('failed simulation is not an on-chain revert and never dispatches wallet.writeContract', async () => {
  mocks.public.simulateContract.mockRejectedValue(Error('execution reverted')); const update = vi.fn();
  await expect(new ReviewerGateway(config).execute(provider,account,{kind:'stake',amount:1n},update)).rejects.toMatchObject({phase:'simulation_failed'});
  expect(update).toHaveBeenLastCalledWith(expect.objectContaining({phase:'simulation_failed'})); expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
});
it('ambiguous pre-hash wallet failure remains unknown and is dispatched exactly once', async () => {
  mocks.wallet.writeContract.mockRejectedValue(Error('connection lost')); const update = vi.fn();
  await expect(new ReviewerGateway(config).execute(provider,account,{kind:'stake',amount:1n},update)).rejects.toMatchObject({phase:'submission_unknown'});
  expect(mocks.wallet.writeContract).toHaveBeenCalledTimes(1); expect(mocks.public.waitForTransactionReceipt).not.toHaveBeenCalled();
});

it.each(['stake','claimRewards','claimSlashCredit'] as const)('audit: %s never confirms a success-shaped receipt without mined block identity',async kind=>{
 const values=reads();values.rewardCredit=values.slashCredit=1n;
 mocks.public.waitForTransactionReceipt.mockImplementation(async()=>{
  mocks.public.getBlock.mockResolvedValue({hash:null});
  return {status:'success',transactionHash:hash,blockNumber:null,blockHash:null};
 });
 const updates=vi.fn(),action=kind==='stake'?{kind,amount:1n}:{kind,amount:1n};
 await expect(new ReviewerGateway(config).execute(provider,account,action,updates)).rejects.toMatchObject({phase:'confirmation_unknown',hash});
 expect(updates.mock.calls.some(([u])=>u.phase==='confirmed')).toBe(false);
 expect(mocks.wallet.writeContract).toHaveBeenCalledTimes(1);
});
it('audit: receipt recheck refuses null mined metadata even when RPC block hash is also null',async()=>{
 mocks.public.getTransactionReceipt.mockResolvedValue({status:'success',transactionHash:hash,blockNumber:null,blockHash:null});mocks.public.getBlock.mockResolvedValue({hash:null});
 await expect(new ReviewerGateway(config).recheck(hash, account, {kind:'stake',amount:1n})).rejects.toThrow();expect(mocks.wallet.writeContract).not.toHaveBeenCalled();
});

it.each([
 {blockNumber:-1n, blockHash:hash},
 {blockNumber:100n, blockHash:'0x'},
 {blockNumber:100n, blockHash:`0x${'z'.repeat(64)}`},
 {blockNumber:undefined, blockHash:hash},
])('post-audit: malformed mined metadata never confirms %#', async invalid => {
 mocks.public.waitForTransactionReceipt.mockImplementation(async () => {
  mocks.public.getBlock.mockResolvedValue({hash:invalid.blockHash});
  return {status:'success',transactionHash:hash,...invalid};
 });
 const updates=vi.fn();
 await expect(new ReviewerGateway(config).execute(provider,account,{kind:'stake',amount:1n},updates)).rejects.toMatchObject({phase:'confirmation_unknown',hash});
 expect(updates.mock.calls.some(([u])=>u.phase==='confirmed')).toBe(false);
 expect(mocks.wallet.writeContract).toHaveBeenCalledTimes(1);
});
