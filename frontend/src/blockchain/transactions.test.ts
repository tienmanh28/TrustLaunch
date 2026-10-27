import {describe, expect, it, vi} from 'vitest';
import type {Hash, TransactionReceipt} from 'viem';
import {
  contributionStep,
  loadFreshState,
  runTransaction,
  simulateBeforeSubmission,
  TransactionFlowError,
  WrongNetworkError,
} from './transactions';

const HASH = `0x${'1'.repeat(64)}` as Hash;

function receipt(status: 'success' | 'reverted'): TransactionReceipt {
  return {status, transactionHash: HASH} as TransactionReceipt;
}

describe('runTransaction', () => {
  it('stops before requesting a signature on the wrong network', async () => {
    const requestSignature = vi.fn(async () => HASH);
    const updates: string[] = [];

    await expect(runTransaction({
      expectedChainId: 11155111,
      getChainId: async () => 1,
      requestSignature,
      waitForReceipt: async () => receipt('success'),
      onUpdate: update => updates.push(update.phase),
    })).rejects.toBeInstanceOf(WrongNetworkError);

    expect(requestSignature).not.toHaveBeenCalled();
    expect(updates).toEqual(['wrong_network']);
  });

  it('classifies EIP-1193 code 4001 as user rejection', async () => {
    const updates: string[] = [];
    const rejected = Object.assign(new Error('Rejected'), {code: 4001});

    await expect(runTransaction({
      expectedChainId: 11155111,
      getChainId: async () => 11155111,
      requestSignature: async () => { throw rejected; },
      waitForReceipt: async () => receipt('success'),
      onUpdate: update => updates.push(update.phase),
    })).rejects.toMatchObject({phase: 'user_rejected'} satisfies Partial<TransactionFlowError>);

    expect(updates).toEqual(['awaiting_signature', 'user_rejected']);
  });

  it('reports a reverted receipt as a failed transaction', async () => {
    const updates: Array<{phase: string; hash?: Hash}> = [];

    await expect(runTransaction({
      expectedChainId: 11155111,
      getChainId: async () => 11155111,
      requestSignature: async () => HASH,
      waitForReceipt: async () => receipt('reverted'),
      onUpdate: update => updates.push(update),
    })).rejects.toMatchObject({phase: 'reverted', hash: HASH} satisfies Partial<TransactionFlowError>);

    expect(updates.map(update => update.phase)).toEqual(['awaiting_signature', 'pending', 'reverted']);
    expect(updates.at(-1)?.hash).toBe(HASH);
  });

  it('preserves the hash when receipt confirmation is unavailable', async () => {
    const updates: Array<{phase: string; hash?: Hash}> = [];

    await expect(runTransaction({
      expectedChainId: 11155111,
      getChainId: async () => 11155111,
      requestSignature: async () => HASH,
      waitForReceipt: async () => { throw new Error('RPC timed out'); },
      onUpdate: update => updates.push(update),
    })).rejects.toMatchObject({phase: 'confirmation_unknown', hash: HASH} satisfies Partial<TransactionFlowError>);

    expect(updates.map(update => update.phase)).toEqual(['awaiting_signature', 'pending', 'confirmation_unknown']);
    expect(updates.at(-1)?.hash).toBe(HASH);
  });
});

describe('on-chain state policy', () => {
  it('requires approval before contribution when allowance is too small', () => {
    expect(contributionStep(99n, 100n)).toBe('approve');
    expect(contributionStep(100n, 100n)).toBe('contribute');
  });

  it('reads fresh state again after a page reload instead of caching it', async () => {
    const readFromChain = vi.fn()
      .mockResolvedValueOnce({totalContributed: 10n})
      .mockResolvedValueOnce({totalContributed: 20n});

    expect(await loadFreshState(readFromChain)).toEqual({totalContributed: 10n});
    expect(await loadFreshState(readFromChain)).toEqual({totalContributed: 20n});
    expect(readFromChain).toHaveBeenCalledTimes(2);
  });
});


