import {markExternalWalletRequestPending, setWalletRequestPending, walletRequestPending, walletSessionRevision, authorizeWalletSession, notifyWalletSession} from './walletConnectionState';
import {getAddress, isAddress, type Address} from 'viem';
import {inspectProvider, walletRequestWithTimeout, WalletRequestTimeoutError, type SelectedWalletProvider} from './walletProvider';
import {authorizeOwnerWalletReads} from '../app/ownerWalletPolicy';
import {messages} from '../i18n';

const t = () => messages('core').walletReconnect;

export type WalletReconnectDiagnostic = {
  startedAt: string;
  elapsedMs: number;
  origin?: string;
  previousAccount?: Address;
  stage: 'selecting_provider' | 'requesting_accounts' | 'verifying_accounts' | 'complete' | 'failed';
  requestStatus: 'not_sent' | 'pending' | 'resolved' | 'rejected' | 'timeout';
  provider?: {label: string; source: string; uuid?: string; candidateCount: number};
  requestedAt?: string;
  settledAt?: string;
  returnedAccounts?: readonly Address[];
  readbackAccounts?: readonly Address[];
  chainId?: number;
  accountUnchanged?: boolean;
  error?: {message: string; code?: number; reason?: 'wallet_missing'; stage: string; timedOut: boolean};
};

export type WalletReconnectOptions = {
  previousAccount?: Address;
  origin?: string;
  onDiagnostic?: (diagnostic: WalletReconnectDiagnostic) => void;
};

// Wallets can reject with plain {code, message} objects, not only Error instances.
function connectionError(cause: unknown): {message: string; code?: number; reason?: 'wallet_missing'} {
  let current = cause;
  let message: string | undefined;
  let code: number | undefined;
  let missing = false;
  for (let depth = 0; depth < 8 && current && typeof current === 'object'; depth += 1) {
    const item = current as {message?: unknown; code?: unknown; cause?: unknown};
    if (!message && typeof item.message === 'string') {message = item.message; missing = item.code === 'wallet_missing';}
    if (typeof item.code === 'number') code = item.code;
    current = item.cause;
  }
  return {message: message ?? (typeof cause === 'string' ? cause : t().resultUnread), code, ...missing && {reason: 'wallet_missing' as const}};
}

export async function reconnectWallet(
  select: () => Promise<SelectedWalletProvider>, expectedChainId: number, options: WalletReconnectOptions = {},
) {
  if (walletRequestPending) throw Object.assign(new Error('Wallet connection already pending'), {code: -32002});
  authorizeOwnerWalletReads();
  const revision = walletSessionRevision;
  const verifySession = () => {
    if (walletSessionRevision !== revision) throw new Error(t().sessionEnded);
  };
  setWalletRequestPending(true);
  let providerRequestStarted = false;
  const started = Date.now();
  let state: WalletReconnectDiagnostic = {
    startedAt: new Date(started).toISOString(), elapsedMs: 0,
    origin: options.origin, previousAccount: options.previousAccount,
    stage: 'selecting_provider', requestStatus: 'not_sent',
  };
  const emit = (update: Partial<WalletReconnectDiagnostic>) => {
    state = {...state, ...update, elapsedMs: Date.now() - started};
    options.onDiagnostic?.(state);
  };
  emit({});
  try {
    const selected = await select();
    verifySession();
    emit({
      provider: {label: selected.label, source: selected.source, uuid: selected.uuid, candidateCount: selected.candidateCount},
      stage: 'requesting_accounts', requestStatus: 'pending', requestedAt: new Date().toISOString(),
    });
    // Call the selected EIP-1193 object directly: one request, no wrapper retries,
    // no account selector assumption. Preserve the actual returned address order.
    const request = Promise.resolve().then(() => selected.provider.request({method: 'eth_requestAccounts'}));
    providerRequestStarted = true;
    // A UI timeout cannot cancel an extension dialog. Release only on actual settlement.
    void request.then(accounts => {
      setWalletRequestPending(false);
      if (walletSessionRevision === revision && Array.isArray(accounts) && accounts.length > 0
        && accounts.every(value => typeof value === 'string' && isAddress(value, {strict: false}))) {
        authorizeWalletSession(); notifyWalletSession();
      }
    },
      cause => {if (connectionError(cause).code === -32002 || /already pending|already processing/i.test(connectionError(cause).message)) markExternalWalletRequestPending(); else setWalletRequestPending(false);});
    const accounts = await walletRequestWithTimeout(request, 'eth_requestAccounts', 120_000);
    emit({requestStatus: 'resolved', settledAt: new Date().toISOString()});
    verifySession();
    if (!Array.isArray(accounts) || !accounts.every(value => typeof value === 'string' && isAddress(value, {strict: false}))) {
      throw new Error(t().accountsInvalid);
    }
    emit({returnedAccounts: [...accounts]});
    if (!accounts.length) throw new Error(t().accountsEmpty);
    const account = getAddress(accounts[0]);
    emit({stage: 'verifying_accounts'});
    const readback = async () => {
      const diagnostic = await inspectProvider(selected, expectedChainId);
      verifySession();
      emit({readbackAccounts: diagnostic.accounts, chainId: diagnostic.detectedChainId});
      return diagnostic;
    };
    let diagnostic = await readback();
    for (let attempt = 0; attempt < 4 && diagnostic.account?.toLowerCase() !== account.toLowerCase(); attempt += 1) {
      await new Promise(resolve => setTimeout(resolve, 250));
      diagnostic = await readback();
    }
    if (diagnostic.account?.toLowerCase() !== account.toLowerCase()) {
      throw new Error(diagnostic.account
        ? t().accountMismatch(account, diagnostic.account)
        : t().accountAbsent(account));
    }
    emit({stage: 'complete', accountUnchanged: options.previousAccount
      ? options.previousAccount.toLowerCase() === account.toLowerCase() : undefined});
    return {account, chainId: diagnostic.detectedChainId!, diagnostic};
  } catch (cause) {
    const timedOut = cause instanceof WalletRequestTimeoutError;
    emit({
      stage: 'failed',
      requestStatus: state.requestStatus === 'pending' ? (timedOut ? 'timeout' : 'rejected') : state.requestStatus,
      // A timeout ends our wait; it is NOT evidence the provider promise settled.
      settledAt: state.requestStatus === 'pending' && !timedOut ? new Date().toISOString() : state.settledAt,
      error: {...connectionError(cause), stage: state.stage, timedOut},
    });
    throw cause;
  } finally {
    if (!providerRequestStarted) setWalletRequestPending(false);
  }
}
