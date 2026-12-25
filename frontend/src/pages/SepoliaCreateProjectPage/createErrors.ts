import type {ClientErrorCode} from '../../blockchain/clientError';
import {findContractError, scheduleIssueFromError} from '../../blockchain/contractErrors';
import {TokenAmountError} from '../../blockchain/tokenAmount';
import {TransactionFlowError, WrongNetworkError} from '../../blockchain/transactions';
import {ScheduleError} from '../../blockchain/v2Rules';
import {WalletRequestTimeoutError} from '../../blockchain/walletProvider';
import type vi from '../../i18n/messages/full/createCopy.vi';

/** A sentence of the createCopy dictionary, or 'raw' when the error's own text already says it best. */
export type CreateReason = keyof typeof vi | 'raw';

/** An error of the create form. The reason is the same in every language; the message is for the technical details. */
export class CreateFlowError extends Error {
  constructor(readonly reason: CreateReason, message: string) {super(message);}
}

const CONTRACT_REASONS: Record<string, CreateReason> = {
  DuplicateProject: 'duplicate', InvalidCoordinatorBinding: 'raw', UnsupportedCoordinatorTerms: 'raw',
  TokenCallFailed: 'raw', TokenBalanceQueryFailed: 'raw',
};
/** Codes of the shared checks. 'action_check' covers wallet, RPC and configuration problems, so its own text is the exact one. */
const CLIENT_REASONS: Record<ClientErrorCode, CreateReason> = {
  action_check: 'raw', wallet_missing: 'unknown', superseded_release: 'raw',
  wrong_chain: 'wrongNetwork', session_changed: 'changed', coordinator_terms: 'raw', upload_failed: 'storage', check_failed: 'unknown',
  project_slug: 'slug', project_reviewer: 'reviewerSame', project_terms: 'funding', project_total: 'allocationTotal',
  metadata_incomplete: 'metadataMissing', metadata_count: 'storedMismatch', metadata_link: 'metadataLink',
  metadata_unread: 'storedUnread', metadata_mismatch: 'storedMismatch', metadata_too_large: 'unknown', metadata_unusable: 'unknown',
};
// Library and RPC pool names, never translated.
const RPC_NAMES = new Set(['LimitExceededRpcError', 'HttpRequestError', 'TimeoutError', 'WebSocketRequestError', 'SocketClosedError', 'UnknownRpcError', 'InternalRpcError']);
const RPC_POOL_FAILURE = /^(Live Sepolia unavailable|RPC HTTP \d|RPC request timeout|Total RPC deadline exceeded)/;

/** Why the action failed, read from error classes, codes and contract error names, never from translated text. */
export function createReason(error: unknown): CreateReason | undefined {
  let inFlow = false, rpc = false, current = error;
  for (let depth = 0; depth < 12 && current && typeof current === 'object'; depth++) {
    if (current instanceof CreateFlowError) return current.reason;
    if (current instanceof ScheduleError) return 'raw';
    if (current instanceof TokenAmountError) return current.code === 'precision' ? 'precision' : 'raw';
    if (current instanceof WrongNetworkError) return 'wrongNetwork';
    if (current instanceof TransactionFlowError) {
      if (current.phase === 'user_rejected') return 'rejected';
      if (current.phase !== 'simulation_failed' && current.phase !== 'preparation_failed') return 'unknown';
      inFlow = true;
    }
    if (current instanceof WalletRequestTimeoutError) return 'unknown';
    const {code, name, status, message, cause} = current as {code?: unknown; name?: unknown; status?: unknown; message?: unknown; cause?: unknown};
    if (typeof code === 'string' && Object.hasOwn(CLIENT_REASONS, code)) return CLIENT_REASONS[code as ClientErrorCode];
    if (code === 4001) return 'rejected';
    if (code === -32002) return 'raw'; // MetaMask already has a request open.
    if (name === 'InsufficientFundsError') return 'insufficient';
    if (RPC_NAMES.has(String(name)) || status === 429 || typeof message === 'string' && RPC_POOL_FAILURE.test(message)) rpc = true;
    current = cause;
  }
  if (scheduleIssueFromError(error)) return 'raw';
  const contract = findContractError(error);
  if (contract) return CONTRACT_REASONS[contract.name] ?? 'unknown';
  return rpc ? inFlow ? 'unknown' : 'raw' : undefined;
}
