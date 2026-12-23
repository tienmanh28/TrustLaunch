import {afterEach, describe, expect, it, vi} from 'vitest';
import {encodeAbiParameters, encodeEventTopics, type EIP1193Provider, type TransactionReceipt} from 'viem';
import {SepoliaGateway} from './gateway';
import {RegistryGateway} from './registryGateway';
import {mockUSDCAbi} from './abi';
import {eventLog} from './contractLogs.test-support';
import {projectIdFor, projectRegistryAbi} from './registry';
import {TransactionFlowError} from './transactions';
import type {TransactionUpdate} from './types';

// These tests describe v1 while it was the current release; v2 has its own (*.release.test.tsx, releases.test.ts).
vi.mock('./deploymentBundle.json', async () => ({default: (await import('./deployments.test-support')).v1TestBundle()}));

const account = `0x${'a'.repeat(40)}` as const;
const token = `0x${'2'.repeat(40)}` as const;
const registry = `0x${'1'.repeat(40)}` as const;
const escrow = `0x${'3'.repeat(40)}` as const;
const txHash = `0x${'8'.repeat(64)}` as const;
const blockHash = `0x${'b'.repeat(64)}` as const;
const otherHash = `0x${'9'.repeat(64)}` as const;
const input = {slug: 'receipt-integrity', reviewer: token, fundingGoal: 100n, fundingDeadline: 200n,
  reviewPeriod: 10n, retryPeriod: 10n, metadataHash: txHash, metadataURI: 'ipfs://test',
  milestones: [{allocation: 100n, submissionDeadline: 300n, criteriaHash: txHash}]};
const projectId = projectIdFor(account, input.slug);
type GatewayKind = 'escrow' | 'registry';

afterEach(() => {vi.restoreAllMocks(); vi.unstubAllGlobals();});

async function harness(kind: GatewayKind) {
  // A new tab identity per case; use actual provider selection, never mutate a private gateway field.
  const request = vi.fn(async ({method}: {method: string}) => {
    if (method === 'eth_chainId') return '0xaa36a7';
    if (method === 'eth_accounts') return [account];
    if (method === 'eth_sendTransaction') return txHash; // Synthetic callback only: no extension/network.
    throw new Error(`Unexpected fake wallet method: ${method}`);
  });
  const provider = {isMetaMask: true, request};
  vi.stubGlobal('window', Object.assign(new EventTarget(), {ethereum: provider}));
  vi.stubGlobal('fetch', vi.fn(async () => {throw new Error('Receipt regression: network forbidden');}));
  const g = kind === 'registry'
    ? new RegistryGateway({chainId: 11155111, registryAddress: registry, registryDeploymentBlock: 1n, mockUSDCAddress: token})
    : new SepoliaGateway({chainId: 11155111, escrowAddress: escrow, escrowDeploymentBlock: 1n, mockUSDCAddress: token});
  vi.spyOn(g.publicClient, 'getChainId').mockResolvedValue(11155111);
  vi.spyOn(g.publicClient, 'getBlockNumber').mockResolvedValue(90n);
  vi.spyOn(g.publicClient, 'getCode').mockResolvedValue('0x6000');
  const read = vi.spyOn(g.publicClient, 'readContract').mockImplementation(async (call: any) => {
    if (call.functionName === 'fundingToken' || call.functionName === 'reviewer') return token;
    if (call.functionName === 'fundingGoal') return input.fundingGoal;
    if (call.functionName === 'fundingDeadline') return input.fundingDeadline;
    if (call.functionName === 'milestoneCount') return 1n;
    if (call.functionName === 'getMilestone') return input.milestones[0];
    throw new Error(`Unexpected read: ${call.functionName}`);
  });
  vi.spyOn(g.publicClient, 'simulateContract').mockResolvedValue({request: kind === 'registry'
    ? {account, address: registry, abi: projectRegistryAbi, functionName: 'createProject', args: [input]}
    : {account, address: token, abi: mockUSDCAbi, functionName: 'approve', args: [escrow, 100n]}} as never);
  const project = {projectId, creator: account, escrow, slugHash: txHash, metadataHash: txHash,
    metadataURI: input.metadataURI, snapshotBlock: 100n};
  const readProject = g instanceof RegistryGateway ? vi.spyOn(g, 'readProject').mockResolvedValue(project) : undefined;
  if (g instanceof SepoliaGateway) expect((await g.authorizedAccount()).account?.toLowerCase()).toBe(account);
  const valid = {status: 'success', transactionHash: txHash, blockNumber: 100n, blockHash,
    logs: [eventLog(token, 'Approval', [account, escrow, 100n]), {address: registry,
      topics: encodeEventTopics({abi: projectRegistryAbi, eventName: 'ProjectCreated', args: {projectId, creator: account, escrow}}),
      data: encodeAbiParameters([{type: 'bytes32'}, {type: 'bytes32'}, {type: 'string'}], [txHash, txHash, input.metadataURI])}]} as unknown as TransactionReceipt;
  const wait = vi.spyOn(g.publicClient, 'waitForTransactionReceipt').mockResolvedValue(valid);
  const canonical = vi.spyOn(g.publicClient, 'getBlock').mockResolvedValue({number: 100n, hash: blockHash} as never);
  const updates: TransactionUpdate[] = [];
  const execute = () => g instanceof RegistryGateway
    ? g.createProject(account, input, u => updates.push(u), provider as unknown as EIP1193Provider)
    : g.execute(account, {kind: 'approve', amount: 100n}, u => updates.push(u));
  const oneDispatch = () => expect(request.mock.calls.filter(([r]) => r.method === 'eth_sendTransaction')).toHaveLength(1);
  return {valid, wait, canonical, updates, execute, oneDispatch, readProject, read};
}

