import {isOwnerReview} from '../../app/presentation';
import {authorizeOwnerWalletReads} from '../../app/ownerWalletPolicy';
import {reconnectWallet} from '../../blockchain/walletReconnect';
import {walletConnectionMessage} from '../../blockchain/walletConnectionState';
import {useCallback, useEffect, useRef, useState} from 'react';
import type {Address, Hash} from 'viem';
import {ReviewerGateway} from '../../blockchain/reviewerGateway';
import {inspectProvider, selectWalletProvider, watchProviderChanges, walletRequestWithTimeout, type SelectedWalletProvider, type WalletDiagnostic, type WalletProviderChange} from '../../blockchain/walletProvider';
import {reviewerError, type ReviewerAction, type ReviewerSnapshot} from '../../blockchain/reviewerModel';
import {NOT_EXECUTED, TransactionFlowError, WrongNetworkError, readableError} from '../../blockchain/transactions';
import type {TransactionUpdate} from '../../blockchain/types';

export function useReviewerAccount(gateway?: ReviewerGateway) {
  const [wallet, setWallet] = useState<WalletDiagnostic>();
  const [snapshot, setSnapshot] = useState<ReviewerSnapshot>();
  const [loading, setLoading] = useState(false);
  const [stale, setStale] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [diagnostic, setDiagnostic] = useState('');
  const [notice, setNotice] = useState('');
  const [tx, setTx] = useState<Omit<TransactionUpdate, 'phase'> & {phase: TransactionUpdate['phase'] | 'preparing'; sender?: Address; action?: ReviewerAction; chainId?: number}>({phase: 'idle'});
  const [history, setHistory] = useState<{hash: Hash; sender: Address; action: ReviewerAction}[]>([]);
  const selected = useRef<SelectedWalletProvider | undefined>(undefined);
  const minimumBlocks = useRef(new Map<string, bigint>());
  const generation = useRef(0);
  const inFlight = useRef<{generation: number; promise: Promise<void>} | undefined>(undefined);
  const unwatch = useRef<(() => void) | undefined>(undefined);
  const operation = useRef(false);
  const unresolved = useRef<Hash | true | undefined>(undefined);
  const mounted = useRef(true);
  const lastWallet = useRef<{account?: string; chainId?: number}>({});
  const fail = useCallback((cause: unknown, read = false, action?: ReviewerAction) => {
    setError(read ? 'Chưa đọc được chain; thử Đọc lại từ chain.' : reviewerError(cause, action));
    // Viem shortMessage hides the RPC request, endpoint and underlying details.
    setDiagnostic(read && cause instanceof Error ? cause.message : readableError(cause));
  }, []);
  const refresh = useCallback((clearError = true): Promise<void> => {
    if (!gateway || !selected.current) return Promise.resolve();
    const version = generation.current;
    if (inFlight.current?.generation === version) return inFlight.current.promise;
    const provider = selected.current;
    setLoading(true); if (clearError) setError(''); setStale(true);
    const promise = (async () => {
      let timer: ReturnType<typeof setTimeout> | undefined;
      let watchdogFired = false;
      try {
        const result = await Promise.race([(async () => {
          const diagnostic = await inspectProvider(provider, gateway.config.chainId);
          if (generation.current !== version) return;
          const before = lastWallet.current, account = diagnostic.account?.toLowerCase();
          if (before.account && account && before.account !== account) setNotice(walletSwitched(diagnostic.account!));
          else if (before.account && !account) setNotice('Ví đã ngắt kết nối, nên phần đang nhập của ví đó đã được xoá. Kết nối lại để tiếp tục.');
          else if (before.account && diagnostic.detectedChainId !== gateway.config.chainId) setNotice('Ví đang ở mạng khác, nên phần đang nhập đã được xoá. Chuyển ví về đúng mạng để tiếp tục.');
          else if (diagnostic.detectedChainId !== before.chainId) setNotice('');
          if (before.account !== account) setSnapshot(previous => previous?.account.toLowerCase() === account ? previous : undefined);
          lastWallet.current = {account: account ?? before.account, chainId: account ? diagnostic.detectedChainId : undefined};
          setWallet(diagnostic);
          if (!diagnostic.account || diagnostic.detectedChainId !== gateway.config.chainId) {
            setSnapshot(undefined);
            return;
          }
          const ownMinimum = minimumBlocks.current.get(diagnostic.account.toLowerCase()) ?? 0n;
          const chainMinimum = minimumBlocks.current.get(`chain:${gateway.config.chainId}`) ?? 0n;
          const data = await gateway.readForDisplay(diagnostic.account, ownMinimum > chainMinimum ? ownMinimum : chainMinimum);
          if (generation.current === version) {setSnapshot(data); setStale(false);}
        })(), new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            if (generation.current === version) {watchdogFired = true; ++generation.current;}
            reject(new Error('Reviewer read watchdog: 30s'));
          }, 30_000);
        })]);
        return result;
      } catch (cause) {
        if (generation.current === version || watchdogFired && generation.current === version + 1) fail(cause, true);
      } finally {
        clearTimeout(timer);
        if (inFlight.current?.generation === version) {inFlight.current = undefined; if (mounted.current) setLoading(false);}
      }
    })();
    inFlight.current = {generation: version, promise};
    return promise;
  }, [gateway, fail]);
  const invalidate = useCallback((change?: WalletProviderChange) => {
    ++generation.current;
    setStale(true);
    // Wallets repeat events for the account and chain already in use. That is only a
    // reason to read again: the re-read below still replaces the wallet if it differs.
    if (sameWalletEvent(change, lastWallet.current)) {void refresh(false); return;}
    setSnapshot(undefined); setWallet(undefined);
    // Unsigned/prepared actions are invalidated; submitted hashes retain original sender.
    setTx(previous => previous.hash || previous.phase === 'submission_unknown' || previous.phase === 'awaiting_signature' ? previous : {phase: 'idle'});
    void refresh();
  }, [refresh]);
  useEffect(() => {
    mounted.current = true;
    if (!gateway) return;
    const version = generation.current;
    void selectWalletProvider(gateway.config.chainId).then(provider => {
      if (!mounted.current || version !== generation.current) return;
      selected.current = provider;
      unwatch.current = watchProviderChanges(provider.provider, invalidate);
      return refresh();
    }).catch(() => { /* Wallet-free explanatory mode; no permission request. */ });
    return () => {mounted.current = false; ++generation.current; unwatch.current?.();};
  }, [gateway, invalidate, refresh]);
  const connect = async () => {
    if (!gateway || operation.current) return;
    setNotice('');
    authorizeOwnerWalletReads();
    operation.current = true; setBusy(true); setError('');
    try {
      const provider = await selectWalletProvider(gateway.config.chainId, selected.current);
      selected.current = provider;
      unwatch.current?.();
      unwatch.current = watchProviderChanges(provider.provider, invalidate);
      await reconnectWallet(async () => provider, gateway.config.chainId);
      await refresh();
    } catch (cause) { setError(walletConnectionMessage(cause)); setDiagnostic(readableError(cause)); }
    finally {operation.current = false; setBusy(false);}
  };
  const execute = async (action: ReviewerAction) => {
    if (!gateway || !selected.current || !wallet?.account || operation.current || unresolved.current || stale || loading) return;
    const sender = wallet.account;
    const version = generation.current;
    operation.current = true; setBusy(true); setError(''); setNotice(''); setStale(true);
    const context = {sender, action, chainId: gateway.config.chainId};
    setTx({...context, phase: 'preparing'});
    try {
      const receipt = await gateway.execute(selected.current, sender, action, update => {
        // Hash belongs to the original sender even if the wallet changes during polling.
        if (update.hash && mounted.current) setHistory(previous => previous.some(item => item.hash === update.hash) ? previous : [...previous, {hash: update.hash!, sender, action}]);
        if (mounted.current && (generation.current === version || update.hash || update.phase === 'submission_unknown' || update.phase === 'user_rejected')) setTx(previous => ({...context, ...update, hash: update.hash ?? previous.hash}));
        if (update.phase === 'submission_unknown' || update.phase === 'awaiting_signature') unresolved.current = true;
        if (update.hash && (update.phase === 'pending' || update.phase === 'confirmation_unknown')) unresolved.current = update.hash;
        if (update.phase === 'user_rejected' || update.phase === 'confirmed' || update.phase === 'reverted' || update.phase === 'not_executed') {
          unresolved.current = undefined;
          if (mounted.current) setError(update.phase === 'confirmed' ? '' : update.phase === 'user_rejected'
            ? 'Bạn đã từ chối yêu cầu trong ví' : update.phase === 'not_executed' ? NOT_EXECUTED : 'Receipt xác nhận giao dịch đã bị hoàn tác.');
        }
        if (update.receiptBlockNumber !== undefined) {
          minimumBlocks.current.set(sender.toLowerCase(), update.receiptBlockNumber);
          const key = `chain:${gateway.config.chainId}`;
          const prior = minimumBlocks.current.get(key) ?? 0n;
          if (update.receiptBlockNumber > prior) minimumBlocks.current.set(key, update.receiptBlockNumber);
          ++generation.current;
          if (mounted.current) {setStale(true); void refresh(false);}
        }
      }, () => mounted.current && generation.current === version);
      minimumBlocks.current.set(sender.toLowerCase(), receipt.blockNumber);
      const chainKey = `chain:${gateway.config.chainId}`;
      const previousMinimum = minimumBlocks.current.get(chainKey) ?? 0n;
      minimumBlocks.current.set(chainKey, receipt.blockNumber > previousMinimum ? receipt.blockNumber : previousMinimum);
      // Any in-flight account read started before this receipt is now too old.
      ++generation.current;
    } catch (cause) {
      if (mounted.current) {
        fail(cause, false, action);
        setTx(previous => generation.current !== version && !previous.hash && !unresolved.current ? {phase: 'idle'} : {...previous, phase: cause instanceof TransactionFlowError ? cause.phase : cause instanceof WrongNetworkError ? 'wrong_network' : 'preparation_failed'});
      }
    } finally {
      operation.current = false;
      if (mounted.current) {setBusy(false); await refresh(false);}
    }
  };
  const recheck = async () => {
    const {hash, sender, action} = tx;
    if (!gateway || !hash || !sender || !action || operation.current) return;
    operation.current = true; setBusy(true);
    const settle = async (phase: 'confirmed' | 'reverted' | 'not_executed', blockNumber: bigint, message: string) => {
      setTx(previous => ({...previous, phase}));
      unresolved.current = undefined;
      minimumBlocks.current.set(sender.toLowerCase(), blockNumber);
      const chainKey = `chain:${gateway.config.chainId}`;
      const previousMinimum = minimumBlocks.current.get(chainKey) ?? 0n;
      minimumBlocks.current.set(chainKey, blockNumber > previousMinimum ? blockNumber : previousMinimum);
      ++generation.current;
      setError(message);
      await refresh(false);
    };
    try {
      const receipt = await gateway.recheck(hash, sender, action);
      await (receipt.status === 'success' ? settle('confirmed', receipt.blockNumber, '')
        : settle('reverted', receipt.blockNumber, 'Giao dịch đã bị hoàn tác.'));
    } catch (cause) {
      // The receipt is final and the contract recorded nothing: the wallet carried the call without executing it.
      if (cause instanceof TransactionFlowError && cause.phase === 'not_executed' && cause.blockNumber !== undefined) await settle('not_executed', cause.blockNumber, NOT_EXECUTED);
      else fail(cause);
    }
    finally {operation.current = false; setBusy(false);}
  };
  const settling = isOwnerReview() || busy || tx.phase === 'confirmation_unknown' || tx.phase === 'submission_unknown' || tx.phase === 'pending' || tx.phase === 'awaiting_signature';
  // `blocked` keeps the send-to-wallet buttons waiting. `updating` is the harmless part of it:
  // a background read is running, so fields, ticks and dialogs stay usable.
  return {wallet, snapshot, loading, stale, busy, error, diagnostic, notice, tx, refresh, connect, execute, recheck,
    history, updating: !settling && loading, blocked: settling || loading || stale};
}
const walletSwitched = (account: string) => `Ví đã đổi sang ${account.slice(0, 6)}…${account.slice(-4)}, nên phần đang nhập của ví trước đã được xoá.`;
/** True only when the event proves that nothing changed; anything unclear is treated as a change. */
function sameWalletEvent(change: WalletProviderChange | undefined, current: {account?: string; chainId?: number}) {
  if (!current.account) return false;
  if (change?.kind === 'accountsChanged') return Array.isArray(change.value) && typeof change.value[0] === 'string' && change.value[0].toLowerCase() === current.account;
  return change?.kind === 'chainChanged' && typeof change.value === 'string' && Number.parseInt(change.value, 16) === current.chainId;
}
