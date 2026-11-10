import {useCallback, useEffect, useRef, useState} from 'react';
import type {Address} from 'viem';
import {inspectProvider, selectWalletProvider, watchProviderChanges, type SelectedWalletProvider, type WalletDiagnostic} from '../../blockchain/walletProvider';
import {reconnectWallet} from '../../blockchain/walletReconnect';
import {TransactionFlowError} from '../../blockchain/transactions';
import type {TransactionUpdate} from '../../blockchain/types';
import {loadClaimJournal, saveClaimJournal, type ClaimJournal} from './journal';
import {vestingError, type VestingSnapshot} from './model';
import type {PreparedClaim, VestingGateway} from './gateway';

export function useVesting(gateway: VestingGateway) {
  const [snapshot, setSnapshot] = useState<VestingSnapshot>();
  const [wallet, setWallet] = useState<WalletDiagnostic>();
  const [preview, setPreview] = useState<PreparedClaim>();
  const [tx, setTx] = useState<TransactionUpdate>({phase: 'idle'});
  const [txSender, setTxSender] = useState<Address>();
  const [journal, setJournal] = useState(() => loadClaimJournal(gateway.config));
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const selected = useRef<SelectedWalletProvider | undefined>(undefined);
  const watcher = useRef<(() => void) | undefined>(undefined);
  const walletEpoch = useRef(0), readEpoch = useRef(0), mounted = useRef(true), operation = useRef(false), minimum = useRef(0n);
  const pending = useRef(journal);
  const persist = useCallback((value?: ClaimJournal, required = false) => {
    if (required) saveClaimJournal(gateway.config, value); // Before dispatch: unavailable storage must fail closed.
    pending.current = value;
    if (mounted.current) setJournal(value);
    if (!required) try {saveClaimJournal(gateway.config, value);} catch {
      if (mounted.current) setError('Không lưu được ngữ cảnh giao dịch. Giữ trang và sao chép hash trước khi rời đi.');
    }
  }, [gateway]);
  const refresh = useCallback(async () => {
    const version = ++readEpoch.current;
    if (mounted.current) {setLoading(true); setPreview(undefined);}
    try {
      const data = await gateway.read(minimum.current);
      if (mounted.current && readEpoch.current === version) {setSnapshot(data); setError('');}
    } catch {
      if (mounted.current && readEpoch.current === version) {setSnapshot(undefined); setError('RPC/state chưa xác minh được. Claim bị chặn; thử Đọc lại từ chain.');}
    } finally {if (mounted.current && readEpoch.current === version) setLoading(false);}
  }, [gateway]);
  const inspect = useCallback(async () => {
    const version = walletEpoch.current;
    if (!selected.current) return;
    try {
      const info = await inspectProvider(selected.current, 31337);
      if (mounted.current && version === walletEpoch.current) setWallet(info);
    } catch {if (mounted.current && version === walletEpoch.current) setWallet(undefined);}
  }, []);
  const bind = useCallback((provider: SelectedWalletProvider) => {
    selected.current = provider;
    watcher.current?.();
    watcher.current = watchProviderChanges(provider.provider, () => {
      ++walletEpoch.current;
      setWallet(undefined); setPreview(undefined);
      void inspect(); void refresh();
    });
  }, [inspect, refresh]);
  useEffect(() => {
    mounted.current = true;
    void refresh();
    void selectWalletProvider(31337).then(provider => {
      if (!mounted.current) return;
      bind(provider);
      return inspect();
    }).catch(() => { /* No wallet permission request on mount. */ });
    return () => {mounted.current = false; ++walletEpoch.current; ++readEpoch.current; watcher.current?.();};
  }, [gateway, inspect, refresh, bind]);
  const connect = async () => {
    if (operation.current) return;
    operation.current = true; setBusy(true); setError('');
    try {
      const provider = await selectWalletProvider(31337, selected.current);
      bind(provider);
      await reconnectWallet(async () => provider, 31337);
      await inspect();
    } catch (cause) {setError(vestingError(cause));}
    finally {operation.current = false; if (mounted.current) setBusy(false);}
  };
  const prepare = async () => {
    if (!selected.current || !wallet?.account || operation.current || pending.current || loading) return;
    operation.current = true; setBusy(true); setError(''); setPreview(undefined);
    const version = walletEpoch.current;
    try {
      const result = await gateway.prepare(selected.current, wallet.account, () => mounted.current && walletEpoch.current === version);
      if (mounted.current && walletEpoch.current === version) {setPreview(result); setSnapshot(result.snapshot);}
    } catch (cause) {if (mounted.current) setError(vestingError(cause));}
    finally {operation.current = false; if (mounted.current) setBusy(false);}
  };
  const confirm = async () => {
    if (!preview || !selected.current || operation.current || pending.current) return;
    const prepared = preview, version = walletEpoch.current;
    operation.current = true; setBusy(true); setError(''); setPreview(undefined);
    setTx({phase: 'idle'});
    setTxSender(prepared.sender);
    const update = (u: TransactionUpdate) => {
      if (mounted.current) setTx(previous => ({...u, hash: u.hash ?? previous.hash}));
      if (['awaiting_signature', 'pending', 'submission_unknown', 'confirmation_unknown'].includes(u.phase)) {
        persist({sender: prepared.sender, hash: u.hash ?? pending.current?.hash,
          phase: u.phase as ClaimJournal['phase']}, u.phase === 'awaiting_signature');
      }
      if (['confirmed', 'reverted', 'user_rejected'].includes(u.phase)) persist(undefined);
      if (u.receiptBlockNumber !== undefined && u.receiptBlockNumber > minimum.current) minimum.current = u.receiptBlockNumber;
      if ((u.phase === 'confirmed' || u.phase === 'reverted') && mounted.current) void refresh(); // Also observe late hashes after a wallet timeout.
    };
    try {
      const result = await gateway.send(prepared, selected.current, update, () => mounted.current && walletEpoch.current === version);
      ++readEpoch.current;
      minimum.current = result.receipt.blockNumber;
      if (mounted.current) {setSnapshot(result.snapshot); setLoading(false);}
    } catch (cause) {
      if (mounted.current) {
        setError(vestingError(cause));
        if (!(cause instanceof TransactionFlowError)) setTx(previous => ({...previous, phase: 'preparation_failed'}));
      }
    } finally {operation.current = false; if (mounted.current) setBusy(false);}
  };
  const recheck = async () => {
    const record = pending.current;
    if (!record?.hash || operation.current) return;
    operation.current = true; setBusy(true); setError('');
    try {
      const result = await gateway.recheck(record.hash, record.sender);
      setTxSender(record.sender);
      minimum.current = result.receipt.blockNumber;
      ++readEpoch.current;
      setSnapshot(result.snapshot); setTx({phase: result.receipt.status === 'success' ? 'confirmed' : 'reverted', hash: record.hash});
      persist(undefined);
    } catch {setError('Chưa đối chiếu được receipt/event/state. Giữ hash và không gửi claim mới.');}
    finally {operation.current = false; if (mounted.current) setBusy(false);}
  };
  const reason = journal ? 'Claim trước chưa đối chiếu; không gửi lại.' : loading ? 'Đang đọc state từ chain.' : !snapshot ? 'Chưa có snapshot xác minh.'
    : !wallet?.account ? 'Kết nối ví để gửi claim.' : wallet.detectedChainId !== 31337 ? 'Ví đang sai mạng; chuyển sang Anvil local (31337).'
    : !snapshot.funded ? 'Vault chưa fund.' : snapshot.releasable === 0n ? 'Chưa có token có thể claim.' : '';
  return {snapshot, wallet, preview, tx, txSender, journal, error, loading, busy, reason, connect, prepare, confirm, refresh, recheck};
}