const invalid: {name: string; change?: Record<string, unknown>; value?: unknown}[] = [
  {name: 'negative blockNumber', change: {blockNumber: -1n}},
  {name: 'numeric blockNumber', change: {blockNumber: 100}},
  {name: 'unsafe numeric blockNumber', change: {blockNumber: Number.MAX_SAFE_INTEGER + 1}},
  {name: 'string blockNumber', change: {blockNumber: '100'}},
  {name: 'null blockNumber', change: {blockNumber: null}},
  {name: 'missing blockNumber', change: {blockNumber: undefined}},
  {name: 'short blockHash', change: {blockHash: '0x1234'}},
  {name: 'long blockHash', change: {blockHash: `0x${'b'.repeat(66)}`}},
  {name: 'nonhex blockHash', change: {blockHash: `0x${'z'.repeat(64)}`}},
  {name: 'nonstring blockHash', change: {blockHash: 1234}},
  {name: 'null blockHash', change: {blockHash: null}},
  {name: 'missing blockHash', change: {blockHash: undefined}},
  {name: 'empty blockHash', change: {blockHash: ''}},
  {name: 'wrong transactionHash', change: {transactionHash: otherHash}},
  {name: 'malformed transactionHash', change: {transactionHash: '0x1234'}},
  {name: 'missing transactionHash', change: {transactionHash: undefined}},
  {name: 'pending status', change: {status: 'pending'}},
  {name: 'missing status', change: {status: undefined}},
  {name: 'unformatted RPC status', change: {status: '0x1'}},
  {name: 'null receipt', value: null},
  {name: 'undefined receipt', value: undefined},
  {name: 'empty object', value: {}},
  {name: 'primitive receipt', value: 'success'},
];

