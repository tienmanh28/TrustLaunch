// @vitest-environment happy-dom
import {keccak256} from 'viem';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {METAMASK} from './v2Deploy';

/** The signing page against a scripted server and wallet: what reaches the wallet, and what never does. */
const FROM = '0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce', TO = '0xA85edaA3a1D3D6f2Dac3EaAAE58992D2b55C4619', HASH = `0x${'ab'.repeat(32)}`, DIGEST = `0x${'cd'.repeat(32)}`;
const TX = {type: '0x2', chainId: '0xaa36a7', from: FROM, to: TO, nonce: '0x59', gas: '0x13d621', maxFeePerGas: '0x5f5e114', maxPriorityFeePerGas: '0x5f5e100', value: '0x0', data: '0x12345678'};
const KEY = 'v2-deploy-unsent', PENDING = {session: 's1', step: 'create-project', armId: 'a1', hash: HASH};
type Handler = (body: any) => unknown;
let server: Record<string, Handler>, posts: {path: string; body: any}[], asked: {method: string; params?: unknown[]}[], wallet: Record<string, (params?: unknown[]) => unknown>, view: any, timers: Map<number, () => void>, clicks: Map<string, (event: unknown) => void>;
const el = (id: string) => document.getElementById(id)!, sign = () => el('sign') as HTMLButtonElement, reload = () => el('reload') as HTMLButtonElement;
const settle = async () => {for (let i = 0; i < 40; i++) await new Promise(done => setImmediate(done));};
const click = (id: string, isTrusted = true) => clicks.get(id)!({isTrusted});
/** The page's own timers: 2 s asks for the state, 20 s checks again. */
const every = async (ms: number) => {timers.get(ms)!(); await settle();};
const sends = () => asked.filter(a => a.method === 'eth_sendTransaction'), calls = (path: string) => posts.filter(p => p.path === path).map(p => p.body);
const check = (tx: object = TX) => ({step: view.steps[0].id, ok: true, checks: [{name: 'Nonce', ok: true, detail: 'đúng'}], tx, digest: DIGEST, args: [], gasLimit: '1300001', gasEstimate: '1000000', gasFactor: '1.3', maxCostEth: '0.1'});
async function open(detail: object = {info: {rdns: METAMASK}, provider: {isMetaMask: true, request: async (a: {method: string; params?: unknown[]}) => {asked.push(a); return wallet[a.method](a.params);}}}) {
  document.body.innerHTML = ['stale', 'wallet', 'account', 'checking', 'halted', 'review', 'error', 'server', 'rpcs', 'status', 'verification'].map(id => `<p id="${id}"></p>`).join('') + '<table><tbody id="details"></tbody></table><table><tbody id="steps"></tbody></table><ul id="checks"></ul>'
    + ['sign', 'connect', 'recheck', 'reload'].map(id => `<button id="${id}"></button>`).join('');
  document.body.dataset.mode = 'LIVE'; document.body.dataset.boot = 'boot-1'; timers = new Map(); clicks = new Map(); vi.resetModules();
  for (const id of ['sign', 'connect', 'recheck', 'reload']) el(id).addEventListener = ((_: string, f: (event: unknown) => void) => {clicks.set(id, f);}) as never; // a synthetic click is never `isTrusted`
  await import('./v2DeployClient'); window.dispatchEvent(new CustomEvent('eip6963:announceProvider', {detail})); await settle();
}
beforeEach(() => {
  localStorage.clear(); posts = []; asked = [];
  view = {id: 's1', mode: 'LIVE', boot: 'boot-1', chainId: 11155111, chain: 'Sepolia', explorer: 'https://sepolia.etherscan.io', verification: {status: 'OK'}, values: {}, current: 0, rpcs: ['A', 'B'], standby: ['C'],
    steps: [{n: 1, id: 'create-project', title: 'Tạo dự án', role: 'creator', signer: FROM, call: 'ProjectRegistry.createProject', status: 'PENDING'}, {n: 2, id: 'deploy-nft', title: '', role: 'deployer', signer: '', call: '', status: 'PENDING'}]};
  server = {'/api/state': () => view, '/api/check': () => check(), '/api/arm': () => ({armed: true, armId: 'a1', tx: TX, check: check()}), '/api/sent': () => {view.steps[0].status = 'SENT'; return {};}, '/api/rejected': () => ({}), '/api/unknown': () => ({})};
  wallet = {eth_accounts: () => [FROM], eth_chainId: () => '0xaa36a7', eth_sendTransaction: () => HASH};
  vi.stubGlobal('fetch', async (path: string, init: {body: string}) => {
    const body = JSON.parse(init.body); posts.push({path, body});
    try {const value = structuredClone(await server[path](body)); return {ok: true, json: async () => value};} catch (cause) {return {ok: false, status: 400, json: async () => ({error: (cause as Error).message})};}
  });
  vi.stubGlobal('setInterval', (f: () => void, ms: number) => {timers.set(ms, f); return ms;});
});
afterEach(() => {vi.unstubAllGlobals();});

