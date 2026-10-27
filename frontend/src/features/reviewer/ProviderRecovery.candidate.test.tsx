// @vitest-environment happy-dom
// Synthetic EIP-1193 only: the actual discovery/inspection/event hooks are used.
// No network, connection permission, chain switch or signing methods are called.
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {useReviewerAccount} from './useReviewerAccount';
import {OnchainWalletControl} from '../wallet/OnchainWalletControl';
import {authorizeWalletSession, disconnectWalletSession, notifyWalletSession} from '../../blockchain/walletConnectionState';
import {selectWalletProvider} from '../../blockchain/walletProvider';
import {reviewerFixture} from '../../blockchain/reviewerFixtures.test-support';
import {reviewConfig} from '../../blockchain/reviewFixtures.test-support';
import type {ReviewerGateway} from '../../blockchain/reviewerGateway';

const A = `0x${'a'.repeat(40)}`, B = `0x${'b'.repeat(40)}`;
type Handler = (value: unknown) => void;
const originalWindow = window;
let chain: string, accounts: string[], root: Root;
let state: ReturnType<typeof useReviewerAccount>;
let read: ReturnType<typeof vi.fn>, gateway: ReviewerGateway;
let listeners: Map<string, Set<Handler>>;
let requests: {method: string; result?: unknown}[];
let provider: {isMetaMask: boolean; request: ReturnType<typeof vi.fn>; on: (event: string, fn: Handler) => void; removeListener: (event: string, fn: Handler) => void};
let nextChain: Promise<string> | undefined;
let otherRequests: ReturnType<typeof vi.fn>;
const tick = async (ms = 120) => {await act(async () => {await vi.advanceTimersByTimeAsync(ms);});};
const emit = async (event: string, value: unknown) => {await act(async () => {for (const fn of [...listeners.get(event) ?? []]) fn(value);}); await tick();};
function Harness() {
  state = useReviewerAccount(gateway);
  return <pre id="state">{JSON.stringify({wallet: state.wallet?.account, chain: state.wallet?.detectedChainId,
    snapshot: state.snapshot?.account, principal: state.snapshot?.principal.toString(), blocked: state.blocked, stale: state.stale})}</pre>;
}
async function mount(header = true) {await act(async () => {root.render(<>{header && <OnchainWalletControl/>}<Harness/></>);}); await tick();}
function diagnostic() {const value = JSON.parse(document.getElementById('state')!.textContent!); return {...value, wallet: value.wallet?.toLowerCase(), snapshot: value.snapshot?.toLowerCase()};}
function snapshot(account: string) {return {...reviewerFixture(), account, principal: account.toLowerCase() === B ? 90_000_000n : 300_000_000n};}

beforeEach(() => {
  // Each test represents a new document; the binding intentionally lasts for one tab.
  vi.stubGlobal('window', new Proxy(originalWindow, {}));
  vi.useFakeTimers(); Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  authorizeWalletSession(); chain = '0xaa36a7'; accounts = [A]; listeners = new Map(); requests = []; nextChain = undefined;
  provider = {isMetaMask: true, request: vi.fn(async ({method}: {method: string}) => {
    const row: {method: string; result?: unknown} = {method}; requests.push(row);
    if (method === 'eth_accounts') {row.result = [...accounts]; return row.result;}
    if (method === 'eth_chainId') {const slow = nextChain; nextChain = undefined; row.result = slow ? await slow : chain; return row.result;}
    throw Error(`FORBIDDEN synthetic-wallet method: ${method}`);
  }), on: (event, fn) => {const set = listeners.get(event) ?? new Set(); set.add(fn); listeners.set(event, set);},
    removeListener: (event, fn) => {listeners.get(event)?.delete(fn);}};
  otherRequests = vi.fn(async () => {throw Error('Non-MetaMask default must not be read');});
  Object.defineProperty(window, 'ethereum', {configurable: true, value: {request: otherRequests}});
  window.addEventListener('eip6963:requestProvider', announce);
  read = vi.fn(async (account: string) => snapshot(account));
  gateway = {config: reviewConfig, readForDisplay: read} as unknown as ReviewerGateway;
  document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);
});
function announce() {window.dispatchEvent(new CustomEvent('eip6963:announceProvider', {detail: {info: {rdns: 'io.metamask', name: 'MetaMask', uuid: 'g2-synthetic'}, provider}}));}
afterEach(async () => {
  await act(async () => root.unmount()); window.removeEventListener('eip6963:requestProvider', announce);
  expect([...listeners.values()].every(set => set.size === 0)).toBe(true);
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.every(row => ['eth_accounts', 'eth_chainId'].includes(row.method))).toBe(true);
  expect(otherRequests).not.toHaveBeenCalled();
  authorizeWalletSession(); vi.stubGlobal('window', originalWindow); vi.useRealTimers(); vi.restoreAllMocks();
});

it('discovery loss clears the mounted header/reviewer and same-object return recovers through the readonly wallet refresh control', async () => {
  await mount(); expect(diagnostic().snapshot).toBe(A);
  window.removeEventListener('eip6963:requestProvider', announce);
  const missing = selectWalletProvider(11155111);
  const missingAssertion = expect(missing).rejects.toThrow(/chưa xác minh ví/);
  await tick(300); await missingAssertion;
  expect(diagnostic().wallet).toBeUndefined(); expect(diagnostic().snapshot).toBeUndefined(); expect(diagnostic().blocked).toBe(true);
  expect(document.querySelector('.topbar-wallet')?.textContent?.toLowerCase()).not.toContain('0xaaaa');
  window.addEventListener('eip6963:requestProvider', announce);
  accounts = [B];
  await act(async () => (document.querySelector('.wallet-status-heading') as HTMLElement).click());
  await tick();
  const refresh = [...document.querySelectorAll('button')].find(button => button.textContent?.includes('Đọc lại ví'))!;
  await act(async () => refresh.click()); await tick(300);
  console.info('RECOVERY_TRACE_BEFORE', diagnostic(), 'requests', requests, 'read', read.mock.calls, 'listeners', [...listeners].map(([k,v])=>[k,v.size]));
  await tick(300);
  console.info('RECOVERY_TRACE_AFTER', diagnostic(), 'read', read.mock.calls);
  expect(diagnostic()).toMatchObject({wallet: B, snapshot: B, blocked: false});
  expect(document.querySelector('.topbar-wallet')?.textContent?.toLowerCase()).toContain('0xbbbb');
});
