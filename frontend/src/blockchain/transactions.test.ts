import {describe, expect, it, vi} from 'vitest';
import type {Hash, TransactionReceipt} from 'viem';
import {
  contributionStep,
  loadFreshState,
  runTransaction,
  TransactionFlowError,
  WrongNetworkError,
} from './transactions';

const HASH = `0x${'1'.repeat(64)}` as Hash;

function receipt(status: 'success' | 'reverted'): TransactionReceipt {
  return {status} as TransactionReceipt;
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