describe('what the wallet receives', () => {
  it('is the armed transaction, every field unchanged and nothing added', async () => {
    await open(); expect(sign().disabled).toBe(false); click('sign'); await settle();
    expect(sends()).toEqual([{method: 'eth_sendTransaction', params: [TX]}]); expect(Object.keys((sends()[0].params as object[])[0]).sort()).toEqual(Object.keys(TX).sort());
    expect(calls('/api/arm')).toEqual([{step: 'create-project', account: FROM, chainId: '0xaa36a7', digest: DIGEST, boot: 'boot-1'}]); expect(calls('/api/sent')).toEqual([PENDING]); expect(localStorage.getItem(KEY)).toBe('[]');
  });
  it('is asked once, however often the button is clicked', async () => {
    let answer!: (hash: string) => void; wallet.eth_sendTransaction = () => new Promise(done => {answer = done;}); await open();
    click('sign'); click('sign'); await settle(); click('sign'); await settle(); expect(sign().disabled).toBe(true); expect(calls('/api/arm')).toHaveLength(1); expect(sends()).toHaveLength(1);
    answer(HASH); await settle(); expect(sends()).toHaveLength(1); expect(calls('/api/sent')).toHaveLength(1);
  });
  it('is nothing after a click made by a script, or when the server did not arm', async () => {
    await open(); click('sign', false); await settle(); expect(calls('/api/arm')).toEqual([]);
    server['/api/arm'] = () => ({armed: false, check: {...check(), ok: false}}); click('sign'); await settle(); expect(calls('/api/arm')).toHaveLength(1); expect(sends()).toEqual([]);
  });
  for (const [what, change] of Object.entries({account: () => {wallet.eth_accounts = () => ['0x778e766f6A761914e1B5363108F4F2a3F732F008'];}, network: () => {wallet.eth_chainId = () => '0x1';}}))
    it(`is nothing when the ${what} of the wallet changed while the server was checking`, async () => {
      await open(); server['/api/arm'] = () => {change(); return {armed: true, armId: 'a1', tx: TX, check: check()};}; click('sign'); await settle();
      expect(sends()).toEqual([]); expect(calls('/api/rejected')).toEqual([{step: 'create-project', armId: 'a1', code: 'not-requested'}]); expect(el('error').textContent).toMatch(/vừa đổi/);
    });
  it('never comes from another wallet extension', async () => {await open({info: {rdns: 'com.other'}, provider: {isMetaMask: true, request: async () => [FROM]}}); expect(sign().disabled).toBe(true); expect(asked).toEqual([]);});
});

describe('what the page reports back', () => {
  it('calls it a rejection only for code 4001', async () => {
    wallet.eth_sendTransaction = () => {throw Object.assign(Error('User rejected'), {code: 4001});}; await open(); click('sign'); await settle();
    expect(calls('/api/rejected')).toEqual([{step: 'create-project', armId: 'a1', code: 4001}]); expect(calls('/api/unknown')).toEqual([]);
  });
  it('reports every other wallet error, and an answer without a hash, as unknown', async () => {
    for (const answer of [() => {throw Object.assign(Error('connection lost'), {code: -32000});}, () => {throw Error('no code');}, () => null, () => '0x12']) {
      posts = []; wallet.eth_sendTransaction = answer; await open(); click('sign'); await settle();
      expect(calls('/api/rejected')).toEqual([]); expect(calls('/api/unknown')).toHaveLength(1); expect(calls('/api/unknown')[0]).toMatchObject({step: 'create-project', armId: 'a1'});
    }
  });
  it('keeps the hash in the browser until the server has it, also after a reload, and stays locked meanwhile', async () => {
    const works = server['/api/sent']; server['/api/sent'] = () => {throw Error('disk full');}; await open(); click('sign'); await settle();
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual([PENDING]); expect(sign().disabled).toBe(true); expect(el('error').textContent).toMatch(/KHÔNG ký lại/); click('sign'); await settle(); expect(sends()).toHaveLength(1);
    server['/api/sent'] = works; posts = []; await open(); expect(calls('/api/sent')).toEqual([PENDING]); expect(localStorage.getItem(KEY)).toBe('[]'); expect(sends()).toHaveLength(1);
  });
});

