import {acknowledgeExternalWalletRequest} from './walletConnectionState';
import {afterEach, describe, expect, it, vi} from 'vitest';
import type {EIP1193Provider} from 'viem';
import {reconnectWallet, type WalletReconnectDiagnostic} from './walletReconnect';
import type {SelectedWalletProvider} from './walletProvider';

afterEach(acknowledgeExternalWalletRequest);

const creator = `0x${'a'.repeat(40)}` as const;
const other = `0x${'b'.repeat(40)}` as const;

function setup(requestAccounts: () => unknown, readAccounts: () => unknown = () => [creator]) {
  const request = vi.fn(({method}: {method: string}) => {
    if (method === 'eth_requestAccounts') return requestAccounts();
    if (method === 'eth_accounts') return Promise.resolve(readAccounts());
    if (method === 'eth_chainId') return Promise.resolve('0xaa36a7');
    throw new Error(`Unexpected method ${method}`);
  });
  const selected: SelectedWalletProvider = {provider: {request} as unknown as EIP1193Provider,
    label: 'MetaMask', source: 'eip6963', uuid: 'real-selected-instance', candidateCount: 1, isMetaMask: true};
  const updates: WalletReconnectDiagnostic[] = [];
  const connect = () => reconnectWallet(async () => selected, 11155111, {
    previousAccount: creator, origin: 'http://127.0.0.1:3000', onDiagnostic: state => updates.push(state),
  });
  return {request, updates, connect};
}

