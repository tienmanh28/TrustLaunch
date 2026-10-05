// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {getAddress} from 'viem';
import type {ReviewerConfig} from '../../blockchain/config';
import {reviewConfig} from '../../blockchain/reviewFixtures.test-support';
import {SepoliaCreateProjectPage} from './SepoliaCreateProjectPage';

const mocks = vi.hoisted(() => ({
  create: vi.fn(), block: vi.fn(), verify: vi.fn(), binding: vi.fn(), periods: vi.fn(), phase3Config: null as ReviewerConfig | null,
}));
vi.mock('../../blockchain/config', async importOriginal => ({
  ...await importOriginal<typeof import('../../blockchain/config')>(),
  readReviewerConfig: () => mocks.phase3Config,
  readRegistryConfig: () => ({
    chainId: 11155111, rpcUrl: 'https://rpc.invalid',
    registryAddress: '0x1111111111111111111111111111111111111111',
    mockUSDCAddress: '0x2222222222222222222222222222222222222222',
  }),
}));
vi.mock('../../blockchain/reviewerGateway', () => ({ReviewerGateway: class {read = mocks.binding;}}));
vi.mock('../../blockchain/registryGateway', () => ({
  RegistryGateway: class {
    publicClient = {getBlock: mocks.block, readContract: mocks.periods};
    createProject = mocks.create;
  },
}));
vi.mock('../../blockchain/registry', async importOriginal => ({
  ...await importOriginal<typeof import('../../blockchain/registry')>(),
  fetchVerifiedProjectMetadata: mocks.verify,
}));

