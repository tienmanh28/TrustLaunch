import type {Hash, TransactionReceipt} from 'viem';
import type {TransactionPhase, TransactionUpdate} from './types';
import {requireTransactionAccess} from '../app/presentation';
import {contractErrorMessage} from './contractErrors';

const USER_REJECTED = 'Bạn đã từ chối yêu cầu trong ví.';
/** The wallet's transaction was mined, the action inside it was not carried out. Safe to retry after a fresh read. */
export const NOT_EXECUTED = 'Giao dịch của ví đã vào block nhưng thao tác chưa được thực hiện: hợp đồng TrustLaunch không ghi nhận gì. Ví có thể đã gói thao tác trong “Redeem Delegations” và phần bên trong thất bại. Đọc lại trạng thái trước khi thử lại.';
const RECEIPT_REVERTED = 'Giao dịch đã được ghi vào block nhưng thực thi thất bại (revert).';

export class WrongNetworkError extends Error {
  constructor(public readonly expected: number, public readonly actual: number) {
    super(`Wrong network: expected ${expected}, received ${actual}`);
  }
}

export class TransactionFlowError extends Error {
  constructor(
    public readonly phase: Extract<TransactionPhase, 'user_rejected' | 'reverted' | 'not_executed' | 'confirmation_unknown' | 'submission_unknown' | 'simulation_failed' | 'preparation_failed'>,
    cause: unknown,
    public readonly hash?: Hash,
    /** Block of a mined receipt, so that the caller can re-read state at or after it. */
    public readonly blockNumber?: bigint,
  ) {
    super(phase === 'user_rejected'
      ? USER_REJECTED
      : phase === 'submission_unknown'
        ? 'Chưa rõ ví đã gửi giao dịch hay chưa. Kiểm tra hoạt động trong ví; không gửi lại hoặc tải lại trang khi chưa đối chiếu.'
      : phase === 'simulation_failed'
        ? `Chạy thử giao dịch thất bại; chưa yêu cầu ví gửi giao dịch. ${readableError(cause)}`
      : phase === 'preparation_failed'
        ? `Kiểm tra trước khi gửi thất bại; chưa yêu cầu ví gửi giao dịch. ${readableError(cause)}`
      : phase === 'confirmation_unknown'
        ? 'Chưa xác nhận được giao dịch này. Mở liên kết explorer để kiểm tra trước khi thử lại.'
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

// Our RPC pool throws plain errors, which viem wraps as "An unknown RPC error occurred."
const RPC_POOL_FAILURE = /^(Live Sepolia unavailable|RPC HTTP \d|RPC request timeout|Total RPC deadline exceeded)/;
const RPC_FAILURE_NAMES = new Set(['HttpRequestError', 'TimeoutError', 'WebSocketRequestError', 'SocketClosedError']);

/** Vietnamese text for the common wallet and connection failures. None of these may suggest sending again. */
function connectionErrorMessage(error: unknown): string | undefined {
  if (isUserRejected(error)) return USER_REJECTED;
  let unexplained = false;
  let current: unknown = error;
  for (let depth = 0; depth < 12 && current && typeof current === 'object'; depth++) {
    const {name, message, status, cause} = current as {name?: unknown; message?: unknown; status?: unknown; cause?: unknown};
    const text = typeof message === 'string' ? message : '';
    if (current instanceof WrongNetworkError) return `Ví đang ở mạng khác (chain ID ${current.actual}). Hãy chuyển sang chain ID ${current.expected}.`;
    if (name === 'InsufficientFundsError') return 'Ví không đủ ETH để trả phí mạng cho giao dịch này.';
    if (name === 'LimitExceededRpcError' || status === 429 || text === 'RPC HTTP 429') return 'Máy chủ RPC đang quá tải (429). Hãy chờ một chút rồi đọc lại.';
    if (RPC_FAILURE_NAMES.has(String(name)) || RPC_POOL_FAILURE.test(text)) return 'Không đọc được dữ liệu từ máy chủ RPC. Hãy đọc lại sau ít phút.';
    if (name === 'UnknownRpcError' || name === 'InternalRpcError') unexplained = true;
    current = cause;
  }
  return unexplained ? 'Máy chủ RPC hoặc ví báo lỗi nhưng không nêu rõ nguyên nhân. Hãy đọc lại trạng thái trước khi thao tác tiếp.' : undefined;
}

export function readableError(error: unknown): string {
  // A flow error already carries the readable text of its cause plus what happened to the transaction.
  const known = error instanceof TransactionFlowError ? undefined : contractErrorMessage(error) ?? connectionErrorMessage(error);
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
  /** Does the receipt carry the contract event of this action? Omit only when waitForReceipt already proves the event. */
  outcome?: (receipt: TransactionReceipt) => boolean;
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
    runner.onUpdate({phase: 'wrong_network', message: `Cần mạng có Chain ID ${runner.expectedChainId}`});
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
      const error = new TransactionFlowError(isUserRejected(cause) ? 'user_rejected' : 'submission_unknown', cause);
      runner.onUpdate({phase: error.phase, message: error.message});
      throw error;
    }
    clearTimeout(timer);
    runner.onUpdate({phase: 'pending', hash});
    let receipt: TransactionReceipt;
    try {receipt = await runner.waitForReceipt(hash);}
    catch (cause) {
      const error = new TransactionFlowError('confirmation_unknown', cause, hash);
      runner.onUpdate({phase: error.phase, hash, message: error.message});
      throw error;
    }
    if (!receiptMatchesSubmission(receipt, hash)) {
      const error = new TransactionFlowError('confirmation_unknown', new Error('Receipt does not prove the submitted transaction outcome'), hash);
      runner.onUpdate({phase: error.phase, hash, message: error.message});
      throw error;
    }
    if (receipt.status === 'reverted') {
      const error = new Error(RECEIPT_REVERTED);
      runner.onUpdate({phase: 'reverted', hash, message: error.message, receiptBlockNumber: receipt.blockNumber});
      throw new TransactionFlowError('reverted', error, hash);
    }
    if (runner.outcome) {
      if (!Array.isArray(receipt.logs)) {
        const error = new TransactionFlowError('confirmation_unknown', new Error('Receipt has no logs; the action outcome is unproven'), hash);
        runner.onUpdate({phase: error.phase, hash, message: error.message});
        throw error;
      }
      if (!runner.outcome(receipt)) {
        const error = new TransactionFlowError('not_executed', new Error(NOT_EXECUTED), hash, receipt.blockNumber);
        runner.onUpdate({phase: error.phase, hash, message: error.message, receiptBlockNumber: receipt.blockNumber});
        throw error;
      }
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