describe('what the Owner sees', () => {
  const details = () => el('details').textContent;
  it('shows the target, the nonce and the hash of the data that will be signed', async () => {
    await open(); expect(details()).toContain(`Gửi tới${TO}`); expect(details()).toContain('Nonce89'); expect(details()).toContain(`Dữ liệu4 byte, keccak256 ${keccak256('0x12345678')}`);
    const {to: _, ...creation} = TX; server['/api/check'] = () => check(creation); click('recheck'); await settle(); expect(details()).toContain('Gửi tới(tạo contract mới)');
  });
  it('shows why the queue is locked', async () => {
    Object.assign(view, {halted: 'sai bytecode', review: {step: 'create-project', reason: 'trạng thái lạ', at: ''}}); await open();
    expect(el('halted').textContent).toBe('ĐÃ DỪNG: sai bytecode'); expect(el('review').textContent).toMatch(/^CẦN KIỂM: trạng thái lạ\. .*--recheck/); expect(el('rpcs').textContent).toBe('RPC đang dùng: A + B; dự phòng: C');
  });
  it('locks the button and offers a reload once the server was started again', async () => {
    await open(); expect(sign().disabled).toBe(false); expect(reload().hidden).toBe(true); view.boot = 'boot-2'; await every(2000);
    expect(sign().disabled).toBe(true); expect(reload().hidden).toBe(false); expect(el('stale').textContent).toMatch(/Tải lại trang/); const before = posts.length; click('sign'); await settle(); await every(20_000);
    expect(posts.slice(before).filter(p => p.path !== '/api/state')).toEqual([]); expect(sends()).toEqual([]);
  });
  it('sends the Owner to the wallet window first, offers the reload in case that window is gone, and still reports what it did', async () => {
    let answer!: (hash: string) => void; wallet.eth_sendTransaction = () => new Promise(done => {answer = done;}); await open(); click('sign'); await settle(); view.boot = 'boot-2'; await every(2000);
    expect(sign().disabled).toBe(true); expect(reload().hidden).toBe(false); expect(el('stale').textContent).toMatch(/MetaMask.*trước; không còn cửa sổ nào thì bấm "Tải lại trang"/); answer(HASH); await settle(); expect(calls('/api/sent')).toEqual([PENDING]); expect(reload().hidden).toBe(false);
  });
  it('locks while the server is silent and checks again when it is back', async () => {
    await open(); const state = server['/api/state']; server['/api/state'] = () => {throw Error('Server đang khởi động');}; await every(2000); expect(sign().disabled).toBe(true); expect(el('server').textContent).toMatch(/khởi động/);
    await every(20_000); expect(sign().disabled).toBe(true); const before = calls('/api/check').length; server['/api/state'] = state; await every(2000); expect(calls('/api/check').length).toBe(before + 1); expect(sign().disabled).toBe(false);
  });
  it('stays locked when a check that was already running answers after the server went silent', async () => {
    let answer!: (v: unknown) => void; await open(); server['/api/check'] = () => new Promise(done => {answer = done;}); click('recheck'); await settle();
    server['/api/state'] = () => {throw Error('Server đang khởi động');}; await every(2000); answer(check()); await settle(); expect(sign().disabled).toBe(true);
  });
  it('gives every request to the server a time limit', async () => {
    const limits: number[] = [], timeout = vi.spyOn(AbortSignal, 'timeout').mockImplementation(ms => {limits.push(ms); return new AbortController().signal;}); await open(); click('sign'); await settle(); timeout.mockRestore();
    expect(limits).toHaveLength(posts.length); expect(Math.max(...limits)).toBeLessThanOrEqual(120_000);
  });
});