describe('reconnect request diagnostics', () => {
  it('reports a silent already-authorized response without claiming the account changed or choosing a later account', async () => {
    const {request, updates, connect} = setup(async () => [creator, other], () => [creator, other]);
    const connected = await connect();
    expect(connected.account.toLowerCase()).toBe(creator);
    expect(updates.at(-1)).toMatchObject({stage: 'complete', requestStatus: 'resolved',
      returnedAccounts: [creator, other], accountUnchanged: true, chainId: 11155111,
      provider: {source: 'eip6963', uuid: 'real-selected-instance'}, origin: 'http://127.0.0.1:3000'});
    expect(updates.at(-1)?.readbackAccounts?.map(a => a.toLowerCase())).toEqual([creator, other]);
    expect(updates.map(s => s.requestStatus)).toContain('pending');
    expect(updates[0]).toMatchObject({stage: 'selecting_provider', requestStatus: 'not_sent'});
    expect(updates.at(-1)?.requestedAt).toBeTruthy();
    expect(updates.at(-1)?.settledAt).toBeTruthy();
    expect(request.mock.calls.filter(([p]) => p.method === 'eth_requestAccounts')).toHaveLength(1);
    expect(request.mock.calls.every(([p]) => ['eth_requestAccounts', 'eth_accounts', 'eth_chainId'].includes(p.method))).toBe(true);
  });

  it.each([4001, -32002])('preserves plain provider rejection code %s and message without a retry', async code => {
    const error = {code, message: code === 4001 ? 'User rejected account access' : 'Already processing eth_requestAccounts'};
    const {request, updates, connect} = setup(async () => { throw error; });
    await expect(connect()).rejects.toBe(error);
    expect(updates.at(-1)).toMatchObject({stage: 'failed', requestStatus: 'rejected',
      error: {code, message: error.message, stage: 'requesting_accounts', timedOut: false}});
    expect(updates.at(-1)?.settledAt).toBeTruthy();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('reports a synchronous provider throw as a rejected invocation', async () => {
    const {updates, connect} = setup(() => { throw new Error('Provider disconnected'); });
    await expect(connect()).rejects.toThrow('Provider disconnected');
    expect(updates.at(-1)).toMatchObject({requestStatus: 'rejected', error: {message: 'Provider disconnected'}});
  });

  it('times out after 120 seconds and ignores a late response without claiming the provider settled', async () => {
    vi.useFakeTimers();
    try {
      let resolve!: (accounts: readonly string[]) => void;
      const {request, updates, connect} = setup(() => new Promise(done => { resolve = done; }));
      const assertion = expect(connect()).rejects.toThrow(/eth_requestAccounts sau 120 giây/);
      await vi.advanceTimersByTimeAsync(119_999);
      expect(updates.at(-1)?.requestStatus).toBe('pending');
      await vi.advanceTimersByTimeAsync(1);
      await assertion;
      expect(updates.at(-1)).toMatchObject({stage: 'failed', requestStatus: 'timeout', error: {timedOut: true}});
      expect(updates.at(-1)?.settledAt).toBeUndefined();
      const count = updates.length;
      resolve([other]);
      await vi.advanceTimersByTimeAsync(1);
      expect(updates).toHaveLength(count);
      expect(request).toHaveBeenCalledTimes(1);
    } finally { vi.useRealTimers(); }
  });

  it('keeps the successful request result when passive readback times out', async () => {
    vi.useFakeTimers();
    try {
      const {updates, connect} = setup(async () => [creator], () => new Promise(() => {}));
      const assertion = expect(connect()).rejects.toThrow(/eth_accounts/);
      await vi.advanceTimersByTimeAsync(8_000);
      await assertion;
      expect(updates.at(-1)).toMatchObject({stage: 'failed', requestStatus: 'resolved', returnedAccounts: [creator],
        error: {stage: 'verifying_accounts', timedOut: true}});
    } finally { vi.useRealTimers(); }
  });

  it('distinguishes an empty resolved response from rejection', async () => {
    const {updates, connect} = setup(async () => []);
    await expect(connect()).rejects.toThrow(/trả \[\]/);
    expect(updates.at(-1)).toMatchObject({stage: 'failed', requestStatus: 'resolved', returnedAccounts: []});
  });

  it('fails closed on malformed returned accounts', async () => {
    const {updates, connect} = setup(async () => ['not-an-address']);
    await expect(connect()).rejects.toThrow(/không hợp lệ/);
    expect(updates.at(-1)).toMatchObject({stage: 'failed', requestStatus: 'resolved'});
  });

  it('records discovery failure as not sent', async () => {
    const updates: WalletReconnectDiagnostic[] = [];
    await expect(reconnectWallet(async () => { throw new Error('No wallet'); }, 11155111,
      {onDiagnostic: state => updates.push(state)})).rejects.toThrow('No wallet');
    expect(updates.at(-1)).toMatchObject({stage: 'failed', requestStatus: 'not_sent', error: {stage: 'selecting_provider'}});
    expect(updates.at(-1)?.requestedAt).toBeUndefined();
  });
});

it('coordinates rapid clicks from different route entry points before discovery resolves', async () => {
  let approve!: (value: readonly string[]) => void;
  const {connect, request} = setup(() => new Promise(resolve => {approve = resolve;}));
  const first = connect();
  await expect(connect()).rejects.toMatchObject({code: -32002});
  await expect(connect()).rejects.toMatchObject({code: -32002});
  await Promise.resolve();
  approve([creator]);
  await first;
  expect(request.mock.calls.filter(([p]) => p.method === 'eth_requestAccounts')).toHaveLength(1);
});

it('retains the lock after a timeout and publishes late approval for mounted routes', async () => {
  vi.useFakeTimers();
  try {
    const {walletRequestPending} = await import('./walletConnectionState');
    expect(walletRequestPending).toBe(false);
    let approve!: (value: readonly string[]) => void;
    const {connect, request} = setup(() => new Promise(resolve => {approve = resolve;}));
    const first = expect(connect()).rejects.toThrow(/120 giây/);
    await vi.advanceTimersByTimeAsync(120_000);
    await first;
    await expect(connect()).rejects.toMatchObject({code: -32002});
    approve([creator]);
    await vi.advanceTimersByTimeAsync(1);
    expect((await import('./walletConnectionState')).walletRequestPending).toBe(false);
    expect(request.mock.calls.filter(([p]) => p.method === 'eth_requestAccounts')).toHaveLength(1);
  } finally {vi.useRealTimers();}
});

it('explains the original MetaMask wallet_requestPermissions pending error without retrying', async () => {
  const {walletConnectionMessage} = await import('./walletConnectionState');
  const error = {code: -32002, message: "Request of type 'wallet_requestPermissions' already pending for origin http://127.0.0.1:3020. Please wait."};
  const {connect, request} = setup(async () => {throw error;});
  await expect(connect()).rejects.toBe(error);
  expect(walletConnectionMessage(error)).toContain('Mở tiện ích MetaMask');
  expect(walletConnectionMessage(error)).not.toContain('wallet_requestPermissions');
  expect(request).toHaveBeenCalledTimes(1);
});

it('blocks repeated calls after MetaMask reports an existing origin request until explicit recovery', async () => {
  const {connect, request} = setup(async () => {throw {code: -32002, message: "wallet_requestPermissions already pending"};});
  await expect(connect()).rejects.toMatchObject({code: -32002});
  await expect(connect()).rejects.toMatchObject({code: -32002});
  expect(request).toHaveBeenCalledTimes(1);
  acknowledgeExternalWalletRequest();
  await expect(connect()).rejects.toMatchObject({code: -32002});
  expect(request).toHaveBeenCalledTimes(2);
});
