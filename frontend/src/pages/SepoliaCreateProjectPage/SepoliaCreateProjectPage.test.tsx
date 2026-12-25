import {acknowledgeExternalWalletRequest, WALLET_SESSION_EVENT} from '../../blockchain/walletConnectionState';
import {GuidedModeProvider} from '../../features/guided/GuidedMode';
// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {decodeFunctionData, encodeFunctionData, getAddress, parseUnits} from 'viem';
import {projectRegistryAbi} from '../../blockchain/registry';
import type {ReviewerConfig} from '../../blockchain/config';
import {deadlineParts} from '../../components/ui/createDeadline';
import {reviewConfig} from '../../blockchain/reviewFixtures.test-support';
import {applyLocaleForTest, messages} from '../../i18n';
import {LocaleBoundary} from '../../i18n/LocaleBoundary';
import {SepoliaCreateProjectPage} from './SepoliaCreateProjectPage';

const mocks = vi.hoisted(() => ({
  create: vi.fn(), block: vi.fn(), code: vi.fn(), verify: vi.fn(), binding: vi.fn(), periods: vi.fn(), phase3Config: null as ReviewerConfig | null,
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
    publicClient = {getBlock: mocks.block, getCode: mocks.code, readContract: mocks.periods};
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
/** The page waits 80 ms for wallets to announce themselves. Virtual time: a busy machine cannot make these waits add up to the test limit. */
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
async function click(text: string) {
  await act(async () => { button(text).click(); await pass(100); });
  if (text === 'Kết nối MetaMask') await act(async () => {await pass(100);});
}
async function render() {
  await act(async () => {
    root.render(<MemoryRouter><LocaleBoundary>{() => <SepoliaCreateProjectPage/>}</LocaleBoundary></MemoryRouter>);
  });
  await act(async () => { await pass(100); });
}
/** Dates are typed as DD/MM/YYYY and HH:MM in local time; the form keeps the same Unix value as before. */
async function setDate(label: string, value: string) {
  const {date, time} = deadlineParts(value);
  await setText(`${label} · Ngày kết thúc`, date); await setText(`${label} · Giờ kết thúc`, time);
}
async function fill() {
  await click('+ Thêm milestone');
  const values = ['test-project', 'Project draft', '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    '1000', '48', '72', 'https://example.com/metadata.json',
    '400', 'First milestone', '600', 'Second milestone'];
  // All dates, then all times: two renders of the whole form instead of six.
  const dates = ([['Hạn huy động', '2000000040'], ['Cột mốc 1 · Hạn nộp bằng chứng', '2001000000'], ['Cột mốc 2 · Hạn nộp bằng chứng', '2002000020']] as const).map(([label, value]) => ({label, ...deadlineParts(value)}));
  await setTexts(dates.map(d => [`${d.label} · Ngày kết thúc`, d.date])); await setTexts(dates.map(d => [`${d.label} · Giờ kết thúc`, d.time]));
  await act(async () => {
    const labels = ['Định danh (slug)', 'Tiêu đề', 'Địa chỉ ví reviewer', 'Mục tiêu (mUSDC)', 'Thời gian đánh giá (giờ)', 'Thời gian nộp lại (giờ)', 'Metadata URI', 'Milestone 1: phân bổ (mUSDC)', 'Tiêu chí hoàn thành', 'Milestone 2: phân bổ (mUSDC)', 'Tiêu chí hoàn thành'];
    labels.forEach((label, index) => {
      const matches = document.querySelectorAll<HTMLInputElement>(`input[aria-label="${label}"]`);
      if (!matches.length && mocks.phase3Config && [2, 4, 5].includes(index)) return; // the default reviewer has no address or period to type
      const input = matches[index >= 9 && matches.length > 1 ? 1 : 0];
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
  vi.useFakeTimers({toFake: ['setTimeout', 'clearTimeout']});
  // Each case represents a fresh browser tab. Runtime provider continuity is
  // intentionally keyed by Window identity and survives component remounts.
  vi.stubGlobal('window', new Proxy(window, {}));
  sessionStorage.clear();
  vi.clearAllMocks(); mocks.phase3Config = null; mocks.binding.mockResolvedValue({blockNumber: 100n}); mocks.periods.mockImplementation(async ({functionName}: {functionName: string}) => functionName === 'REWARD_PER_REVIEW' ? 10_000_000n : 172800n);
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
  mocks.block.mockResolvedValue({timestamp: 1999000000n, number: 321n});
  mocks.code.mockResolvedValue('0x');
  mocks.verify.mockResolvedValue({metadata: {milestones: [{criteria: 'First milestone'}, {criteria: 'Second milestone'}]}});
  mocks.create.mockResolvedValue({project: {projectId: 'test-created-id'}});
});
afterEach(async () => {
  await act(async () => root.unmount());
  window.removeEventListener('eip6963:requestProvider', announce);
  delete window.ethereum;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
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
  expect(methods().filter(method => method !== 'eth_requestAccounts').every(method => ['eth_accounts','eth_chainId'].includes(method))).toBe(true);
  expect(document.body.textContent).toContain('Tài khoản của ví: ' + account);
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

afterEach(acknowledgeExternalWalletRequest);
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
    'code' in error && error.code === 4001 ? 'Bạn đã từ chối' : 'code' in error && error.code === -32002 ? 'MetaMask đang có yêu cầu kết nối chờ xử lý' : 'Chưa thể kết nối ví');
  expect(formValues()).toEqual(before);
  expect(button('Kết nối MetaMask').disabled).toBe(false);
  noSideEffects();
});

it('retains the explicit create flow after connecting (all external effects mocked)', async () => {
  await render();
  await fill();
  await click('Kết nối MetaMask');
  noSideEffects();
  await click('Tạo dự án');
  expect(mocks.verify).toHaveBeenCalledOnce();
  expect(window.confirm).toHaveBeenCalledOnce();
  expect(mocks.create).toHaveBeenCalledWith(account, expect.objectContaining({slug: 'test-project'}), expect.any(Function), provider, expect.any(Function));
  expect(document.body.textContent).toContain('Đã xác minh dự án');
  expect(fetch).not.toHaveBeenCalled();
});

const coordinatorReviewer = (registry: string) => async ({functionName}: {functionName: string}) =>
  functionName === 'registry' ? registry : functionName === 'REWARD_PER_REVIEW' ? 10_000_000n : 172800n;

it('G2-H1 blocked: a Coordinator typed as reviewer with 48h / 72h terms is refused before metadata, confirm or wallet', async () => {
  mocks.code.mockResolvedValue('0x6080');
  mocks.periods.mockImplementation(coordinatorReviewer('0x1111111111111111111111111111111111111111'));
  await render();
  await fill();
  await click('Kết nối MetaMask');
  await click('Tạo dự án');
  expect(mocks.code).toHaveBeenCalledWith({address: getAddress('0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'), blockNumber: 321n});
  expect(document.body.textContent).toContain('Chưa thể tạo dự án: reviewer là Coordinator');
  expect(document.body.textContent).toContain('48 giờ / 72 giờ');
  expect(mocks.verify).not.toHaveBeenCalled();
  expect(window.confirm).not.toHaveBeenCalled();
  expect(mocks.create).not.toHaveBeenCalled();
});

it('G2-H1 allowed: a reviewer contract bound to another Registry does not require enrollment', async () => {
  mocks.code.mockResolvedValue('0x6080');
  mocks.periods.mockImplementation(coordinatorReviewer('0x9999999999999999999999999999999999999999'));
  await render();
  await fill();
  await click('Kết nối MetaMask');
  await click('Tạo dự án');
  expect(mocks.create).toHaveBeenCalledOnce();
  expect(document.body.textContent).not.toContain('Chưa thể tạo dự án');
});

it('G2-H1 fail-closed: a reviewer code read error blocks creation', async () => {
  mocks.code.mockRejectedValue(new Error('HTTP 503'));
  await render();
  await fill();
  await click('Kết nối MetaMask');
  await click('Tạo dự án');
  expect(document.body.textContent).toContain('Chưa thể tạo dự án: chưa đọc được reviewer');
  expect(mocks.verify).not.toHaveBeenCalled();
  expect(window.confirm).not.toHaveBeenCalled();
  expect(mocks.create).not.toHaveBeenCalled();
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
  expect(document.body.textContent).toContain('Tài khoản của ví: ' + account);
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
  expect(document.body.textContent).toContain('Tài khoản của ví: ' + account);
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

it('The default reviewer verifies Coordinator, fixes periods, shows separate budget and does not claim enrollment after create', async () => {
 mocks.phase3Config=reviewConfig; await render(); await fill();
 expect(document.body.textContent).toContain('40 mUSDC');expect([...document.querySelectorAll('label')].some(l=>l.textContent?.startsWith('Địa chỉ ví reviewer'))).toBe(false);
 await click('Kết nối MetaMask');await click('Tạo dự án');expect(mocks.binding).toHaveBeenCalledWith(account);expect(mocks.create).toHaveBeenCalledWith(account,expect.objectContaining({reviewer:getAddress(reviewConfig.coordinatorAddress),reviewPeriod:172800n,retryPeriod:172800n}),expect.any(Function),provider,expect.any(Function));
 expect(document.body.textContent).toContain('Chỉ bước tạo Registry đã hoàn tất');expect(document.body.textContent).toContain('chưa được đăng ký hoặc kích hoạt');
});


it('The default form starts with one milestone and updates its protocol budget when adding/removing', async () => {
  mocks.phase3Config = reviewConfig;
  await render();
  expect(document.body.textContent).toContain('Ngân sách reviewer: 20 mUSDC');
  expect(button('Xóa milestone 1').disabled).toBe(true);
  await click('+ Thêm milestone');
  expect(document.body.textContent).toContain('Ngân sách reviewer: 40 mUSDC');
  await click('Xóa milestone 2');
  expect(document.body.textContent).toContain('Ngân sách reviewer: 20 mUSDC');
  expect(document.body.textContent).not.toContain('Milestone 2: allocation');
  noSideEffects();
});

// Project D's texts and hashes, with the milestone one day later: v2 requires funding deadline + 8 days.
it('serializes canonical Project D with allocation 1 mUSDC and exactly one calldata milestone', async () => {
  mocks.phase3Config = reviewConfig;
  mocks.block.mockResolvedValue({timestamp: 1791238320n});
  const criteria = 'Record Phase 3 approval, collateral release, reward claim and public readback';
  mocks.verify.mockResolvedValue({metadata: {milestones: [{criteria}]}});
  await render();
  const values = ['phase3-sepolia-d', 'TrustLaunch Phase 3 Sepolia D', '1',
    'ipfs://bafkreihb7mohh5m7voq5jommbnoxbm3kzsij7evt6474xzydaduvdw7neu', '1', criteria];
  await act(async () => {
    const labels = ['Định danh (slug)', 'Tiêu đề', 'Mục tiêu (mUSDC)', 'Metadata URI', 'Milestone 1: phân bổ (mUSDC)', 'Tiêu chí hoàn thành'];
    labels.forEach((label, index) => {
      const input = document.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, values[index]);
      input.dispatchEvent(new Event('input', {bubbles: true}));
    });
    const textarea = document.querySelector('textarea')!;
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(textarea,
      'Testnet project D verifies enrollment, explicit reviewer consent, approval, collateral release, reward claim, unused budget refund and public readback.');
    textarea.dispatchEvent(new Event('input', {bubbles: true}));
  });
  await setDate('Hạn huy động', '1791843120'); await setDate('Cột mốc 1 · Hạn nộp bằng chứng', '1792534320');
  await click('Kết nối MetaMask');
  await click('Tạo dự án');
  expect(mocks.create).toHaveBeenCalledTimes(1);
  const input = mocks.create.mock.calls[0][1];
  expect(input).toMatchObject({slug: 'phase3-sepolia-d', fundingGoal: 1000000n,
    fundingDeadline: 1791843120n, reviewer: getAddress(reviewConfig.coordinatorAddress),
    metadataURI: values[3], metadataHash: '0x3a99c949d20eadb0ac80db540551e69b3ce3e8726b8af175306595e1e5309ce9'});
  expect(input.milestones).toEqual([{allocation: 1000000n, submissionDeadline: 1792534320n,
    criteriaHash: '0xd92e53ad8345af4cd9ea5e2bbfb580ba982ff23d59ea6a35e000ea3e79468dda'}]);
  const data = encodeFunctionData({abi: projectRegistryAbi, functionName: 'createProject', args: [input]});
  const decoded = decodeFunctionData({abi: projectRegistryAbi, data});
  expect(decoded.functionName).toBe('createProject');
  expect((decoded.args![0] as typeof input).milestones).toHaveLength(1);
  expect(document.body.textContent).toContain('Ngân sách reviewer: 20 mUSDC');
});

it('Guided creation reveals planning stages before wallet review and preserves entered fields', async () => {
  localStorage.clear();
  await act(async () => root.render(<MemoryRouter><GuidedModeProvider><SepoliaCreateProjectPage/></GuidedModeProvider></MemoryRouter>));
  const title = [...document.querySelectorAll('label')].find(node => node.textContent?.includes('Tên dự án'))!;
  expect(title.hidden).toBe(false);
  const funding = [...document.querySelectorAll('label')].find(node => node.textContent?.includes('Mục tiêu huy động'))!;
  expect(funding.hidden).toBe(true);
  await click('2. Gọi vốn');
  expect(title.hidden).toBe(true);
  expect(funding.hidden).toBe(false);
  await click('3. Cột mốc');
  expect(document.querySelector('section.space-y-4')?.hasAttribute('hidden')).toBe(false);
  await click('5. Kiểm tra & tạo');
  expect(document.querySelector('[aria-label="Tóm tắt dự án"]')?.textContent).toContain('1 giao dịch');
  expect(mocks.create).not.toHaveBeenCalled();
  expect(methods()).not.toContain('eth_sendTransaction');
  expect(methods()).not.toContain('eth_requestAccounts');
});

async function setTexts(values:[label:string,value:string][]) {
  await act(async()=>{for(const [label,value] of values){const node=document.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(node,value);node.dispatchEvent(new Event('input',{bubbles:true}));}});
}
const setText=(label:string,value:string)=>setTexts([[label,value]]);
it.each(['1000.0000005','1e3','-1','1,000','NaN','Infinity','', '9'.repeat(80)])('rejects invalid goal %j before wallet/preflight',async value=>{
  await render();await fill();await setText('Mục tiêu (mUSDC)',value);request.mockClear();
  await click('Tạo dự án');expect(request).not.toHaveBeenCalled();noSideEffects();
  expect(document.querySelector('input[aria-label="Mục tiêu (mUSDC)"]')?.getAttribute('aria-invalid')).toBe('true');
  expect(JSON.parse(sessionStorage.getItem('trustlaunch:create-draft:v1')!).fields.goal).toBe(value);
});
it('rejects excess allocation before wallet and preserves raw input',async()=>{
  await render();await fill();await setText('Milestone 1: phân bổ (mUSDC)','400.0000005');request.mockClear();
  await click('Tạo dự án');expect(request).not.toHaveBeenCalled();noSideEffects();
});
it('accepts 1000.000001 exactly and clears only verified success',async()=>{
  await render();await fill();await setText('Mục tiêu (mUSDC)','1000.000001');await setText('Milestone 1: phân bổ (mUSDC)','400.000001');
  await click('Kết nối MetaMask');await click('Tạo dự án');
  const input=mocks.create.mock.calls[0][1];expect(input.fundingGoal).toBe(1000000001n);expect(input.milestones.map((m:{allocation:bigint})=>m.allocation)).toEqual([400000001n,600000000n]);
  const legacy = {...input,fundingGoal:parseUnits('1000.000001',6),milestones:input.milestones.map((m:object,i:number)=>({...m,allocation:parseUnits(['400.000001','600'][i],6)}))};
  const encode=(v:typeof input)=>encodeFunctionData({abi:projectRegistryAbi,functionName:'createProject',args:[v]});
  expect(encode(input)).toBe(encode(legacy));
  expect(sessionStorage.getItem('trustlaunch:create-draft:v1')).toBeNull();
});
it('sends the same project when the language changes after typing',async()=>{
  const send=async(english:boolean)=>{
    await act(async()=>applyLocaleForTest('vi'));await render();await fill();await setText('Mục tiêu (mUSDC)','1000.5');await setText('Milestone 1: phân bổ (mUSDC)','400.5');
    await setText('Thời gian đánh giá (giờ)','48');const before=formValues();
    if(english)await act(async()=>applyLocaleForTest('en'));
    expect(formValues()).toEqual(before);
    const texts=messages('full').sepoliaCreateProjectPage;
    await click(texts.connectMetaMask);if(english)await act(async()=>{await pass(100);});
    await click(texts.create);
    expect(mocks.create).toHaveBeenCalledTimes(1);const input=mocks.create.mock.calls[0][1];
    mocks.create.mockClear();await act(async()=>root.unmount());sessionStorage.clear();
    document.body.innerHTML='<div id="root"></div>';root=createRoot(document.getElementById('root')!);authorized=false;
    return input;
  };
  try {
    const vietnamese=await send(false),english=await send(true);
    expect(english).toEqual(vietnamese);expect(english.fundingGoal).toBe(1_000_500_000n);expect(english.reviewPeriod).toBe(172_800n);
    expect(english.milestones.map((m:{allocation:bigint})=>m.allocation)).toEqual([400_500_000n,600_000_000n]);
  } finally {await act(async()=>applyLocaleForTest('vi'));}
});
it.each(['1.000','1,000','12.345','1.000,5'])('refuses the goal %j in English too, before any wallet request',async value=>{
  await render();await fill();await setText('Mục tiêu (mUSDC)',value);
  try {
    await act(async()=>applyLocaleForTest('en'));request.mockClear();
    await click(messages('full').sepoliaCreateProjectPage.create);expect(request).not.toHaveBeenCalled();noSideEffects();
    const box=[...document.querySelectorAll<HTMLInputElement>('input[inputmode="decimal"]')].find(node=>node.value===value)!;
    expect(box.getAttribute('aria-invalid')).toBe('true');
  } finally {await act(async()=>applyLocaleForTest('vi'));}
});
it.each(['rejection','rpc','pending'])('retains draft after %s',async mode=>{
  mocks.create.mockImplementation(async(_a:unknown,_i:unknown,update:(v:unknown)=>void)=>{if(mode==='pending')update({phase:'confirmation_unknown',hash:`0x${'1'.repeat(64)}`});throw Error(mode==='rejection'?'User rejected request':'RPC unavailable');});
  await render();await fill();await click('Kết nối MetaMask');await click('Tạo dự án');
  expect(JSON.parse(sessionStorage.getItem('trustlaunch:create-draft:v1')!).fields.title).toBe('Project draft');
  expect(document.body.textContent).not.toContain('Dự án đã được xác minh; đã xóa');
});
it('revalidates raw amounts after asynchronous preflight before wallet submission',async()=>{
  let resolve!:(v:unknown)=>void;mocks.verify.mockImplementation(()=>new Promise(r=>{resolve=r;}));
  await render();await fill();await click('Kết nối MetaMask');await click('Tạo dự án');
  await setText('Mục tiêu (mUSDC)','1000.0000005');
  await act(async()=>resolve({metadata:{milestones:[{criteria:'First'},{criteria:'Second'}]}}));
  expect(mocks.create).not.toHaveBeenCalled();expect(document.body.textContent).toContain('6 chữ số');
});
it.each([0,1,2,3,4])('restores guided step %i and fields without requesting permissions',async step=>{
  await render();await fill();await setText('Mục tiêu (mUSDC)','1000.000001');
  const draft=JSON.parse(sessionStorage.getItem('trustlaunch:create-draft:v1')!);draft.fields.step=step;sessionStorage.setItem('trustlaunch:create-draft:v1',JSON.stringify(draft));
  await act(async()=>root.unmount());root=createRoot(document.getElementById('root')!);localStorage.clear();request.mockClear();
  await act(async()=>root.render(<MemoryRouter><GuidedModeProvider><SepoliaCreateProjectPage/></GuidedModeProvider></MemoryRouter>));
  expect(document.querySelector('[aria-current="step"]')?.textContent).toMatch(new RegExp(`^${step+1}\\.`));
  expect(JSON.parse(sessionStorage.getItem('trustlaunch:create-draft:v1')!).fields.goal).toBe('1000.000001');
  expect(methods().every(m=>['eth_accounts','eth_chainId'].includes(m))).toBe(true);expect(mocks.create).not.toHaveBeenCalled();
});
it.each(['account','chain','registry'])('quarantines incompatible %s draft and allows explicit discard',async kind=>{
  await render();await fill();const draft=JSON.parse(sessionStorage.getItem('trustlaunch:create-draft:v1')!);
  if(kind==='account')draft.account='0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';if(kind==='chain')draft.chainId=31337;if(kind==='registry')draft.registryAddress='0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
  sessionStorage.setItem('trustlaunch:create-draft:v1',JSON.stringify(draft));await act(async()=>root.unmount());root=createRoot(document.getElementById('root')!);await render();
  expect(document.querySelector<HTMLInputElement>('input[aria-label="Tiêu đề"]')?.value).not.toBe('Project draft');
  await click('Tạo dự án');expect(mocks.create).not.toHaveBeenCalled();
  await click('Xóa bản nháp');expect(sessionStorage.getItem('trustlaunch:create-draft:v1')).toBeNull();
});
it('restores account-bound draft only after passive identity matches and blocks changed account submission',async()=>{
  await render();await fill();const draft=JSON.parse(sessionStorage.getItem('trustlaunch:create-draft:v1')!);draft.account=account;sessionStorage.setItem('trustlaunch:create-draft:v1',JSON.stringify(draft));
  await act(async()=>root.unmount());root=createRoot(document.getElementById('root')!);authorized=true;request.mockClear();await render();
  expect(document.querySelector<HTMLInputElement>('input[aria-label="Tiêu đề"]')!.value).toBe('Project draft');expect(methods()).not.toContain('eth_requestAccounts');
  request.mockImplementation(async({method}:{method:string})=>method==='eth_accounts'?['0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb']:chain);
  await click('Tạo dự án');expect(mocks.create).not.toHaveBeenCalled();expect(document.body.textContent).toContain('Bản nháp thuộc ví khác');
});
it('retains wrong-network draft until the configured chain is restored',async()=>{
  await render();await fill();const draft=JSON.parse(sessionStorage.getItem('trustlaunch:create-draft:v1')!);draft.account=account;sessionStorage.setItem('trustlaunch:create-draft:v1',JSON.stringify(draft));
  await act(async()=>root.unmount());root=createRoot(document.getElementById('root')!);authorized=true;chain='0x1';await render();
  expect(document.querySelector<HTMLInputElement>('input[aria-label="Tiêu đề"]')!.value).toBe('');
  chain='0xaa36a7';await click('Đọc lại ví');expect(document.querySelector<HTMLInputElement>('input[aria-label="Tiêu đề"]')!.value).toBe('Project draft');expect(methods()).not.toContain('wallet_switchEthereumChain');
});
it('preserves invalid amounts and expired dates on restore with field errors',async()=>{
  await render();await fill();await setText('Mục tiêu (mUSDC)','1000.0000005');await setDate('Hạn huy động','60');
  await act(async()=>root.unmount());root=createRoot(document.getElementById('root')!);await render();
  expect(document.querySelector<HTMLInputElement>('input[aria-label="Mục tiêu (mUSDC)"]')!.value).toBe('1000.0000005');
  expect(document.body.textContent).toContain('Ngày này đã qua');request.mockClear();await click('Tạo dự án');expect(request).not.toHaveBeenCalled();expect(mocks.create).not.toHaveBeenCalled();
});

it('does not erase edits made while submitted creation awaits verification',async()=>{
  let resolve!:(v:unknown)=>void;mocks.create.mockImplementation(()=>new Promise(r=>{resolve=r;}));
  await render();await fill();await click('Kết nối MetaMask');await click('Tạo dự án');
  await setText('Tiêu đề','New unsent edits');await act(async()=>resolve({project:{projectId:'verified-id'}}));
  expect(JSON.parse(sessionStorage.getItem('trustlaunch:create-draft:v1')!).fields.title).toBe('New unsent edits');
  expect(document.body.textContent).toContain('Đã giữ lại các thay đổi chưa gửi');
});

it('disables creation until wallet identity is verified on the configured chain',async()=>{
  await render();expect(button('Tạo dự án').disabled).toBe(true);
  authorized=true;chain='0x1';await click('Đọc lại ví');
  await act(async()=>{await pass(100);});
  expect(button('Tạo dự án').disabled).toBe(true);
  chain='0xaa36a7';await act(async()=>window.dispatchEvent(new Event(WALLET_SESSION_EVENT)));
  expect(button('Tạo dự án').disabled).toBe(true);
  await act(async()=>{await pass(100);});
  expect(button('Tạo dự án').disabled).toBe(false);expect(mocks.create).not.toHaveBeenCalled();
});
it('invalidates asynchronous creation preflight after a wallet session event even if the same identity returns',async()=>{
  let resolve!:(value:unknown)=>void;mocks.verify.mockImplementationOnce(()=>new Promise(done=>{resolve=done;}));
  await render();await fill();await click('Kết nối MetaMask');await click('Tạo dự án');
  await act(async()=>window.dispatchEvent(new Event(WALLET_SESSION_EVENT)));
  await act(async()=>{await pass(100);});
  await act(async()=>resolve({metadata:{milestones:[{criteria:'First'},{criteria:'Second'}]}}));
  expect(mocks.create).not.toHaveBeenCalled();expect(document.body.textContent).toContain('Ví đã đổi phiên');
  expect(sessionStorage.getItem('trustlaunch:create-draft:v1')).not.toBeNull();
});
it('does not clear a submitted wallet draft after identity changes while verification waits',async()=>{
  let resolve!:(value:unknown)=>void;mocks.create.mockImplementationOnce(()=>new Promise(done=>{resolve=done;}));
  await render();await fill();await click('Kết nối MetaMask');await click('Tạo dự án');
  const submitted=sessionStorage.getItem('trustlaunch:create-draft:v1');
  request.mockImplementation(async({method}:{method:string})=>method==='eth_accounts'?['0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb']:chain);
  await act(async()=>window.dispatchEvent(new Event(WALLET_SESSION_EVENT)));
  await act(async()=>{await pass(100);});
  await act(async()=>resolve({project:{projectId:'verified-original-wallet-id'}}));
  expect(sessionStorage.getItem('trustlaunch:create-draft:v1')).toBe(submitted);
  expect(document.body.textContent).toContain('Đã giữ lại các thay đổi chưa gửi');
});

it('preserves canonical deadlines, values and guided step navigation through reload without submission', async()=>{
 localStorage.clear();await act(async()=>root.render(<MemoryRouter><GuidedModeProvider><SepoliaCreateProjectPage/></GuidedModeProvider></MemoryRouter>));
 await setText('Tên dự án','Human project');await click('2. Gọi vốn');await click('+7 ngày');
 const saved=JSON.parse(sessionStorage.getItem('trustlaunch:create-draft:v1')!);expect(saved.fields.fundingDeadline).toMatch(/^\d+$/);
 await click('Tiếp tục');await click('Quay lại');expect(JSON.parse(sessionStorage.getItem('trustlaunch:create-draft:v1')!).fields.fundingDeadline).toBe(saved.fields.fundingDeadline);
 await act(async()=>root.unmount());root=createRoot(document.getElementById('root')!);await act(async()=>root.render(<MemoryRouter><GuidedModeProvider><SepoliaCreateProjectPage/></GuidedModeProvider></MemoryRouter>));
 const restored=JSON.parse(sessionStorage.getItem('trustlaunch:create-draft:v1')!);expect(restored.fields).toEqual({...saved.fields,step:1});
 expect(document.querySelector('[aria-current="step"]')?.textContent).toBe('2. Gọi vốn');expect(mocks.create).not.toHaveBeenCalled();expect(methods()).not.toContain('eth_requestAccounts');
});
it('keeps manual metadata fields and download inside a closed, explicitly accessible fallback', async()=>{
 localStorage.clear();await act(async()=>root.render(<MemoryRouter><GuidedModeProvider><SepoliaCreateProjectPage/></GuidedModeProvider></MemoryRouter>));await click('5. Kiểm tra & tạo');
 const storage=document.querySelector<HTMLDetailsElement>('.create-storage-advanced')!;expect(storage.open).toBe(false);
 expect(storage.querySelector<HTMLInputElement>('input[aria-label="Metadata URI"]')).not.toBeNull();expect(storage.textContent).toContain('Tải file metadata');
 expect(document.querySelector('.create-storage-note')?.textContent).not.toMatch(/metadata|URI|IPFS|pinning/);
 expect(document.body.textContent).toContain('TrustLaunch chưa thể tự động lưu thông tin dự án.');await click('Mở tùy chọn nâng cao');expect(storage.open).toBe(true);
 expect(button('Tạo dự án').disabled).toBe(true);expect(mocks.create).not.toHaveBeenCalled();expect(methods()).not.toContain('eth_requestAccounts');
});

it('keeps reviewer trust limits available in the creation review step without submitting', async()=>{
  await render();
  const notice=document.querySelector('[aria-label="Giới hạn tin cậy của Reviewer"]')!;
  expect(notice).not.toBeNull();expect(notice.querySelector('details')!.open).toBe(false);
  expect(notice.textContent).toContain('Creator (người tạo) đề xuất');expect(notice.textContent).toContain('nhiều ví hoặc thông đồng');
  expect(document.body.textContent).not.toContain('Đánh giá độc lập với khoản bảo đảm');
  noSideEffects();
});
