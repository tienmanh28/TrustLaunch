import {ActionIcon} from '../../components/ui/ActionIcon';
import {HeaderPopover} from '../../components/layout/HeaderPopovers';
import {Info} from 'lucide-react';
import {useEffect, useRef, useState} from 'react';
import {chainLabel, configuredChainId} from '../../blockchain/config';
import {inspectProvider, selectWalletProvider, watchProviderChanges, type WalletDiagnostic, type SelectedWalletProvider} from '../../blockchain/walletProvider';
import {reconnectWallet} from '../../blockchain/walletReconnect';
import {acknowledgeExternalWalletRequest, disconnectWalletSession, walletConnectionMessage, walletRequestPending, WALLET_REQUEST_EVENT} from '../../blockchain/walletConnectionState';
import {useGuidedMode} from '../guided/GuidedMode';
import {messages} from '../../i18n';

const t = () => messages('core').onchainWalletControl;

export function OnchainWalletControl() {
  const {advanced} = useGuidedMode();
  const chain = configuredChainId() ?? 11155111;
  const walletChainLabel = (id: number) => id === 8453 ? 'Base' : id === 11155111 ? 'Sepolia' : id === 31337 ? 'Anvil local' : `Chain ${id}`;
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
  return <div className="wallet-control relative flex items-center gap-1">
    <button className="tl-action tl-action--wallet topbar-wallet min-h-11 rounded-lg border px-3 text-sm" disabled={pending} onClick={() => void connect()}>
      {pending ? <>{t().waiting}</> : wallet?.account ? <span><span className="wallet-address-start">{wallet.account.slice(0,6)}</span>…{wallet.account.slice(-4)}</span> : t().connect}
    </button>
    <HeaderPopover name="wallet-status" className="wallet-status-menu wallet-status-popover relative text-sm">
      <summary aria-label={t().status} className="tl-action tl-action--navigation wallet-status-heading"><Info size={16} aria-hidden="true" className="wallet-status-icon"/><span className="wallet-status-label">{t().status}</span></summary><div className="wallet-status-content">
      <p>{wallet ? wallet.account ? t().authorized : t().found : t().checking}</p>
      <p>{t().networks(chainLabel(chain), chain, wallet?.detectedChainId !== undefined ? `${walletChainLabel(wallet.detectedChainId)} (${wallet.detectedChainId})` : t().unverified)}</p>
      {wallet && wallet.detectedChainId !== chain && <p>{t().wrongNetwork}</p>}
      {pending && <p role="status">{t().pending}</p>}
      {error && <p role="alert">{error}</p>}
      <div className="wallet-status-actions"><button className="tl-action tl-action--utility tl-action--refresh" onClick={() => {acknowledgeExternalWalletRequest(); setError(''); setRevision(v => v + 1);}}><ActionIcon kind="refresh"/>{t().refresh}</button>
      {wallet?.account && <button className="tl-action tl-action--destructive wallet-status-disconnect" onClick={disconnectWalletSession}>{t().disconnect}</button>}</div>
      {advanced && <p>{raw}</p>}
    </div></HeaderPopover>
    {wallet?.detectedChainId !== undefined && wallet.detectedChainId !== chain && <p role="alert" className="wallet-network-warning basis-full text-xs">
      {t().switchFirst(chainLabel(chain), chain, walletChainLabel(wallet.detectedChainId), wallet.detectedChainId)}
    </p>}
  </div>;
}