for (const kind of ['escrow', 'registry'] as const) describe(`${kind} receipt integrity`, () => {
  it.each(invalid)('keeps hash and rejects $name before canonical lookup', async scenario => {
    const h = await harness(kind);
    h.wait.mockResolvedValue((scenario.change ? {...h.valid, ...scenario.change} : scenario.value) as never);
    // A matching but malformed RPC header must never rescue an invalid receipt.
    if (scenario.change?.blockHash) h.canonical.mockResolvedValue({hash: scenario.change.blockHash} as never);
    await expect(h.execute()).rejects.toMatchObject({phase: 'confirmation_unknown', hash: txHash});
    expect(h.updates.map(u => u.phase)).toEqual(['awaiting_signature', 'pending', 'confirmation_unknown']);
    expect(h.updates.at(-1)?.hash).toBe(txHash);
    h.oneDispatch(); expect(h.wait).toHaveBeenCalledExactlyOnceWith({hash: txHash});
    expect(h.canonical).not.toHaveBeenCalled();
    if (h.readProject) expect(h.readProject).not.toHaveBeenCalled();
  });

  it('does not report reverted from malformed mined metadata', async () => {
    const h = await harness(kind);
    h.wait.mockResolvedValue({...h.valid, status: 'reverted', blockNumber: -1n} as never);
    await expect(h.execute()).rejects.toMatchObject({phase: 'confirmation_unknown', hash: txHash});
    expect(h.updates.some(u => u.phase === 'confirmed' || u.phase === 'reverted')).toBe(false);
    expect(h.canonical).not.toHaveBeenCalled(); h.oneDispatch();
  });

  it.each(['receipt timeout', 'receipt RPC error', 'canonical timeout', 'canonical RPC error'])('preserves RPC failure cause: %s', async fault => {
    const h = await harness(kind), cause = new Error(fault);
    if (fault.startsWith('receipt')) h.wait.mockRejectedValue(cause); else h.canonical.mockRejectedValue(cause);
    let caught: unknown; try {await h.execute();} catch (error) {caught = error;}
    expect(caught).toBeInstanceOf(TransactionFlowError);
    expect(caught).toMatchObject({phase: 'confirmation_unknown', hash: txHash, cause});
    expect(h.updates.map(u => u.phase)).toEqual(['awaiting_signature', 'pending', 'confirmation_unknown']);
    h.oneDispatch();
    if (h.readProject) expect(h.readProject).not.toHaveBeenCalled();
  });

  it.each(['mismatch', 'null hash', 'null block'] as const)('rejects unavailable canonical evidence: %s', async fault => {
    const h = await harness(kind);
    h.canonical.mockResolvedValue((fault === 'null block' ? null : {hash: fault === 'mismatch' ? otherHash : null}) as never);
    await expect(h.execute()).rejects.toMatchObject({phase: 'confirmation_unknown', hash: txHash});
    expect(h.updates.some(u => u.phase === 'confirmed' || u.phase === 'reverted')).toBe(false); h.oneDispatch();
  });

  it('classifies a valid canonical reverted receipt without confirming', async () => {
    const h = await harness(kind); h.wait.mockResolvedValue({...h.valid, status: 'reverted'} as never);
    await expect(h.execute()).rejects.toMatchObject({phase: 'reverted', hash: txHash});
    expect(h.updates.map(u => u.phase)).toEqual(['awaiting_signature', 'pending', 'reverted']);
    if (h.readProject) expect(h.readProject).not.toHaveBeenCalled(); h.oneDispatch();
  });

  it.each([0n, 100n, BigInt(Number.MAX_SAFE_INTEGER) + 1n])('confirms valid bigint blockNumber %s exactly once', async blockNumber => {
    const h = await harness(kind); h.wait.mockResolvedValue({...h.valid, blockNumber} as never);
    h.canonical.mockResolvedValue({number: blockNumber, hash: `0x${'B'.repeat(64)}`} as never);
    await expect(h.execute()).resolves.toBeDefined();
    expect(h.updates.map(u => u.phase)).toEqual(['awaiting_signature', 'pending', 'confirmed']);
    expect(h.updates.at(-1)).toMatchObject({hash: txHash, receiptBlockNumber: blockNumber});
    expect(h.canonical).toHaveBeenCalledExactlyOnceWith({blockNumber}); h.oneDispatch();
    if (h.readProject) expect(h.readProject).toHaveBeenCalledExactlyOnceWith(projectId);
  });

  it('stays pending until receipt arrives and does not emit duplicate confirmation', async () => {
    const h = await harness(kind);
    let resolve!: (receipt: TransactionReceipt) => void;
    h.wait.mockImplementation(() => new Promise(r => {resolve = r;}));
    const operation = h.execute();
    await vi.waitFor(() => expect(h.wait).toHaveBeenCalledTimes(1));
    expect(h.updates.map(u => u.phase)).toEqual(['awaiting_signature', 'pending']);
    expect(h.canonical).not.toHaveBeenCalled();
    resolve(h.valid); await operation; resolve(h.valid); await Promise.resolve();
    expect(h.updates.filter(u => u.phase === 'confirmed')).toHaveLength(1); h.oneDispatch();
  });
});
