import {afterEach, describe, expect, it, vi} from 'vitest';
import {inspectSelectedWallet, selectWalletProvider} from './walletProvider';

const creator = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';
function provider(chain: string, account = creator, isMetaMask = false) {
  return {
    isMetaMask,
    isConnected: () => true,
    request: vi.fn(async ({method}: {method: string}) => {
      if (method === 'eth_chainId') return chain;
      if (method === 'eth_accounts') return [account];
      throw new Error(`Unexpected ${method}`);
    }),
  };
}
afterEach(() => vi.unstubAllGlobals());

describe('wallet provider used by the create form', () => {
  it('selects MetaMask from legacy providers when window.ethereum belongs to another wallet', async () => {
    const other = provider('0x1');
    const metamask = provider('0x7a69', creator, true);
    const browser = Object.assign(new EventTarget(), {ethereum: Object.assign(other, {providers: [other, metamask]})});
    vi.stubGlobal('window', browser);
    const {selected, diagnostic} = await inspectSelectedWallet(31337);
    expect(selected.provider).toBe(metamask);
    expect(diagnostic).toMatchObject({expectedChainId: 31337, detectedChainId: 31337, account: creator, providerLabel: 'MetaMask', connected: true});
    expect(other.request).not.toHaveBeenCalled();
  });

  it('prefers EIP-6963 MetaMask announcement over a different default provider', async () => {
    const other = provider('0x1');
    const metamask = provider('0x7a69', creator, true);
    const browser = Object.assign(new EventTarget(), {ethereum: other});
    browser.addEventListener('eip6963:requestProvider', () => {
      browser.dispatchEvent(Object.assign(new Event('eip6963:announceProvider'), {
        detail: {info: {rdns: 'io.metamask', name: 'MetaMask'}, provider: metamask},
      }));
    });
    vi.stubGlobal('window', browser);
    expect((await selectWalletProvider()).provider).toBe(metamask);
    expect(other.request).not.toHaveBeenCalled();
  });

  it('reads account and chain again after wallet network/account changes', async () => {
    let chain = '0x1';
    let account = creator;
    const injected = {isMetaMask: true, request: vi.fn(async ({method}: {method: string}) =>
      method === 'eth_chainId' ? chain : method === 'eth_accounts' ? [account] : null)};
    vi.stubGlobal('window', Object.assign(new EventTarget(), {ethereum: injected}));
    expect((await inspectSelectedWallet(31337)).diagnostic.detectedChainId).toBe(1);
    chain = '0x7a69';
    account = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8';
    expect((await inspectSelectedWallet(31337)).diagnostic).toMatchObject({detectedChainId: 31337, account});
  });
});
