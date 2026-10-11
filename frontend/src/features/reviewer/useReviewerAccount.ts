import {reconnectWallet} from '../../blockchain/walletReconnect';
import {walletConnectionMessage} from '../../blockchain/walletConnectionState';
import {useCallback, useEffect, useRef, useState} from 'react';
import type {Address, Hash} from 'viem';
import {ReviewerGateway} from '../../blockchain/reviewerGateway';
import {inspectProvider, selectWalletProvider, watchProviderChanges, walletRequestWithTimeout, type SelectedWalletProvider, type WalletDiagnostic} from '../../blockchain/walletProvider';
import {reviewerError, type ReviewerAction, type ReviewerSnapshot} from '../../blockchain/reviewerModel';
import {TransactionFlowError, readableError} from '../../blockchain/transactions';
import type {TransactionUpdate} from '../../blockchain/types';

export function useReviewerAccount(gateway?: ReviewerGateway) {
  const [wallet, setWallet] = useState<WalletDiagnostic>();
  const [snapshot, setSnapshot] = useState<ReviewerSnapshot>();
  const [loading, setLoading] = useState(false);
  const [stale, setStale] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [diagnostic, setDiagnostic] = useState('');
  const [tx, setTx] = useState<Omit<TransactionUpdate, 'phase'> & {phase: TransactionUpdate['phase'] | 'preparing'; sender?: Address; action?: ReviewerAction; chainId?: number}>({phase: 'idle'});
  const [history, setHistory] = useState<{hash: Hash; sender: Address; action: ReviewerAction}[]>([]);
  const selected = useRef<SelectedWalletProvider | undefined>(undefined);
  const minimumBlocks = useRef(new Map<string, bigint>());
  const generation = useRef(0);
  const inFlight = useRef<{generation: number; promise: Promise<void>} | undefined>(undefined);
  const unwatch = useRef<(() => void) | undefined>(undefined);
  const operation = useRef(false);
  const unresolved = useRef<Hash | undefined>(undefined);
  const mounted = useRef(true);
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
          setWallet(diagnostic);
          if (!diagnostic.account || diagnostic.detectedChainId !== gateway.config.chainId) {
            setSnapshot(undefined);
            return;
          }
          const ownMinimum = minimumBlocks.current.get(diagnostic.account.toLowerCase()) ?? 0n;
          const chainMinimum = minimumBlocks.current.get(`chain:${gateway.config.chainId}`) ?? 0n;
          const data = await gateway.read(diagnostic.account, ownMinimum > chainMinimum ? ownMinimum : chainMinimum);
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
  const invalidate = useCallback(() => {
    ++generation.current;
    setSnapshot(undefined); setWallet(undefined); setStale(true);
    // Unsigned/prepared actions are invalidated; submitted hashes retain original sender.
    setTx(previous => previous.hash ? previous : {phase: 'idle'});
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
    operation.current = true; setBusy(true); setError(''); setStale(true);
    const context = {sender, action, chainId: gateway.config.chainId};
    setTx({...context, phase: 'preparing'});
    try {
      const receipt = await gateway.execute(selected.current, sender, action, update => {
        // Hash belongs to the original sender even if the wallet changes during polling.
        if (update.hash && mounted.current) setHistory(previous => previous.some(item => item.hash === update.hash) ? previous : [...previous, {hash: update.hash!, sender, action}]);
        if (mounted.current && (generation.current === version || update.hash)) setTx(previous => ({...context, ...update, hash: update.hash ?? previous.hash}));
        if (update.hash && update.phase === 'confirmation_unknown') unresolved.current = update.hash;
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
        setTx(previous => generation.current !== version && !previous.hash ? {phase: 'idle'} : {...previous, phase: cause instanceof TransactionFlowError ? cause.phase : 'reverted'});
      }
    } finally {
      operation.current = false;
      if (mounted.current) {setBusy(false); await refresh(false);}
    }
  };
  const recheck = async () => {
    if (!gateway || !tx.hash || operation.current) return;
    operation.current = true; setBusy(true);
    try {
      const receipt = await gateway.recheck(tx.hash);
      setTx(previous => ({...previous, phase: receipt.status === 'success' ? 'confirmed' : 'reverted'}));
      unresolved.current = undefined;
      if (tx.sender) minimumBlocks.current.set(tx.sender.toLowerCase(), receipt.blockNumber);
      const chainKey = `chain:${gateway.config.chainId}`;
      const previousMinimum = minimumBlocks.current.get(chainKey) ?? 0n;
      minimumBlocks.current.set(chainKey, receipt.blockNumber > previousMinimum ? receipt.blockNumber : previousMinimum);
      ++generation.current;
      setError(receipt.status === 'success' ? '' : 'Giao dịch đã bị hoàn tác.');
      await refresh();
    } catch (cause) {fail(cause);}
    finally {operation.current = false; setBusy(false);}
  };
  return {wallet, snapshot, loading, stale, busy, error, diagnostic, tx, refresh, connect, execute, recheck,
    history, blocked: busy || loading || stale || tx.phase === 'confirmation_unknown'};
}