const account = getAddress('0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
let root: Root;
let authorized: boolean;
let reject: unknown;
let chain: string;
let request: ReturnType<typeof vi.fn>;
let unrelated: ReturnType<typeof vi.fn>;
let announce: () => void;
let provider: {request: ReturnType<typeof vi.fn>};
const button = (text: string) => [...document.querySelectorAll('button')].find(node => node.textContent === text)!;
const methods = () => request.mock.calls.map(([arg]) => arg.method);
async function click(text: string) {
  await act(async () => { button(text).click(); await new Promise(resolve => setTimeout(resolve, 100)); });
}
async function render() {
  await act(async () => {
    root.render(<MemoryRouter><SepoliaCreateProjectPage /></MemoryRouter>);
  });
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 100)); });
}
async function fill() {
  const values = ['test-project', 'Project draft', '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    '1000', '2000000000', '172800', '259200', 'https://example.com/metadata.json',
    '400', '2001000000', 'First milestone', '600', '2002000000', 'Second milestone'];
  await act(async () => {
    document.querySelectorAll('input:not([type=checkbox])').forEach((input, index) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, values[index]);
      input.dispatchEvent(new Event('input', {bubbles: true}));
    });
    const textarea = document.querySelector('textarea')!;
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(textarea, 'Draft description');
    textarea.dispatchEvent(new Event('input', {bubbles: true}));
  });
}
const formValues = () => [...document.querySelectorAll('input, textarea')].map(node => (node as HTMLInputElement).value);
function noSideEffects() {
  expect(mocks.create).not.toHaveBeenCalled();
  expect(mocks.block).not.toHaveBeenCalled();
  expect(mocks.verify).not.toHaveBeenCalled();
  expect(fetch).not.toHaveBeenCalled();
  expect(window.confirm).not.toHaveBeenCalled();
  expect(unrelated).not.toHaveBeenCalled();
  expect(methods().every(method => ['eth_accounts', 'eth_chainId', 'eth_requestAccounts'].includes(method))).toBe(true);
}
beforeEach(() => {
  vi.clearAllMocks(); mocks.phase3Config = null; mocks.binding.mockResolvedValue({blockNumber: 100n}); mocks.periods.mockResolvedValue(172800n);
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById('root')!);
  authorized = false; reject = undefined; chain = '0xaa36a7';
  request = vi.fn(async ({method}: {method: string}) => {
    if (method === 'eth_chainId') return chain;
    if (method === 'eth_accounts') return authorized ? [account] : [];
    if (method === 'eth_requestAccounts') {
      if (reject) throw reject;
      authorized = true;
      return [account];
    }
    throw new Error('Unexpected wallet method: ' + method);
  });
  provider = {request};
  unrelated = vi.fn(async () => { throw new Error('Wrong provider'); });
  Object.defineProperty(window, 'ethereum', {configurable: true, value: {request: unrelated}});
  announce = () => window.dispatchEvent(new CustomEvent('eip6963:announceProvider', {
    detail: {info: {rdns: 'io.metamask', name: 'MetaMask', uuid: 'selected-metamask'}, provider},
  }));
  window.addEventListener('eip6963:requestProvider', announce);
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('Unexpected network request'); }));
  vi.stubGlobal('confirm', vi.fn(() => true));
  mocks.block.mockResolvedValue({timestamp: 1900000000n});
  mocks.verify.mockResolvedValue({metadata: {milestones: [{criteria: 'First milestone'}, {criteria: 'Second milestone'}]}});
  mocks.create.mockResolvedValue({project: {projectId: 'test-created-id'}});
});
afterEach(async () => {
  await act(async () => root.unmount());
  window.removeEventListener('eip6963:requestProvider', announce);
  delete window.ethereum;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each(['0xaa36a7', '0x1'])('connects once on selected EIP-6963 provider and reads back diagnostic without switching chain %s', async currentChain => {
  chain = currentChain;
  await render();
  await fill();
  const before = formValues();
  request.mockClear();
  expect(button('Kết nối MetaMask').type).toBe('button');
  await click('Kết nối MetaMask');
  expect(methods()[0]).toBe('eth_requestAccounts');
  expect(methods().filter(method => method === 'eth_requestAccounts')).toHaveLength(1);
  expect(methods().slice(1).sort()).toEqual(['eth_accounts', 'eth_chainId']);
  expect(document.body.textContent).toContain('Detected account: ' + account);
  expect(document.body.textContent).toContain('selected-metamask');
  expect(button('Kết nối MetaMask')).toBeUndefined();
  expect(formValues()).toEqual(before);
  noSideEffects();
});

it('keeps initial inspection and refresh passive', async () => {
  await render();
  await click('Đọc lại ví');
  expect(methods()).toContain('eth_accounts');
  expect(methods()).toContain('eth_chainId');
  expect(methods().every(method => ['eth_accounts', 'eth_chainId'].includes(method))).toBe(true);
  noSideEffects();
});

it.each([
  {code: 4001, message: 'User rejected'},
  {code: -32002, message: 'Request already pending'},
  new Error('Provider disconnected'),
])('preserves all draft fields and shows safe error on permission failure: %s', async error => {
  reject = error;
  await render();
  await fill();
  const before = formValues();
  request.mockClear();
  await click('Kết nối MetaMask');
  expect(methods()).toEqual(['eth_requestAccounts']);
  expect(document.querySelector('[role="alert"]')?.textContent).toContain(
    'code' in error && error.code === 4001 ? 'Bạn đã từ chối' : error.message);
  expect(formValues()).toEqual(before);
  expect(button('Kết nối MetaMask').disabled).toBe(false);
  noSideEffects();
});

it('retains the explicit create flow after connecting (all external effects mocked)', async () => {
  await render();
  await fill();
  await click('Kết nối MetaMask');
  noSideEffects();
  await click('Kiểm tra và tạo dự án');
  expect(mocks.verify).toHaveBeenCalledOnce();
  expect(window.confirm).toHaveBeenCalledOnce();
  expect(mocks.create).toHaveBeenCalledWith(account, expect.objectContaining({slug: 'test-project'}), expect.any(Function), provider);
  expect(document.body.textContent).toContain('Đã xác minh dự án');
  expect(fetch).not.toHaveBeenCalled();
});

it('prevents duplicate permission requests while a connection is pending', async () => {
  await render();
  let resolve!: (accounts: string[]) => void;
  request.mockImplementationOnce(() => new Promise<string[]>(done => { resolve = done; }));
  request.mockClear();
  await act(async () => {
    const connect = button('Kết nối MetaMask');
    connect.click();
    connect.click();
  });
  expect(methods()).toEqual(['eth_requestAccounts']);
  expect(button('Đang kết nối…').disabled).toBe(true);
  expect(button('Đọc lại ví').disabled).toBe(true);
  await act(async () => {
    window.dispatchEvent(new Event('focus'));
    authorized = true;
    resolve([account]);
  });
  expect(methods().filter(method => method === 'eth_requestAccounts')).toHaveLength(1);
  expect(document.body.textContent).toContain('Detected account: ' + account);
  noSideEffects();
});

it('does not inspect the wallet again on focus, visibility or pageshow while idle', async () => {
  await render();
  request.mockClear();
  await act(async () => {
    window.dispatchEvent(new Event('focus'));
    window.dispatchEvent(new Event('pageshow'));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(methods()).toEqual([]);
  noSideEffects();
});


it('offers an enabled MetaMask CTA only after passive MetaMask inspection', async () => {
  await render();
  expect(button('Kết nối MetaMask').disabled).toBe(false);
  expect(methods()).not.toContain('eth_requestAccounts');
  noSideEffects();
});

it('hides connect for an already authorized account', async () => {
  authorized = true;
  await render();
  expect(button('Kết nối MetaMask')).toBeUndefined();
  expect(document.body.textContent).toContain('Detected account: ' + account);
  expect(methods()).not.toContain('eth_requestAccounts');
  noSideEffects();
});

it.each(['eip6963', 'window.ethereum'])('never offers MetaMask connect for a non-MetaMask %s fallback', async source => {
  window.removeEventListener('eip6963:requestProvider', announce);
  if (source === 'eip6963') {
    announce = () => window.dispatchEvent(new CustomEvent('eip6963:announceProvider', {
      detail: {info: {rdns: 'org.other.wallet', name: 'Other wallet', uuid: 'other-wallet'}, provider},
    }));
    window.addEventListener('eip6963:requestProvider', announce);
  } else {
    Object.defineProperty(window, 'ethereum', {configurable: true, value: provider});
  }
  await render();
  await fill();
  const before = formValues();
  expect(button('Kết nối MetaMask')).toBeUndefined();
  await click('Đọc lại ví');
  expect(button('Kết nối MetaMask')).toBeUndefined();
  expect(document.body.textContent).toContain(source === 'eip6963' ? 'Other wallet' : 'window.ethereum');
  expect(methods().every(method => ['eth_accounts', 'eth_chainId'].includes(method))).toBe(true);
  expect(formValues()).toEqual(before);
  noSideEffects();
});

it('keeps diagnostics safe when no provider is available', async () => {
  window.removeEventListener('eip6963:requestProvider', announce);
  delete window.ethereum;
  await render();
  expect(button('Kết nối MetaMask')).toBeUndefined();
  expect(document.querySelector('[role="alert"]')?.textContent).toContain('Tab không có ví');
  expect(request).not.toHaveBeenCalled();
  noSideEffects();
});

it('Phase 3 opt-in verifies Coordinator, fixes periods, shows separate budget and does not claim enrollment after create', async () => {
 mocks.phase3Config=reviewConfig; await render(); await fill(); await act(async()=>document.querySelector<HTMLInputElement>('input[type=checkbox]')!.click());
 expect(document.body.textContent).toContain('40 mUSDC');expect([...document.querySelectorAll('label')].some(l=>l.textContent?.startsWith('Reviewer address'))).toBe(false);
 await click('Kết nối MetaMask');await click('Kiểm tra và tạo dự án');expect(mocks.binding).toHaveBeenCalledWith(account);expect(mocks.create).toHaveBeenCalledWith(account,expect.objectContaining({reviewer:getAddress(reviewConfig.coordinatorAddress),reviewPeriod:172800n,retryPeriod:172800n}),expect.any(Function),provider);
 expect(document.body.textContent).toContain('Chỉ bước tạo Registry đã hoàn tất');expect(document.body.textContent).toContain('chưa được đăng ký hoặc kích hoạt');
});
