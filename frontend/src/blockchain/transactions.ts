import type {Hash, TransactionReceipt} from 'viem';
import type {TransactionPhase, TransactionUpdate} from './types';

export class WrongNetworkError extends Error {
  constructor(public readonly expected: number, public readonly actual: number) {
    super(`Wrong network: expected ${expected}, received ${actual}`);
  }
}

export class TransactionFlowError extends Error {
  constructor(
    public readonly phase: Extract<TransactionPhase, 'user_rejected' | 'reverted' | 'confirmation_unknown'>,
    cause: unknown,
    public readonly hash?: Hash,
  ) {
    super(phase === 'user_rejected'
      ? 'User rejected the wallet request'
      : phase === 'confirmation_unknown'
        ? 'Could not confirm this transaction yet. Check its explorer link before retrying.'
        : readableError(cause));
    this.cause = cause;
  }
}

function nestedCode(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const candidate = error as {code?: unknown; cause?: unknown};
  if (typeof candidate.code === 'number') return candidate.code;
  return nestedCode(candidate.cause);
}

export function isUserRejected(error: unknown): boolean {
  return nestedCode(error) === 4001;
}

export function readableError(error: unknown): string {
  if (error instanceof Error) {
    const details = error as Error & {shortMessage?: string};
    return details.shortMessage || error.message;
  }
  return 'Transaction reverted or could not be submitted';
}

interface TransactionRunner {
  expectedChainId: number;
  getChainId: () => Promise<number>;
  requestSignature: () => Promise<Hash>;
  waitForReceipt: (hash: Hash) => Promise<TransactionReceipt>;
  onUpdate: (update: TransactionUpdate) => void;
}

export async function runTransaction(runner: TransactionRunner): Promise<TransactionReceipt> {
  const actualChainId = await runner.getChainId();
  if (actualChainId !== runner.expectedChainId) {
    runner.onUpdate({phase: 'wrong_network', message: `Expected chain ${runner.expectedChainId}`});
    throw new WrongNetworkError(runner.expectedChainId, actualChainId);
  }

  runner.onUpdate({phase: 'awaiting_signature'});
  let hash: Hash;
  try {
    hash = await runner.requestSignature();
  } catch (error) {
    const phase = isUserRejected(error) ? 'user_rejected' : 'reverted';
    runner.onUpdate({phase, message: readableError(error)});
    throw new TransactionFlowError(phase, error);
  }

  runner.onUpdate({phase: 'pending', hash});
  let receipt: TransactionReceipt;
  try {
    receipt = await runner.waitForReceipt(hash);
  } catch (error) {
    runner.onUpdate({phase: 'confirmation_unknown', hash, message: readableError(error)});
    throw new TransactionFlowError('confirmation_unknown', error, hash);
  }

  if (receipt.status !== 'success') {
    const error = new Error('Transaction receipt has reverted status');
    runner.onUpdate({phase: 'reverted', hash, message: error.message});
    throw new TransactionFlowError('reverted', error, hash);
  }

  runner.onUpdate({phase: 'confirmed', hash});
  return receipt;
}

export function contributionStep(allowance: bigint, requestedAmount: bigint): 'approve' | 'contribute' {
  return allowance < requestedAmount ? 'approve' : 'contribute';
}

export async function loadFreshState<T>(readFromChain: () => Promise<T>): Promise<T> {
  return readFromChain();
}
