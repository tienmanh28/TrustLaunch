import {createWalletClient, parseAbi} from 'viem';
import {sepolia} from 'viem/chains';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {sessionWalletTransport, inspectSelectedWallet, selectWalletProvider, switchSelectedProviderToAnvil, switchSelectedProviderToSepolia, walletRequestWithTimeout, watchProviderChanges} from './walletProvider';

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

describe('escrow wallet account synchronization', () => {
  it('bounds a silent eth_accounts request so recovery is not stuck loading forever', async () => {
    vi.useFakeTimers();
    try {
      const request = walletRequestWithTimeout(new Promise<never>(() => {}), 'eth_accounts', 20);
      const assertion = expect(request).rejects.toThrow(/Ví không phản hồi eth_accounts/);
      await vi.advanceTimersByTimeAsync(21);
      await assertion;
    } finally { vi.useRealTimers(); }
  });
  it('retains the displayed provider when another MetaMask instance becomes first in discovery order', async () => {
    const first = provider('0xaa36a7', creator, true);
    const reviewer = provider('0xaa36a7', '0x70997970C51812dc3A010C7d01b50e0d17dc79C8', true);
    let order = [first, reviewer];
    const browser = new EventTarget();
    browser.addEventListener('eip6963:requestProvider', () => {
      order.forEach((injected, i) => browser.dispatchEvent(Object.assign(new Event('eip6963:announceProvider'), {
        detail: {info: {rdns: 'io.metamask', name: 'MetaMask', uuid: String(i)}, provider: injected},
      })));
    });
    vi.stubGlobal('window', browser);
    const displayed = await selectWalletProvider(11155111);
    expect(displayed.provider).toBe(first);
    order = [reviewer, first];
    expect((await selectWalletProvider(11155111, displayed)).provider).toBe(first);
  });

  it('observes accountsChanged on the selected EIP-1193 provider and removes listeners', () => {
    const events = new EventTarget();
    const selected = {
      on: (name: string, listener: EventListener) => events.addEventListener(name, listener),
      removeListener: (name: string, listener: EventListener) => events.removeEventListener(name, listener),
    };
    const refresh = vi.fn();
    const stop = watchProviderChanges(selected as never, refresh);
    events.dispatchEvent(new Event('accountsChanged'));
    events.dispatchEvent(new Event('chainChanged'));
    events.dispatchEvent(new Event('disconnect'));
    expect(refresh).toHaveBeenCalledTimes(3);
    stop();
    events.dispatchEvent(new Event('accountsChanged'));
    expect(refresh).toHaveBeenCalledTimes(3);
  });
});