describe('FR-05 submission boundaries (stub callbacks; no real wallet)', () => {
  const base = () => ({expectedChainId: 11155111, getChainId: async () => 11155111,
    waitForReceipt: vi.fn(async () => receipt('success')), onUpdate: vi.fn()});
  it.each(['RPC timeout', 'execution reverted', 'disconnected after dispatch'])('does not infer a revert before hash: %s', async message => {
    const runner = base(), requestSignature = vi.fn(async () => {throw new Error(message);});
    await expect(runTransaction({...runner, requestSignature})).rejects.toMatchObject({phase: 'submission_unknown', hash: undefined});
    expect(runner.onUpdate.mock.calls.map(([u]) => u.phase)).toEqual(['awaiting_signature', 'submission_unknown']);
    expect(requestSignature).toHaveBeenCalledTimes(1); expect(runner.waitForReceipt).not.toHaveBeenCalled();
  });
  it('separates a failing simulation from submission and never calls the signer', async () => {
    const runner = base(), submit = vi.fn(async () => HASH);
    await expect(runTransaction({...runner, prepareSignature: async () => {
      await simulateBeforeSubmission(async () => {throw Error('execution reverted');}); return submit;
    }})).rejects.toMatchObject({phase: 'simulation_failed'});
    expect(submit).not.toHaveBeenCalled(); expect(runner.onUpdate.mock.calls.map(([u]) => u.phase)).toEqual(['simulation_failed']);
  });
  it('separates a pre-dispatch session failure from unknown submission', async () => {
    const runner = base();
    await expect(runTransaction({...runner, prepareSignature: async () => {throw Error('account changed');}})).rejects.toMatchObject({phase: 'preparation_failed'});
    expect(runner.waitForReceipt).not.toHaveBeenCalled();
  });
  it('recognizes nested rejection without recursive cycles', async () => {
    const runner = base(), error = {code: -1, cause: {code: 4001}};
    await expect(runTransaction({...runner, requestSignature: async () => {throw error;}})).rejects.toMatchObject({phase: 'user_rejected'});
    const cycle: {cause?: unknown} = {}; cycle.cause = cycle;
    await expect(runTransaction({...runner, requestSignature: async () => {throw cycle;}})).rejects.toMatchObject({phase: 'submission_unknown'});
  });
  it.each(['success', 'reverted', 'receipt_timeout'] as const)('retains and observes a late hash exactly once: %s', async outcome => {
    vi.useFakeTimers();
    try {
      let resolve!: (hash: Hash) => void;
      const runner = base(), submit = vi.fn(() => new Promise<Hash>(r => {resolve = r;}));
      runner.waitForReceipt.mockImplementation(async () => {if (outcome === 'receipt_timeout') throw Error('RPC timeout'); return receipt(outcome);});
      const assertion = expect(runTransaction({...runner, requestSignature: submit, submissionTimeoutMs: 100})).rejects.toMatchObject({phase: 'submission_unknown'});
      await vi.advanceTimersByTimeAsync(100); await assertion;
      expect(runner.onUpdate.mock.calls.at(-1)?.[0].phase).toBe('submission_unknown');
      resolve(HASH); await vi.advanceTimersByTimeAsync(0);
      expect(runner.onUpdate.mock.calls.at(-2)?.[0]).toEqual({phase: 'pending', hash: HASH});
      expect(runner.onUpdate.mock.calls.at(-1)?.[0]).toMatchObject({phase: outcome === 'success' ? 'confirmed' : outcome === 'reverted' ? 'reverted' : 'confirmation_unknown', hash: HASH});
      expect(submit).toHaveBeenCalledTimes(1); expect(runner.waitForReceipt).toHaveBeenCalledExactlyOnceWith(HASH);
    } finally {vi.useRealTimers();}
  });
  it('observes late user rejection after the watchdog without retry or unhandled rejection', async () => {
    vi.useFakeTimers();
    try {
      let reject!: (error: unknown) => void; const runner = base(), submit = vi.fn(() => new Promise<Hash>((_r, j) => {reject = j;}));
      const assertion = expect(runTransaction({...runner, requestSignature: submit, submissionTimeoutMs: 100})).rejects.toMatchObject({phase: 'submission_unknown'});
      await vi.advanceTimersByTimeAsync(100); await assertion;
      reject({code: 4001}); await vi.advanceTimersByTimeAsync(0);
      expect(runner.onUpdate.mock.calls.at(-1)?.[0].phase).toBe('user_rejected'); expect(submit).toHaveBeenCalledTimes(1);
    } finally {vi.useRealTimers();}
  });
});

it.each([{status:'unknown'},{status:'reverted',transactionHash:`0x${'2'.repeat(64)}`}])('does not claim on-chain revert from an invalid or mismatched receipt: %j',async invalid=>{
  const update=vi.fn();
  await expect(runTransaction({expectedChainId:11155111,getChainId:async()=>11155111,requestSignature:async()=>HASH,
    waitForReceipt:async()=>invalid as TransactionReceipt,onUpdate:update})).rejects.toMatchObject({phase:'confirmation_unknown',hash:HASH});
  expect(update).toHaveBeenLastCalledWith(expect.objectContaining({phase:'confirmation_unknown',hash:HASH}));
});
it('does not poll an invalid wallet hash or retry submission',async()=>{
  const submit=vi.fn(async()=> '0x1' as Hash),wait=vi.fn();
  await expect(runTransaction({expectedChainId:11155111,getChainId:async()=>11155111,requestSignature:submit,waitForReceipt:wait,onUpdate:()=>{}})).rejects.toMatchObject({phase:'submission_unknown'});
  expect(submit).toHaveBeenCalledTimes(1);expect(wait).not.toHaveBeenCalled();
});

it('clears the submission watchdog for a synchronous wallet rejection',async()=>{
  vi.useFakeTimers();try{
    const update=vi.fn();
    await expect(runTransaction({expectedChainId:11155111,getChainId:async()=>11155111,requestSignature:()=>{throw {code:4001};},waitForReceipt:vi.fn(),onUpdate:update})).rejects.toMatchObject({phase:'user_rejected'});
    await vi.advanceTimersByTimeAsync(91_000);
    expect(update.mock.calls.map(([u])=>u.phase)).toEqual(['awaiting_signature','user_rejected']);
  }finally{vi.useRealTimers();}
});
