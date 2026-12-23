import type {Hash, TransactionReceipt} from 'viem';
import type {TransactionPhase, TransactionUpdate} from './types';
import {requireTransactionAccess} from '../app/presentation';
import {contractErrorMessage} from './contractErrors';

export class WrongNetworkError extends Error {
  constructor(public readonly expected: number, public readonly actual: number) {
    super(`Wrong network: expected ${expected}, received ${actual}`);
  }
}

export class TransactionFlowError extends Error {
  constructor(
    public readonly phase: Extract<TransactionPhase, 'user_rejected' | 'reverted' | 'confirmation_unknown' | 'submission_unknown' | 'simulation_failed' | 'preparation_failed'>,
    cause: unknown,
    public readonly hash?: Hash,
  ) {
    super(phase === 'user_rejected'
      ? 'User rejected the wallet request'
      : phase === 'submission_unknown'
        ? 'Chưa rõ ví đã gửi giao dịch hay chưa. Kiểm tra hoạt động trong ví; không gửi lại hoặc tải lại trang khi chưa đối chiếu.'
      : phase === 'simulation_failed'
        ? `Simulation thất bại; chưa yêu cầu ví gửi giao dịch. ${readableError(cause)}`
      : phase === 'preparation_failed'
        ? `Kiểm tra trước khi gửi thất bại; chưa yêu cầu ví gửi giao dịch. ${readableError(cause)}`
      : phase === 'confirmation_unknown'
        ? 'Could not confirm this transaction yet. Check its explorer link before retrying.'
        : readableError(cause));
    this.cause = cause;
  }
}

export function isUserRejected(error: unknown): boolean {
  const seen = new Set<unknown>();
  while (error && typeof error === 'object' && !seen.has(error)) {
    seen.add(error);
    const value = error as {code?: unknown; cause?: unknown};
    if (value.code === 4001) return true;
    error = value.cause;
  }
  return false;
}

// Only a simulation operation may produce this classification. Wallet transport
// errors, including messages containing "revert", never prove an on-chain revert.
export async function simulateBeforeSubmission<T>(simulate: () => Promise<T>): Promise<T> {
  try {return await simulate();}
  catch (cause) {throw new TransactionFlowError('simulation_failed', cause);}
}

export function readableError(error: unknown): string {
  // A flow error already carries the readable text of its cause plus what happened to the transaction.
  const known = error instanceof TransactionFlowError || error instanceof WrongNetworkError ? undefined : contractErrorMessage(error);
  if (known) return known;
  if (error instanceof Error) {
    const details = error as Error & {shortMessage?: string};
    return details.shortMessage || error.message;
  }
  return 'Chưa hoàn tất thao tác; chưa xác định kết quả giao dịch.';
}

interface TransactionRunner {
  expectedChainId: number;
  getChainId: () => Promise<number>;
  requestSignature?: () => Promise<Hash>;
  prepareSignature?: () => Promise<() => Promise<Hash>>;
  submissionTimeoutMs?: number;
  waitForReceipt: (hash: Hash) => Promise<TransactionReceipt>;
  onUpdate: (update: TransactionUpdate) => void;
}

export function receiptMatchesSubmission(receipt: TransactionReceipt | null | undefined, hash: Hash): boolean {
  return !!receipt && (receipt.status === 'success' || receipt.status === 'reverted')
    && typeof receipt.transactionHash === 'string'
    && receipt.transactionHash.toLowerCase() === hash.toLowerCase();
}

// Mined identity only: the caller still checks the canonical block. This does
// not establish finality or validate gateway-specific event/readback semantics.
export function isMinedReceiptForSubmission(receipt: TransactionReceipt | null | undefined, hash: Hash): receipt is TransactionReceipt {
  return !!receipt && receiptMatchesSubmission(receipt, hash)
    && /^0x[0-9a-fA-F]{64}$/.test(receipt.transactionHash)
    && typeof receipt.blockNumber === 'bigint' && receipt.blockNumber >= 0n
    && typeof receipt.blockHash === 'string' && /^0x[0-9a-fA-F]{64}$/.test(receipt.blockHash);
}

export async function runTransaction(runner: TransactionRunner): Promise<TransactionReceipt> {
  try {requireTransactionAccess();} catch (cause) {
    const error = new TransactionFlowError('preparation_failed', cause);
    runner.onUpdate({phase: error.phase, message: error.message});
    throw error;
  }
  const actualChainId = await runner.getChainId();
  if (actualChainId !== runner.expectedChainId) {
    runner.onUpdate({phase: 'wrong_network', message: `Expected chain ${runner.expectedChainId}`});
    throw new WrongNetworkError(runner.expectedChainId, actualChainId);
  }

  let submit = runner.requestSignature;
  if (runner.prepareSignature) {
    try {submit = await runner.prepareSignature();}
    catch (cause) {
      const error = cause instanceof TransactionFlowError ? cause : new TransactionFlowError('preparation_failed', cause);
      runner.onUpdate({phase: error.phase, message: error.message});
      throw error;
    }
  }
  if (!submit) throw new Error('Missing transaction submission callback');
  runner.onUpdate({phase: 'awaiting_signature'});
  let timer: ReturnType<typeof setTimeout> | undefined;
  const watchdog = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const error = new TransactionFlowError('submission_unknown', new Error('Wallet submission watchdog: 90s'));
      runner.onUpdate({phase: error.phase, message: error.message});
      reject(error);
    }, runner.submissionTimeoutMs ?? 90_000);
  });
  // Keep observing the original promise after the watchdog. Never dispatch a
  // second request. A late hash continues through the same receipt observer.
  const observed = (async () => {
    let hash: Hash;
    try {hash = await submit(); if (!/^0x[0-9a-fA-F]{64}$/.test(hash)) throw new Error('Wallet returned an invalid transaction hash');}
    catch (cause) {
      clearTimeout(timer);
      const phase = isUserRejected(cause) ? 'user_rejected' : 'submission_unknown';
      runner.onUpdate({phase, message: readableError(cause)});
      throw new TransactionFlowError(phase, cause);
    }
    clearTimeout(timer);
    runner.onUpdate({phase: 'pending', hash});
    let receipt: TransactionReceipt;
    try {receipt = await runner.waitForReceipt(hash);}
    catch (cause) {
      runner.onUpdate({phase: 'confirmation_unknown', hash, message: readableError(cause)});
      throw new TransactionFlowError('confirmation_unknown', cause, hash);
    }
    if (!receiptMatchesSubmission(receipt, hash)) {
      const cause = new Error('Receipt does not prove the submitted transaction outcome');
      runner.onUpdate({phase: 'confirmation_unknown', hash, message: cause.message});
      throw new TransactionFlowError('confirmation_unknown', cause, hash);
    }
    if (receipt.status === 'reverted') {
      const error = new Error('Transaction receipt has reverted status');
      runner.onUpdate({phase: 'reverted', hash, message: error.message, receiptBlockNumber: receipt.blockNumber});
      throw new TransactionFlowError('reverted', error, hash);
    }
    runner.onUpdate({phase: 'confirmed', hash, receiptBlockNumber: receipt.blockNumber});
    return receipt;
  })();
  // Promise.race attaches rejection handlers to both branches, including late
  // rejection after timeout. The observer does not cancel the wallet request.
  return Promise.race([observed, watchdog]);
}

export function contributionStep(allowance: bigint, requestedAmount: bigint): 'approve' | 'contribute' {
  return allowance < requestedAmount ? 'approve' : 'contribute';
}

export async function loadFreshState<T>(readFromChain: () => Promise<T>): Promise<T> {
  return readFromChain();
}
