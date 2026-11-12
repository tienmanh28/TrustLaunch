// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {PowLabPage} from './PowLabPage';
import {LabPage} from './LabPage';
import {createPowWorkerRuntime} from './powLabWorkerRuntime';
import {POW_VECTORS as REF} from './powModel.fixtures';
import type {PowCommand, PowEvent} from './powLabUi';

/** Controlled task queue, real scheduler/model/protocol; browser suite uses native Workers. */
class LocalWorker {
  static instances: LocalWorker[] = [];
  onmessage: ((event: MessageEvent<PowEvent>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null; onmessageerror: (() => void) | null = null;
  commands: PowCommand[] = []; events: PowEvent[] = []; terminated = false; ignoreCommands = false; time = 0; sequence = 0;
  queue = new Map<number, {fn: () => void; at: number}>();
  runtime = createPowWorkerRuntime({now: () => this.time, schedule: (fn, delay) => {const id = ++this.sequence; this.queue.set(id, {fn, at: this.time + delay}); return id;},
    clear: id => this.queue.delete(id as number), post: event => this.deliver(event)});
  constructor(public url: URL, public options: WorkerOptions) {LocalWorker.instances.push(this);}
  postMessage(command: PowCommand) {this.commands.push(structuredClone(command)); if (!this.ignoreCommands) this.runtime.receive(structuredClone(command));}
  terminate() {this.terminated = true; this.runtime.dispose();}
  deliver(event: PowEvent) {this.events.push(structuredClone(event)); this.onmessage?.(new MessageEvent('message', {data: structuredClone(event)}));}
  flush(count: number) {for (let i = 0; i < count; i++) {const next = [...this.queue.entries()].sort((a, b) => a[1].at - b[1].at)[0];
    if (!next) throw Error('No Worker task'); this.queue.delete(next[0]); this.time = next[1].at; next[1].fn();}}
}
let root: Root; const fetch = vi.fn(), wallet = vi.fn(), clipboard = vi.fn();
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); LocalWorker.instances = [];
  vi.stubGlobal('Worker', LocalWorker); vi.stubGlobal('fetch', fetch); vi.stubGlobal('ethereum', {request: wallet});
  Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: clipboard.mockResolvedValue(undefined)}});
  document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);
});
afterEach(async () => {await act(async () => root.unmount()); expect(fetch).not.toHaveBeenCalled(); expect(wallet).not.toHaveBeenCalled();
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.clearAllMocks(); vi.useRealTimers();});
const field = (label: string) => document.querySelector('[aria-label="' + label + '"]') as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const button = (name: string) => [...document.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === name)!;
const click = async (name: string) => {await act(async () => button(name).click());};
const text = () => document.body.textContent ?? '';
const value = (id: string) => document.querySelector('[data-testid="' + id + '"]')?.textContent;
const worker = () => LocalWorker.instances.at(-1)!;
const tick = async (n: number) => {await act(async () => worker().flush(n));};
const mount = async () => {await act(async () => root.render(<PowLabPage/>));};
async function change(label: string, value: string) {
  await act(async () => {const input = field(label), proto = input instanceof HTMLSelectElement ? HTMLSelectElement.prototype
    : input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input', {bubbles: true}));});
}
const find = async () => {await click('Start tìm nonce'); await tick(2); expect(value('pow-state')).toBe('FOUND');};
describe('interactive PoW UI, real model behind a controlled module Worker', () => {
  it('renders exact header/target/probability with no automatic search or Worker', async () => {
    await mount(); expect(LocalWorker.instances).toHaveLength(0); expect(value('pow-state')).toBe('IDLE');
    expect(value('pow-header-bytes')).toBe(REF.main.first.headerHex); expect(value('pow-preview-hash')).toBe(REF.main.first.hash);
    expect(value('pow-target')).toBe(REF.difficulty[7].targetHex); expect(value('pow-probability')).toContain('1 / 256');
    expect(text()).toContain('Ethereum mainnet hiện dùng PoS'); expect(text()).toContain('131 bytes');
  });
  it('changes difficulty and finds the deterministic low-difficulty solution', async () => {
    await mount(); await change('Difficulty bits', '1'); expect(value('pow-target')).toBe(REF.difficulty[0].targetHex);
    expect(value('pow-probability')).toContain('1 / 2,'); await click('Start tìm nonce'); await tick(1);
    expect(value('pow-state')).toBe('FOUND'); expect(value('pow-solution-nonce')).toBe('3'); expect(value('pow-attempts')).toBe('4');
    expect(value('pow-solution-hash')).toBe(REF.easy.solutions[0].hash);
  });
  it('starts only in a module Worker, verifies FOUND, copies exact values and rechecks the proof', async () => {
    await mount(); await find(); expect(worker().options).toEqual({type: 'module'}); expect(worker().url.pathname).toContain('powLab.worker.ts');
    expect(worker().terminated).toBe(true); expect(value('pow-solution-hash')).toBe(REF.main.solution.hash); expect(value('pow-attempts')).toBe('377');
    for (const [label, expected] of [['Solution nonce', '376'], ['Solution hash', REF.main.solution.hash], ['Target · uint256 hex', REF.difficulty[7].targetHex]]) {
      await click('Sao chép ' + label); expect(clipboard).toHaveBeenCalledWith(expected);
    }
    await click('Xác minh lại nghiệm gốc'); expect(value('pow-reverified')).toContain('VALID');
  });
  it('renders EXHAUSTED without fake success and can explicitly start a new job', async () => {
    await mount(); await click('Mẫu EXHAUSTED'); await click('Start tìm nonce'); await tick(2);
    expect(value('pow-state')).toBe('EXHAUSTED'); expect(value('pow-attempts')).toBe('376'); expect(value('pow-next-nonce')).toBe('376');
    expect(value('pow-found')).toBeUndefined(); expect(worker().terminated).toBe(true);
    await click('Start tìm nonce'); expect(value('pow-attempts')).toBe('0'); expect(value('pow-current-hash')).toBeUndefined();
  });
  it('pauses/resumes the same cursor and budget without constructing a second Worker', async () => {
    await mount(); await click('Mẫu Pause / Cancel'); await click('Start tìm nonce'); await tick(1); await click('Pause');
    expect(value('pow-state')).toBe('PAUSED'); expect(value('pow-attempts')).toBe('256'); expect(worker().queue.size).toBe(0);
    expect(worker().terminated).toBe(false); await click('Resume'); await tick(1); await click('Pause');
    expect(value('pow-attempts')).toBe('512'); expect(value('pow-next-nonce')).toBe('512'); expect(LocalWorker.instances).toHaveLength(1);
  });
  it.each(['RUNNING', 'PAUSED'])('cancels a %s job and gives the next job a different ID', async state => {
    await mount(); await click('Mẫu Pause / Cancel'); await click('Start tìm nonce'); await tick(1);
    if (state === 'PAUSED') await click('Pause');
    const old = worker(); await click('Cancel'); expect(value('pow-state')).toBe('CANCELLED'); expect(value('pow-attempts')).toBe('256'); expect(old.terminated).toBe(true);
    expect(value('pow-counter-certainty')).toContain('số attempts đã được xác nhận'); expect(text()).not.toContain('Attempts báo cáo gần nhất:');
    await click('Start tìm nonce'); expect(value('pow-attempts')).toBe('0'); expect(worker().commands[0].jobId).not.toBe(old.commands[0].jobId);
    await act(async () => old.deliver({type: 'WORKER_ERROR', jobId: old.commands[0].jobId})); expect(value('pow-state')).toBe('RUNNING');
  });
  it('resets and rejects late replies/errors from the terminated job', async () => {
    await mount(); await click('Mẫu Pause / Cancel'); await click('Start tìm nonce'); const old = worker(); await click('Reset mẫu');
    expect(value('pow-state')).toBe('IDLE'); expect(old.terminated).toBe(true); expect(value('pow-attempts')).toBeUndefined();
    await act(async () => {old.deliver({type: 'WORKER_ERROR', jobId: old.commands[0].jobId}); old.onerror?.(new ErrorEvent('error', {cancelable: true}));});
    expect(value('pow-state')).toBe('IDLE'); expect(field('Difficulty bits').value).toBe('8');
  });
  it.each([['Payload UTF-8', 'different'], ['Previous hash', '0x' + '11'.repeat(32)], ['Block height', '2'], ['Start nonce', '10'], ['Attempt budget', '4000'], ['Difficulty bits', '1']])('invalidates the active job when %s changes', async (label, next) => {
    await mount(); await click('Mẫu Pause / Cancel'); await click('Start tìm nonce'); const old = worker(); await change(label, next);
    expect(old.terminated).toBe(true); expect(value('pow-state')).toBe('IDLE'); expect(value('pow-current-hash')).toBeUndefined();
    await act(async () => old.deliver({type: 'WORKER_ERROR', jobId: old.commands[0].jobId})); expect(value('pow-state')).toBe('IDLE');
  });
  it('tampering can create another valid candidate while the original claim no longer matches', async () => {
    await mount(); await find(); await click('Target uint256 tối đa'); await click('Xác minh dữ liệu đã sửa');
    expect(value('pow-original-match')).toContain('ORIGINAL PROOF MISMATCH'); expect(value('pow-recomputed-valid')).toContain('RECOMPUTED POW VALID');
    expect(text()).toContain('0x71d3a5023777d38c1f797c4e37cb9be85d28da81e3aff84634dfce2707b49d04');
    expect(LocalWorker.instances).toHaveLength(1); expect(value('pow-attempts')).toBe('377');
    await click('Khôi phục proof gốc'); expect(value('pow-tamper-result')).toBeUndefined(); await click('Xác minh dữ liệu đã sửa');
    expect(value('pow-original-match')).toContain('ORIGINAL PROOF MATCH'); await change('Target thử sửa', '0');
    expect(value('pow-tamper-result')).toBeUndefined(); await click('Xác minh dữ liệu đã sửa'); expect(value('pow-tamper-error')).toContain('INPUT ERROR');
    expect(field('Target thử sửa').getAttribute('aria-invalid')).toBe('true');
    await change('Target thử sửa', REF.main.template.target); await change('Nonce thử sửa', '-1'); await click('Xác minh dữ liệu đã sửa');
    expect(value('pow-tamper-error')).toContain('INPUT ERROR'); expect(field('Nonce thử sửa').getAttribute('aria-invalid')).toBe('true');
  });
  it.each(['Đổi nonce', 'Đổi previous hash', 'Đổi payload hash'])('checks %s without searching or reusing a comparison after another edit', async name => {
    await mount(); await find(); await click(name); await click('Xác minh dữ liệu đã sửa'); expect(value('pow-original-match')).toContain('MISMATCH');
    expect(LocalWorker.instances).toHaveLength(1); await change('Nonce thử sửa', '400'); expect(value('pow-tamper-result')).toBeUndefined();
  });
  it.each([['Previous hash', 'bad'], ['Block height', '-1'], ['Start nonce', '18446744073709551616'], ['Attempt budget', '100001'], ['Payload UTF-8', '🚀'.repeat(257)]])('renders INPUT ERROR and never starts invalid %s', async (label, next) => {
    await mount(); await change(label, next); expect(value('pow-state')).toBe('INPUT ERROR'); expect(value('pow-input-error')).toContain('INPUT ERROR');
    expect(button('Start tìm nonce').disabled).toBe(true); expect(LocalWorker.instances).toHaveLength(0);
  });
  it('preserves uint64 max and reports nonce-space exhaustion without wrapping', async () => {
    await mount(); await change('Start nonce', '18446744073709551615'); await change('Attempt budget', '1'); await click('Start tìm nonce'); await tick(1);
    expect(value('pow-state')).toBe('EXHAUSTED'); expect(value('pow-current-nonce')).toBe('18446744073709551615'); expect(value('pow-next-nonce')).toBe('Hết miền uint64');
  });
  it.each(['onerror', 'onmessageerror'])('cleans up %s and permits a retry', async event => {
    await mount(); await click('Start tìm nonce'); const old = worker();
    await act(async () => {if (event === 'onerror') old.onerror?.(new ErrorEvent('error', {cancelable: true})); else old.onmessageerror?.();});
    expect(value('pow-state')).toBe('WORKER ERROR'); expect(old.terminated).toBe(true); expect(value('pow-found')).toBeUndefined();
    await click('Start tìm nonce'); await tick(2); expect(value('pow-state')).toBe('FOUND');
  });
  it('handles Worker unavailability without falling back to search on the UI thread', async () => {
    await mount(); vi.stubGlobal('Worker', undefined); await click('Start tìm nonce'); expect(value('pow-state')).toBe('WORKER ERROR'); expect(value('pow-found')).toBeUndefined();
  });
  it('ignores other job IDs and rejects a fabricated FOUND from the current job', async () => {
    await mount(); await click('Start tìm nonce'); const w = worker(), id = w.commands[0].jobId;
    await act(async () => w.deliver({type: 'WORKER_ERROR', jobId: id + 1})); expect(value('pow-state')).toBe('RUNNING');
    await act(async () => w.deliver({type: 'FOUND', jobId: id, progress: {status: 'found', startNonce: 0n, nextNonce: 1n, attempts: 1, remainingAttempts: 4095,
      lastAttempt: {nonce: 0n, hash: REF.main.first.hash}, solution: {nonce: 0n, hash: REF.main.first.hash}, exhaustionReason: null}}));
    expect(value('pow-state')).toBe('WORKER ERROR'); expect(value('pow-found')).toBeUndefined(); expect(w.terminated).toBe(true);
  });
  it('terminates a silent Worker and hard-cancels one that ignores Cancel, with honest last-report counts', async () => {
    vi.useFakeTimers(); await mount(); await click('Mẫu Pause / Cancel'); await click('Start tìm nonce'); await tick(13);
    const old = worker(), stale = old.events.at(-1)!, reportedAttempts = value('pow-attempts'); old.ignoreCommands = true;
    await click('Cancel'); await act(async () => {vi.advanceTimersByTime(501);}); expect(value('pow-state')).toBe('CANCELLED'); expect(old.terminated).toBe(true);
    expect(value('pow-counter-certainty')).toContain('chưa xác nhận tổng attempts cuối cùng'); expect(text()).toContain('Attempts báo cáo gần nhất:');
    expect(text()).toContain('Budget còn lại theo báo cáo'); expect(text()).toContain('Nonce kế tiếp theo báo cáo');
    expect(text()).not.toContain('Nonce kế tiếp chưa thử'); expect(text()).not.toContain('Current nonce · lần thử cuối');
    expect(value('pow-attempts')).toBe(reportedAttempts); expect(old.queue.size).toBe(0); expect(vi.getTimerCount()).toBe(0);
    await act(async () => {old.deliver(stale); old.deliver({type: 'WORKER_ERROR', jobId: old.commands[0].jobId});});
    expect(value('pow-state')).toBe('CANCELLED'); expect(value('pow-attempts')).toBe(reportedAttempts);
    await click('Start tìm nonce'); await act(async () => {vi.advanceTimersByTime(4001);}); expect(value('pow-state')).toBe('WORKER ERROR'); expect(worker().terminated).toBe(true);
  });
  it.each(['RUNNING', 'PAUSED'])('terminates an owned %s Worker on unmount', async state => {
    await mount(); await click('Mẫu Pause / Cancel'); await click('Start tìm nonce'); if (state === 'PAUSED') await click('Pause');
    const old = worker(); await act(async () => root.render(<p>Đã rời PoW Lab</p>)); expect(old.terminated).toBe(true); expect(old.queue.size).toBe(0);
    await act(async () => old.deliver({type: 'WORKER_ERROR', jobId: old.commands[0].jobId})); expect(text()).toBe('Đã rời PoW Lab');
  });
  it('renders payload as text and handles clipboard rejection without losing focus', async () => {
    await mount(); await change('Payload UTF-8', '<img src=x onerror=alert(1)> PRIVATE-POW-INPUT');
    expect(document.querySelector('.pow-lab img')).toBeNull(); await click('Reset mẫu'); await find();
    clipboard.mockRejectedValueOnce(Error('Denied')); const copy = button('Sao chép Solution hash'); copy.focus(); await click('Sao chép Solution hash');
    expect(text()).toContain('sao chép thủ công'); expect(document.activeElement).toBe(copy);
  });
  it('keeps all five labs reachable and cleans up the Worker when navigating', async () => {
    await act(async () => root.render(<MemoryRouter initialEntries={['/lab?tool=pow']}><LabPage/></MemoryRouter>));
    await click('Mẫu Pause / Cancel'); await click('Start tìm nonce'); const old = worker();
    for (const [name, heading] of [['Hash Commitment', 'Hash Lab'], ['Merkle Tree', 'Merkle Tree Lab'], ['Signature / EIP-712', 'Signature / EIP-712 Lab'], ['EVM Transaction', 'EVM Transaction Lab'], ['PoW Simulation', 'Proof of Work Lab']]) {
      const link = [...document.querySelectorAll('a')].find(a => a.textContent === name)!;
      await act(async () => link.click()); expect(document.querySelector('h1')?.textContent).toContain(heading);
    }
    expect(old.terminated).toBe(true); expect(value('pow-state')).toBe('IDLE');
  });
});