describe('MetaMask chain context on the selected provider', () => {
  it('keeps MetaMask selected when another wallet already reports expected chain', async () => {
    const metamask = provider('0xaa36a7', creator, true);
    const other = provider('0x7a69');
    const browser = Object.assign(new EventTarget(), {ethereum: Object.assign(other, {providers: [other, metamask]})});
    vi.stubGlobal('window', browser);
    const selected = await selectWalletProvider(31337);
    expect(selected.provider).toBe(metamask);
    expect((await inspectSelectedWallet(31337)).diagnostic).toMatchObject({account: creator, detectedChainId: 11155111});
  });

  it('switches the same MetaMask provider with the correct account but wrong chain', async () => {
    let chain = '0xaa36a7';
    const methods: string[] = [];
    const injected = {isMetaMask: true, request: vi.fn(async ({method}: {method: string}) => {
      methods.push(method);
      if (method === 'eth_chainId') return chain;
      if (method === 'eth_accounts') return [creator];
      if (method === 'wallet_switchEthereumChain') { chain = '0x7a69'; return null; }
      throw new Error(`Unexpected ${method}`);
    })};
    vi.stubGlobal('window', Object.assign(new EventTarget(), {ethereum: injected}));
    const {selected, diagnostic: before} = await inspectSelectedWallet(31337);
    expect(before).toMatchObject({account: creator, detectedChainId: 11155111});
    const after = await switchSelectedProviderToAnvil(selected, 31337, 'http://127.0.0.1:18545', async () => 31337);
    expect(after).toMatchObject({account: creator, detectedChainId: 31337});
    expect(methods).toContain('wallet_switchEthereumChain');
    expect(methods).not.toContain('eth_sendTransaction');
  });

  it('adds only a verified local Anvil chain when MetaMask returns 4902', async () => {
    let chain = '0xaa36a7';
    let added = false;
    const methods: string[] = [];
    const injected = {isMetaMask: true, request: vi.fn(async ({method, params}: {method: string; params?: any[]}) => {
      methods.push(method);
      if (method === 'eth_chainId') return chain;
      if (method === 'eth_accounts') return [creator];
      if (method === 'wallet_switchEthereumChain') {
        if (!added) throw {code: 4902};
        chain = '0x7a69'; return null;
      }
      if (method === 'wallet_addEthereumChain') {
        expect(params?.[0]).toMatchObject({chainId: '0x7a69', rpcUrls: ['http://127.0.0.1:18545']});
        added = true; return null;
      }
      throw new Error(`Unexpected ${method}`);
    })};
    vi.stubGlobal('window', Object.assign(new EventTarget(), {ethereum: injected}));
    const selected = await selectWalletProvider(31337);
    await expect(switchSelectedProviderToAnvil(selected, 31337, 'http://127.0.0.1:18545', async () => 31337))
      .resolves.toMatchObject({detectedChainId: 31337});
    expect(methods.filter(method => method === 'wallet_switchEthereumChain')).toHaveLength(2);
  });

  it('does not ask the wallet to switch when local RPC is wrong', async () => {
    const injected = provider('0xaa36a7', creator, true);
    vi.stubGlobal('window', Object.assign(new EventTarget(), {ethereum: injected}));
    const selected = await selectWalletProvider(31337);
    await expect(switchSelectedProviderToAnvil(selected, 31337, 'http://127.0.0.1:18545', async () => 11155111))
      .rejects.toThrow(/RPC returned chain 11155111/);
    expect(injected.request.mock.calls.map(([request]) => request.method)).not.toContain('wallet_switchEthereumChain');
  });
});

describe('duplicate MetaMask announcements and stale chain', () => {
  it('chooses the current-chain MetaMask instance among duplicate EIP-6963 announcements', async () => {
    const stale = provider('0xaa36a7', creator, true);
    const current = provider('0x7a69', creator, true);
    const browser = Object.assign(new EventTarget(), {ethereum: stale});
    browser.addEventListener('eip6963:requestProvider', () => {
      for (const [uuid, injected] of [['old', stale], ['current', current]] as const) {
        browser.dispatchEvent(Object.assign(new Event('eip6963:announceProvider'), {
          detail: {info: {rdns: 'io.metamask', name: 'MetaMask', uuid}, provider: injected},
        }));
      }
    });
    vi.stubGlobal('window', browser);
    const selected = await selectWalletProvider(31337);
    expect(selected.provider).toBe(current);
    expect(selected.uuid).toBe('current');
    expect(selected.candidateCount).toBe(2);
  });

  it('keeps the flow blocked if the selected provider still reports Sepolia after switch', async () => {
    const methods: string[] = [];
    const injected = {isMetaMask: true, request: vi.fn(async ({method}: {method: string}) => {
      methods.push(method);
      if (method === 'eth_chainId') return '0xaa36a7';
      if (method === 'eth_accounts') return [creator];
      if (method === 'wallet_switchEthereumChain') return null;
      throw new Error(`Unexpected ${method}`);
    })};
    vi.stubGlobal('window', Object.assign(new EventTarget(), {ethereum: injected}));
    const selected = await selectWalletProvider(31337);
    await expect(switchSelectedProviderToAnvil(selected, 31337, 'http://127.0.0.1:18545', async () => 31337))
      .rejects.toThrow(/ví vẫn ở mạng khác \(chain ID 11155111\); cần chain ID 31337\. Chưa có giao dịch/);
    expect(methods).not.toContain('eth_sendTransaction');
  });
});

