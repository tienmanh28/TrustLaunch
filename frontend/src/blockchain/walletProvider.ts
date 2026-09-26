import {createWalletClient, custom, type Address, type EIP1193Provider} from 'viem';
import {chainForId} from './config';

type Injected = EIP1193Provider & {isMetaMask?: boolean; providers?: Injected[]; isConnected?: () => boolean};
type Announcement = {info?: {rdns?: string; name?: string}; provider?: EIP1193Provider};
export type SelectedWalletProvider = {provider: EIP1193Provider; label: string; source: 'eip6963' | 'legacy' | 'window.ethereum'};
export type WalletDiagnostic = {expectedChainId: number; detectedChainId?: number; account?: Address; connected?: boolean; providerLabel: string; providerSource: string};

export async function selectWalletProvider(): Promise<SelectedWalletProvider> {
  const announced: Announcement[] = [];
  const receive = (event: Event) => {
    const detail = (event as CustomEvent<Announcement>).detail;
    if (detail?.provider) announced.push(detail);
  };
  window.addEventListener('eip6963:announceProvider', receive);
  try {
    window.dispatchEvent(new Event('eip6963:requestProvider'));
    await new Promise(resolve => setTimeout(resolve, 80));
  } finally {
    window.removeEventListener('eip6963:announceProvider', receive);
  }
  const metamask = announced.find(item => item.info?.rdns === 'io.metamask');
  if (metamask?.provider) return {provider: metamask.provider, label: metamask.info?.name || 'MetaMask', source: 'eip6963'};
  const injected = window.ethereum as Injected | undefined;
  const legacyMetaMask = injected?.providers?.find(provider => provider.isMetaMask) || (injected?.isMetaMask ? injected : undefined);
  if (legacyMetaMask) return {provider: legacyMetaMask, label: 'MetaMask', source: 'legacy'};
  if (announced.length === 1 && announced[0].provider) {
    return {provider: announced[0].provider, label: announced[0].info?.name || 'Ví EIP-6963', source: 'eip6963'};
  }
  if (injected) return {provider: injected, label: 'window.ethereum (chưa xác định ví)', source: 'window.ethereum'};
  throw new Error('Tab không có ví EIP-1193. Hãy mở bằng browser có MetaMask.');
}

export async function inspectSelectedWallet(expectedChainId: number): Promise<{selected: SelectedWalletProvider; diagnostic: WalletDiagnostic}> {
  const selected = await selectWalletProvider();
  const wallet = createWalletClient({chain: chainForId(expectedChainId), transport: custom(selected.provider)});
  const detectedChainId = await wallet.getChainId();
  const accounts = await wallet.getAddresses().catch(() => [] as Address[]);
  const injected = selected.provider as Injected;
  return {selected, diagnostic: {
    expectedChainId, detectedChainId, account: accounts[0],
    connected: typeof injected.isConnected === 'function' ? injected.isConnected() : undefined,
    providerLabel: selected.label, providerSource: selected.source,
  }};
}
