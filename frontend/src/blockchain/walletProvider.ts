import {locallyDisconnected, WALLET_SESSION_EVENT} from './walletConnectionState';
import {createPublicClient, createWalletClient, custom, http, type Address, type EIP1193Provider} from 'viem';
import {chainForId, SEPOLIA_CHAIN_ID} from './config';

type Injected = EIP1193Provider & {isMetaMask?: boolean; providers?: Injected[]; isConnected?: () => boolean};
type Announcement = {info?: {rdns?: string; name?: string; uuid?: string}; provider?: EIP1193Provider};
const disconnectedProviders = new WeakSet<object>();
const WALLET_READ_TIMEOUT_MS = 8_000;

export class WalletRequestTimeoutError extends Error {
  constructor(readonly method: string, readonly timeoutMs: number) {
    super(`Ví không phản hồi ${method} sau ${timeoutMs / 1000} giây. Request có thể vẫn đang chờ trong MetaMask; hãy kiểm tra ví trước khi thử lại.`);
  }
}

export async function walletRequestWithTimeout<T>(request: Promise<T>, label: string, timeoutMs = WALLET_READ_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([request, new Promise<T>((_, reject) => {
      timer = setTimeout(() => reject(new WalletRequestTimeoutError(label, timeoutMs)), timeoutMs);
    })]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
export type SelectedWalletProvider = {
  provider: EIP1193Provider;
  label: string;
  source: 'eip6963' | 'legacy' | 'window.ethereum';
  uuid?: string;
  candidateCount: number;
  isMetaMask: boolean;
};
export type WalletDiagnostic = {
  expectedChainId: number;
  detectedChainId?: number;
  account?: Address;
  accounts?: readonly Address[];
  connected?: boolean;
  providerLabel: string;
  providerSource: string;
  providerUuid?: string;
  candidateCount: number;
};

async function candidates(): Promise<SelectedWalletProvider[]> {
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
  const result: SelectedWalletProvider[] = [];
  const add = (provider: EIP1193Provider | undefined, label: string, source: SelectedWalletProvider['source'], uuid?: string, isMetaMask = false) => {
    if (!provider || result.some(item => item.provider === provider)) return;
    result.push({provider, label, source, uuid, candidateCount: 0, isMetaMask});
  };
  for (const item of announced.filter(item => item.info?.rdns === 'io.metamask')) {
    add(item.provider, item.info?.name || 'MetaMask', 'eip6963', item.info?.uuid, true);
  }
  const injected = window.ethereum as Injected | undefined;
  for (const provider of injected?.providers?.filter(provider => provider.isMetaMask) ?? []) add(provider, 'MetaMask', 'legacy', undefined, true);
  if (injected?.isMetaMask) add(injected, 'MetaMask', 'legacy', undefined, true);
  for (const item of announced) add(item.provider, item.info?.name || 'Ví EIP-6963', 'eip6963', item.info?.uuid);
  for (const provider of injected?.providers ?? []) add(provider, 'Ví injected', 'legacy');
  add(injected, 'window.ethereum (chưa xác định ví)', 'window.ethereum');
  return result.map(item => ({...item, candidateCount: result.length}));
}

// Discover anew on every check. EIP-6963 announcements and legacy injected objects may change after HMR/network switches.
export async function selectWalletProvider(expectedChainId?: number, previous?: SelectedWalletProvider): Promise<SelectedWalletProvider> {
  const found = await candidates();
  if (!found.length) throw new Error('Tab không có ví EIP-1193. Hãy mở bằng browser có MetaMask.');
  // Keep the provider whose account was displayed, when it is still announced.
  // A new first-in-list MetaMask instance may report the same chain but a different account.
  const retained = previous && found.find(item => item.provider === previous.provider);
  if (retained) return retained;
  const metamask = found.filter(item => item.isMetaMask);
  const preferred = metamask.length ? metamask : found;
  if (expectedChainId !== undefined) {
    for (const item of preferred) {
      try {
        const chainId: number = await walletRequestWithTimeout<number>(
          createWalletClient({chain: chainForId(expectedChainId), transport: custom(item.provider)}).getChainId(), 'eth_chainId',
        );
        if (chainId === expectedChainId) return item;
      } catch { /* Another injected provider may not answer; try the next candidate. */ }
    }
  }
  return preferred[0];
}

export async function inspectSelectedWallet(expectedChainId: number): Promise<{selected: SelectedWalletProvider; diagnostic: WalletDiagnostic}> {
  const selected = await selectWalletProvider(expectedChainId);
  return {selected, diagnostic: await inspectProvider(selected, expectedChainId)};
}

export async function inspectProvider(selected: SelectedWalletProvider, expectedChainId: number): Promise<WalletDiagnostic> {
  const wallet = createWalletClient({chain: chainForId(expectedChainId), transport: custom(selected.provider)});
  const [detectedChainId, accounts] = await Promise.all([
    walletRequestWithTimeout(wallet.getChainId(), 'eth_chainId'),
    walletRequestWithTimeout(wallet.getAddresses(), 'eth_accounts'),
  ]);
  const injected = selected.provider as Injected;
  const unauthorized = locallyDisconnected || disconnectedProviders.has(selected.provider);
  return {
    expectedChainId, detectedChainId, account: unauthorized ? undefined : accounts[0], accounts: unauthorized ? [] : accounts,
    connected: typeof injected.isConnected === 'function' ? injected.isConnected() : undefined,
    providerLabel: selected.label, providerSource: selected.source,
    providerUuid: selected.uuid, candidateCount: selected.candidateCount,
  };
}

// Viem may await additional wallet reads after preflight. Check the session
// again at the exact dispatch boundary, before handing a signing call to the wallet.
export function sessionWalletTransport(provider: EIP1193Provider, sessionValid: () => boolean) {
  const signing = new Set(['eth_sendTransaction', 'eth_sendRawTransaction', 'eth_signTransaction',
    'wallet_sendCalls', 'wallet_sendTransaction', 'eth_sign', 'personal_sign',
    'eth_signTypedData', 'eth_signTypedData_v3', 'eth_signTypedData_v4']);
  return custom({request: async args => {
    if (signing.has(args.method) && !sessionValid()) throw new Error('Ví đã đổi phiên; chuẩn bị lại thao tác trước khi ký.');
    return await provider.request(args) as never;
  }});
}

export type WalletProviderChange = {kind: 'accountsChanged' | 'chainChanged' | 'disconnect'; value?: unknown};

export function watchProviderChanges(provider: EIP1193Provider, refresh: (change: WalletProviderChange) => void): () => void {
  const accountsChanged = (value: unknown) => {disconnectedProviders.delete(provider); refresh({kind: 'accountsChanged', value});};
  const chainChanged = (value: unknown) => refresh({kind: 'chainChanged', value});
  const disconnect = (value: unknown) => {disconnectedProviders.add(provider); refresh({kind: 'disconnect', value});};
  const connected = () => {disconnectedProviders.delete(provider); refresh({kind: 'chainChanged'});};
  const sessionChanged = () => refresh({kind: 'accountsChanged'});
  if (typeof window !== 'undefined') window.addEventListener?.(WALLET_SESSION_EVENT, sessionChanged);
  provider.on?.('accountsChanged', accountsChanged);
  provider.on?.('chainChanged', chainChanged);
  provider.on?.('disconnect', disconnect);
  provider.on?.('connect', connected);
  return () => {
    if (typeof window !== 'undefined') window.removeEventListener?.(WALLET_SESSION_EVENT, sessionChanged);
    provider.removeListener?.('accountsChanged', accountsChanged);
    provider.removeListener?.('chainChanged', chainChanged);
    provider.removeListener?.('disconnect', disconnect);
    provider.removeListener?.('connect', connected);
  };
}

function errorCode(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  const value = error as {code?: unknown; cause?: unknown};
  return typeof value.code === 'number' ? value.code : errorCode(value.cause);
}

// This only changes the wallet's chain context. It never sends a contract transaction.
export async function switchSelectedProviderToAnvil(
  selected: SelectedWalletProvider, expectedChainId: number, rpcUrl: string,
  getRpcChainId: () => Promise<number> = () => createPublicClient({chain: chainForId(expectedChainId), transport: http(rpcUrl)}).getChainId(),
): Promise<WalletDiagnostic> {
  if (expectedChainId !== 31337) throw new Error('This local switch flow is only for Anvil chain 31337.');
  const url = new URL(rpcUrl);
  if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(url.hostname)) {
    throw new Error('Anvil RPC URL must be local loopback HTTP.');
  }
  const rpcChain = await getRpcChainId();
  if (rpcChain !== expectedChainId) throw new Error(`Configured Anvil RPC returned chain ${rpcChain}, expected ${expectedChainId}.`);
  const chainIdHex = `0x${expectedChainId.toString(16)}`;
  try {
    await selected.provider.request({method: 'wallet_switchEthereumChain', params: [{chainId: chainIdHex}]});
  } catch (error) {
    if (errorCode(error) !== 4902) throw error;
    await selected.provider.request({method: 'wallet_addEthereumChain', params: [{
      chainId: chainIdHex, chainName: 'TrustLaunch Anvil Local', rpcUrls: [rpcUrl],
      nativeCurrency: {name: 'Test Ether', symbol: 'ETH', decimals: 18},
    }]});
    await selected.provider.request({method: 'wallet_switchEthereumChain', params: [{chainId: chainIdHex}]});
  }
  // Some wallets emit chainChanged after the method resolves. Verify by polling the SAME provider instance.
  let diagnostic = await inspectProvider(selected, expectedChainId);
  for (let attempt = 0; attempt < 4 && diagnostic.detectedChainId !== expectedChainId; attempt += 1) {
    await new Promise(resolve => setTimeout(resolve, 250));
    diagnostic = await inspectProvider(selected, expectedChainId);
  }
  if (diagnostic.detectedChainId !== expectedChainId) {
    throw new Error(`MetaMask accepted the switch request, but this provider still returns chain ${diagnostic.detectedChainId}; expected ${expectedChainId}. No transaction was sent.`);
  }
  return diagnostic;
}

// Request a chain switch on the exact provider selected by the create form, then verify its answer.
// Sepolia is a standard wallet chain; an unknown-chain error must be handled in the wallet, not by adding an untrusted RPC.
export async function switchSelectedProviderToSepolia(
  selected: SelectedWalletProvider, expectedAccount?: Address,
): Promise<WalletDiagnostic> {
  await selected.provider.request({method: 'wallet_switchEthereumChain', params: [{chainId: `0x${SEPOLIA_CHAIN_ID.toString(16)}`}]});
  let diagnostic = await inspectProvider(selected, SEPOLIA_CHAIN_ID);
  for (let attempt = 0; attempt < 4 && diagnostic.detectedChainId !== SEPOLIA_CHAIN_ID; attempt += 1) {
    await new Promise(resolve => setTimeout(resolve, 250));
    diagnostic = await inspectProvider(selected, SEPOLIA_CHAIN_ID);
  }
  if (diagnostic.detectedChainId !== SEPOLIA_CHAIN_ID) {
    throw new Error(`MetaMask accepted the Sepolia switch request, but this provider still returns chain ${diagnostic.detectedChainId}; expected ${SEPOLIA_CHAIN_ID}. No transaction was sent.`);
  }
  if (expectedAccount && diagnostic.account?.toLowerCase() !== expectedAccount.toLowerCase()) {
    throw new Error(`Provider account changed after switching to Sepolia; expected ${expectedAccount}. No transaction was sent.`);
  }
  return diagnostic;
}