describe('Sepolia switch on the selected transaction provider', () => {
  it('switches the same EIP-6963 MetaMask instance from Anvil and verifies chain and creator', async () => {
    let chain = '0x7a69';
    const methods: string[] = [];
    const metamask = {isMetaMask: true, isConnected: () => false, request: vi.fn(async ({method, params}: {method: string; params?: any[]}) => {
      methods.push(method);
      if (method === 'eth_chainId') return chain;
      if (method === 'eth_accounts') return [creator];
      if (method === 'wallet_switchEthereumChain') {
        expect(params?.[0]).toEqual({chainId: '0xaa36a7'});
        chain = '0xaa36a7'; return null;
      }
      throw new Error(`Unexpected ${method}`);
    })};
    const browser = Object.assign(new EventTarget(), {ethereum: metamask});
    browser.addEventListener('eip6963:requestProvider', () => {
      browser.dispatchEvent(Object.assign(new Event('eip6963:announceProvider'), {
        detail: {info: {rdns: 'io.metamask', name: 'MetaMask', uuid: 'one'}, provider: metamask},
      }));
    });
    vi.stubGlobal('window', browser);
    const {selected, diagnostic: before} = await inspectSelectedWallet(11155111);
    expect(before).toMatchObject({detectedChainId: 31337, account: creator, connected: false});
    const after = await switchSelectedProviderToSepolia(selected, before.account);
    expect(after).toMatchObject({detectedChainId: 11155111, account: creator, providerUuid: 'one'});
    expect(methods).not.toContain('eth_sendTransaction');
    expect(methods).not.toContain('wallet_addEthereumChain');
  });

  it('fails closed if MetaMask accepts switch but the selected provider remains on Anvil', async () => {
    const metamask = {isMetaMask: true, request: vi.fn(async ({method}: {method: string}) => {
      if (method === 'eth_chainId') return '0x7a69';
      if (method === 'eth_accounts') return [creator];
      if (method === 'wallet_switchEthereumChain') return null;
      throw new Error(`Unexpected ${method}`);
    })};
    vi.stubGlobal('window', Object.assign(new EventTarget(), {ethereum: metamask}));
    const {selected} = await inspectSelectedWallet(11155111);
    await expect(switchSelectedProviderToSepolia(selected, creator)).rejects.toThrow(/ví vẫn ở mạng khác \(chain ID 31337\); cần Sepolia \(chain ID 11155111\)\. Chưa có giao dịch/);
    expect(metamask.request.mock.calls.map(([request]) => request.method)).not.toContain('eth_sendTransaction');
  });

  it('fails closed if the account changes during the Sepolia switch', async () => {
    let chain = '0x7a69';
    let account = creator;
    const metamask = {isMetaMask: true, request: vi.fn(async ({method}: {method: string}) => {
      if (method === 'eth_chainId') return chain;
      if (method === 'eth_accounts') return [account];
      if (method === 'wallet_switchEthereumChain') { chain = '0xaa36a7'; account = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8'; return null; }
      throw new Error(`Unexpected ${method}`);
    })};
    vi.stubGlobal('window', Object.assign(new EventTarget(), {ethereum: metamask}));
    const {selected} = await inspectSelectedWallet(11155111);
    await expect(switchSelectedProviderToSepolia(selected, creator)).rejects.toThrow(/đã đổi sang tài khoản khác/);
    expect(metamask.request.mock.calls.map(([request]) => request.method)).not.toContain('eth_sendTransaction');
  });
});

it('session signing transport never retries an ambiguous dispatched request', async () => {
  const request = vi.fn(async () => {throw Object.assign(Error('Rate limited after dispatch'), {code: -32005});});
  const transport = sessionWalletTransport({request} as never, () => true)({retryCount: 3});
  await expect(transport.request({method: 'eth_sendTransaction', params: [{}]} as never)).rejects.toThrow();
  expect(request).toHaveBeenCalledTimes(1);
});

it('blocks viem wallet_sendTransaction fallback after ambiguous eth_sendTransaction -32000',async()=>{
  const request=vi.fn(async({method}:{method:string})=>{
    if(method==='eth_chainId')return '0xaa36a7';
    if(method==='eth_accounts')return [creator];
    if(method==='eth_sendTransaction')throw {code:-32000,message:'submission result unknown'};
    if(method==='wallet_sendTransaction')throw Error('Must never dispatch namespace fallback');
    throw Error('Unexpected '+method);
  });
  const wallet=createWalletClient({chain:sepolia,transport:sessionWalletTransport({request} as never,()=>true)});
  await expect(wallet.writeContract({account:creator,address:creator,abi:parseAbi(['function stake(uint256 amount)']),functionName:'stake',args:[1n]})).rejects.toThrow();
  expect(request.mock.calls.filter(([q])=>q.method==='eth_sendTransaction')).toHaveLength(1);
  expect(request.mock.calls.filter(([q])=>q.method==='wallet_sendTransaction')).toHaveLength(0);
});
