import {useEffect, useRef, useState} from 'react';
import {configuredChainId} from '../../blockchain/config';
import {inspectProvider, selectWalletProvider, watchProviderChanges, type WalletDiagnostic, type SelectedWalletProvider} from '../../blockchain/walletProvider';
import {reconnectWallet} from '../../blockchain/walletReconnect';
import {acknowledgeExternalWalletRequest, disconnectWalletSession, walletConnectionMessage, walletRequestPending, WALLET_REQUEST_EVENT} from '../../blockchain/walletConnectionState';
import {useGuidedMode} from '../guided/GuidedMode';

export function OnchainWalletControl() {
  const {advanced} = useGuidedMode();
  const chain = configuredChainId() ?? 11155111;
  const [wallet, setWallet] = useState<WalletDiagnostic>();
  const [pending, setPending] = useState(walletRequestPending);
  const [error, setError] = useState('');
  const [raw, setRaw] = useState('');
  const [revision, setRevision] = useState(0);
  const selected = useRef<SelectedWalletProvider | undefined>(undefined);
  useEffect(() => {
    const update = () => setPending(walletRequestPending);
    window.addEventListener(WALLET_REQUEST_EVENT, update);
    return () => window.removeEventListener(WALLET_REQUEST_EVENT, update);
  }, []);
  useEffect(() => {
    let cancelled = false;
    let unwatch: (() => void) | undefined;
    setWallet(undefined);
    void selectWalletProvider(chain, selected.current).then(async provider => {
      if (cancelled) return;
      selected.current = provider;
      unwatch = watchProviderChanges(provider.provider, () => {setWallet(undefined); setRevision(v => v + 1);});
      const diagnostic = await inspectProvider(provider, chain);
      if (!cancelled) setWallet(diagnostic);
    }).catch(() => {if (!cancelled) setWallet(undefined);});
    return () => {cancelled = true; unwatch?.();};
  }, [chain, revision]);
  const connect = async () => {
    setError(''); setRaw('');
    try {await reconnectWallet(() => selectWalletProvider(chain, selected.current), chain); setRevision(v => v + 1);}
    catch (cause) {setError(walletConnectionMessage(cause)); setRaw(cause instanceof Error ? cause.message : JSON.stringify(cause));}
  };
  return <div className="relative">
    <button className="topbar-wallet min-h-11 rounded-lg border px-3 text-sm" disabled={pending} onClick={() => void connect()}>
      {pending ? 'Đang chờ MetaMask…' : wallet?.account ? `${wallet.account.slice(0,6)}…${wallet.account.slice(-4)}` : 'Kết nối ví'}
    </button>
    <details className="absolute right-0 z-50 w-72 rounded-xl border bg-white p-3 text-sm">
      <summary>Trạng thái ví</summary>
      <p>{wallet ? wallet.account ? 'Đã cấp quyền tài khoản.' : 'Đã tìm thấy ví; chưa cấp quyền tài khoản.' : 'Đang kiểm tra ví trong trình duyệt.'}</p>
      {wallet && wallet.detectedChainId !== chain && <p>Ví đang ở mạng khác. Mở MetaMask và chuyển sang Sepolia rồi đọc lại ví.</p>}
      {pending && <p role="status">MetaMask đang chờ xác nhận. Mở tiện ích để chấp thuận hoặc hủy yêu cầu. Không cần bấm kết nối thêm.</p>}
      {error && <p role="alert">{error}</p>}
      <button onClick={() => {acknowledgeExternalWalletRequest(); setError(''); setRevision(v => v + 1);}}>Đọc lại ví</button>
      {wallet?.account && <button className="ml-3" onClick={disconnectWalletSession}>Ngắt kết nối ví</button>}
      {advanced && <p>{raw}</p>}
    </details>
  </div>;
}
