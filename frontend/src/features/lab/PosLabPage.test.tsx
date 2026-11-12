// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {Hex} from 'viem';
import * as hashes from './hashLab';
import * as adapters from './posLabUi';
import {createPosSimulation} from './posModel';
import {POS_VECTORS as REF} from './posModel.fixtures';
import {createPosWorkerRuntime} from './posLabWorkerRuntime';
import {PosLabPage} from './PosLabPage';
import {LabPage} from './LabPage';
import type {PosCommand, PosEvent} from './posLabUi';

/** Controlled queue + real runtime/model/protocol. Native Worker verified in Playwright. */
class LocalWorker {
  static instances: LocalWorker[] = [];
  onmessage: ((event: MessageEvent<PosEvent>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null; onmessageerror: (() => void) | null = null;
  commands: PosCommand[] = []; events: PosEvent[] = []; terminated = false; ignoreCommands = false; time = 0; sequence = 0;
  queue = new Map<number, {fn: () => void; at: number}>();
  runtime = createPosWorkerRuntime({now: () => this.time, schedule: (fn, delay) => {const id = ++this.sequence; this.queue.set(id, {fn, at: this.time + delay}); return id;},
    clear: id => this.queue.delete(id as number), post: event => this.deliver(event)});
  constructor(public url: URL, public options: WorkerOptions) {LocalWorker.instances.push(this);}
  postMessage(command: PosCommand) {this.commands.push(structuredClone(command)); if (!this.ignoreCommands) this.runtime.receive(structuredClone(command));}
  terminate() {this.terminated = true; this.runtime.dispose();}
  deliver(event: PosEvent) {this.events.push(structuredClone(event)); this.onmessage?.(new MessageEvent('message', {data: structuredClone(event)}));}
  flush(n: number) {for (let i = 0; i < n; i++) {const first = [...this.queue.entries()].sort((a, b) => a[1].at - b[1].at)[0];
    if (!first) throw Error('No Worker task'); this.queue.delete(first[0]); this.time = first[1].at; first[1].fn();}}
}
let root: Root; const fetch = vi.fn(), wallet = vi.fn();
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); LocalWorker.instances = [];
  vi.stubGlobal('Worker', LocalWorker); vi.stubGlobal('fetch', fetch); vi.stubGlobal('ethereum', {request: wallet});
  document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);
});
afterEach(async () => {await act(async () => root.unmount()); expect(fetch).not.toHaveBeenCalled(); expect(wallet).not.toHaveBeenCalled();
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.clearAllMocks(); vi.useRealTimers();});
const field = (label: string) => document.querySelector('[aria-label="' + label + '"]') as HTMLInputElement;
const button = (name: string) => [...document.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === name)!;
const click = async (name: string) => {await act(async () => button(name).click());};
const text = () => document.body.textContent ?? '';
const value = (id: string) => document.querySelector('[data-testid="' + id + '"]')?.textContent;
const worker = () => LocalWorker.instances.at(-1)!;
const mount = async () => {await act(async () => root.render(<PosLabPage/>));};
const tick = async (n = 1) => {await act(async () => worker().flush(n));};
function setInput(label: string, next: string) {
  const input = field(label); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, next);
  input.dispatchEvent(new Event('input', {bubbles: true}));
}
const change = async (label: string, next: string) => {await act(async () => setInput(label, next));};
const toggle = async (label: string) => {await act(async () => field(label).click());};
const single = async () => {await click('Chọn proposer · 1 round'); await tick(); expect(value('pos-state')).toBe('COMPLETED');};

describe('interactive PoS: real model, CRUD, charts and bounded Worker lifecycle', () => {
  it('renders exact snapshot/weights, intervals and education without automatic selection', async () => {
    await mount(); expect(LocalWorker.instances).toHaveLength(0); expect(value('pos-state')).toBe('IDLE');
    expect(value('pos-total-stake')).toBe('100'); expect(value('pos-snapshot-bytes')).toBe(REF.main.snapshot.bytes);
    expect(value('pos-snapshot-hash')).toBe(REF.main.snapshot.hash); expect(value('pos-interval-0')).toBe('[0, 10)');
    expect(value('pos-interval-1')).toBe('[10, 40)'); expect(value('pos-interval-2')).toBe('[40, 100)');
    expect(value('pos-weight-0')).toContain('10 / 100'); expect(text()).toContain('không quyết định proposer');
    expect(text()).toContain('không đáp ứng yêu cầu chống thao túng production'); expect(text()).toContain('Ethereum mainnet hiện dùng PoS');
    expect(value('pos-progress')).toBeUndefined(); expect(text()).toContain('Không triển khai proposer selection chính xác');
  });
  it('adds/edits/removes validators, preserves large raw stake and applies eligibility', async () => {
    await mount(); await click('Thêm validator'); expect(value('pos-validator-count')).toContain('6 / 128');
    await change('Validator 6 · ID', 'Alice'); await change('Validator 6 · Stake', '9007199254740993');
    expect(value('pos-total-stake')).toBe('9007199254741093'); expect(value('pos-weight-5')).toContain('9007199254740993');
    await toggle('Validator 6 · Eligible'); expect(value('pos-total-stake')).toBe('100'); expect(value('pos-weight-5')).toContain('0 / 100');
    await click('Xóa validator 6'); expect(value('pos-validator-count')).toContain('5 / 128');
    await click('Khôi phục validators'); expect(value('pos-snapshot-hash')).toBe(REF.main.snapshot.hash);
  });
  it('preserves concurrent edits in the same React batch and never auto-starts a job', async () => {
    await mount(); await act(async () => {setInput('Validator 1 · Stake', '11'); setInput('Validator 2 · ID', 'Bob'); setInput('Seed bytes32', adapters.POS_ALTERNATE_SEED);});
    expect(field('Validator 1 · Stake').value).toBe('11'); expect(field('Validator 2 · ID').value).toBe('Bob'); expect(field('Seed bytes32').value).toBe(adapters.POS_ALTERNATE_SEED);
    expect(value('pos-total-stake')).toBe('101'); expect(LocalWorker.instances).toHaveLength(0);
  });
  it('rejects duplicates/invalid stakes and keeps invalid form from reaching a Worker', async () => {
    await mount(); await change('Validator 2 · ID', 'A'); expect(value('pos-input-error')).toContain('bị trùng'); expect(field('Validator 2 · ID').getAttribute('aria-invalid')).toBe('true');
    expect(button('Start mô phỏng').disabled).toBe(true); await change('Validator 2 · ID', 'B');
    for (const invalid of ['-1', '1.5', '01', '1e3', '9'.repeat(79)]) {await change('Validator 1 · Stake', invalid); expect(value('pos-state')).toBe('INPUT ERROR'); expect(button('Chọn proposer · 1 round').disabled).toBe(true);}
    expect(LocalWorker.instances).toHaveLength(0);
  });
  it('rejects zero total and selects only the positive eligible validator when eligibility changes', async () => {
    await mount(); for (const i of [1, 2, 3]) await toggle(`Validator ${i} · Eligible`);
    expect(value('pos-input-error')).toContain('lớn hơn 0'); expect(button('Start mô phỏng').disabled).toBe(true);
    await toggle('Validator 5 · Eligible'); expect(value('pos-total-stake')).toBe('1000'); await single();
    expect(value('pos-proposer')).toBe('Excluded'); expect(value('pos-chosen-probability')).toContain('1000 / 1000');
    expect(value('pos-frequency-count-3')).toBe('0'); expect(value('pos-frequency-count-0')).toBe('0');
  });
  it('enforces the maximum validator count at the button and mutation boundary', async () => {
    const base = adapters.createPosForm(), validators = Array.from({length: 128}, (_, i) => ({id: 'v' + String(i).padStart(3, '0'), stake: String(i + 1), eligible: true}));
    vi.spyOn(adapters, 'createPosForm').mockImplementation(() => structuredClone({...base, validators}));
    await mount(); expect(value('pos-total-stake')).toBe(REF.maxCount.total); expect(value('pos-snapshot-hash')).toBe(REF.maxCount.snapshotHash);
    expect(button('Thêm validator').disabled).toBe(true); await click('Xóa validator 128'); expect(button('Thêm validator').disabled).toBe(false);
    await act(async () => {button('Thêm validator').click(); button('Thêm validator').click();});
    expect(value('pos-validator-count')).toContain('128 / 128'); expect(button('Thêm validator').disabled).toBe(true);
  });
  it('handles an empty list without division/selection and can restore the default snapshot', async () => {
    await mount(); for (let i = 0; i < 5; i++) await click('Xóa validator 1');
    expect(value('pos-state')).toBe('INPUT ERROR'); expect(value('pos-validator-count')).toContain('0 / 128'); expect(value('pos-total-stake')).toBeUndefined();
    await click('Khôi phục validators'); expect(value('pos-total-stake')).toBe('100'); expect(value('pos-state')).toBe('IDLE');
  });
  it('runs single selection in a module Worker, checks a real digest/ticket/interval and closes it', async () => {
    await mount(); await single(); const r = REF.main.rounds[0];
    expect(worker().options).toEqual({type: 'module'}); expect(worker().url.pathname).toContain('posLab.worker.ts');
    expect(value('pos-proposer')).toBe(r.proposerId); expect(value('pos-ticket')).toBe(r.ticket); expect(value('pos-current-hash')).toBe(r.hash);
    expect(value('pos-verification')).toContain('VALID'); expect(value('pos-processed')).toBe('1'); expect(value('pos-selected')).toBe('1');
    expect(worker().terminated).toBe(true); expect(worker().onmessage).toBeNull(); expect(worker().onerror).toBeNull(); expect(worker().queue.size).toBe(0);
    const e = worker().events.at(-1)!; expect('progress' in e && typeof e.progress.results[0].proposer!.stake).toBe('bigint');
  });
  it('replays the same seed exactly, switches to an independent second seed and resets it', async () => {
    await mount(); await single(); const first = value('pos-current-hash'); await click('Replay cùng seed'); await tick(); expect(value('pos-current-hash')).toBe(first);
    await click('Seed mẫu khác'); expect(value('pos-current-hash')).toBeUndefined(); await single(); expect(value('pos-current-hash')).toBe(REF.main.alternativeSeedRounds[0].hash);
    await click('Reset seed'); expect(field('Seed bytes32').value).toBe(REF.main.seed); await single(); expect(value('pos-current-hash')).toBe(first);
  });
  it('shows large bigint and a natural five-draw rejection without changing the model', async () => {
    await mount(); await click('Mẫu bigint'); expect(value('pos-total-stake')).toBe(REF.large.snapshot.total); await single();
    expect(value('pos-proposer')).toBe(REF.large.rounds[0].proposerId); expect(value('pos-proposer-stake')).toBe(REF.large.validators[REF.large.rounds[0].proposerIndex].stake);
    await click('Mẫu rejection sampling'); await single(); expect(value('pos-current-draws')).toBe('5'); expect(value('pos-current-hash')).toBe(REF.rejection.traceResult.hash);
    expect(value('pos-ticket')).toBe(REF.rejection.traceResult.ticket);
  });
  it('renders a distinct sampling-exhausted state with no fake proposer or undefined observed share', async () => {
    const original = hashes.sha256Hex; vi.spyOn(hashes, 'sha256Hex').mockImplementation(bytes => bytes instanceof Uint8Array && bytes.length === 102 ? ('0x' + 'ff'.repeat(32)) as Hex : original(bytes));
    await mount(); await click('Mẫu rejection sampling'); await click('Chọn proposer · 1 round'); await tick();
    expect(value('pos-state')).toBe('SAMPLING EXHAUSTED'); expect(value('pos-sampling-exhausted')).toContain('Không có proposer'); expect(value('pos-proposer')).toBeUndefined();
    expect(value('pos-selected')).toBe('0'); expect(value('pos-exhausted')).toBe('1'); expect(value('pos-processed')).toBe('1');
    expect(value('pos-observed-0')).toBe('Chưa có selection'); expect(value('pos-frequency-count-0')).toBe('0'); expect(value('pos-total-draws')).toBe('128');
  });
  it('completes and replays 1024 real model rounds while rendering at most ten history rows', async () => {
    await mount(); await click('Mẫu 1.024 rounds'); await click('Start mô phỏng'); await tick(256);
    expect(value('pos-state')).toBe('COMPLETED'); expect(value('pos-processed')).toBe('1024'); expect(value('pos-selected')).toBe('1024'); expect(value('pos-next-round')).toBe('1024');
    for (const [i, id] of ['A', 'B', 'C', 'Zero', 'Excluded'].entries()) expect(value('pos-frequency-count-' + i)).toBe(String(REF.main.simulation1024.tallies[id as keyof typeof REF.main.simulation1024.tallies]));
    expect(value('pos-observed-0')).toBe('107 / 1024'); expect(document.querySelectorAll('[data-testid="pos-history-row"]')).toHaveLength(10);
    await click('Trang cuối'); expect(document.querySelectorAll('[data-testid="pos-history-row"]')).toHaveLength(4); expect(text()).toContain('Trang 103 / 103');
    await click('Trang đầu'); expect(document.querySelectorAll('[data-testid="pos-history-row"]')[0].textContent).toContain('0');
    await click('Replay cùng seed'); await tick(256); expect(value('pos-frequency-count-0')).toBe('107'); expect(value('pos-frequency-count-1')).toBe('349');
  }, 15000);
  it('pauses/resumes exactly one Worker and acknowledges final Cancel counters', async () => {
    await mount(); await click('Mẫu 1.024 rounds'); await click('Start mô phỏng'); await tick(2); await click('Pause');
    expect(value('pos-state')).toBe('PAUSED'); expect(value('pos-processed')).toBe('8'); expect(worker().queue.size).toBe(0); expect(worker().terminated).toBe(false);
    await click('Resume'); await tick(); await click('Pause'); expect(value('pos-processed')).toBe('12'); expect(LocalWorker.instances).toHaveLength(1);
    await click('Cancel'); expect(value('pos-state')).toBe('CANCELLED'); expect(value('pos-counter-certainty')).toContain('được xác nhận'); expect(worker().terminated).toBe(true);
    expect(value('pos-processed')).toBe('12'); expect(worker().queue.size).toBe(0);
  });
  it('hard-cancels a silent Worker, labels every statistics group as last reported and cleans timers/listeners', async () => {
    vi.useFakeTimers(); await mount(); await click('Mẫu 1.024 rounds'); await click('Start mô phỏng'); await tick(13);
    const old = worker(), late = old.onmessage!, reported = value('pos-processed'), stale = old.events.at(-1)!; old.ignoreCommands = true;
    await click('Cancel'); await act(async () => {vi.advanceTimersByTime(501);});
    expect(value('pos-state')).toBe('CANCELLED'); expect(value('pos-counter-certainty')).toContain('chưa xác nhận số rounds cuối cùng'); expect(value('pos-processed')).toBe(reported);
    for (const label of ['Rounds đã xử lý', 'Rounds có proposer', 'Sampling exhausted rounds', 'Budget còn lại', 'Tổng draws', 'Observed so với theoretical', 'Lịch sử rounds']) expect(text()).toContain(label + ' · báo cáo gần nhất');
    expect(old.terminated).toBe(true); expect(old.onmessage).toBeNull(); expect(old.onmessageerror).toBeNull(); expect(old.queue.size).toBe(0); expect(vi.getTimerCount()).toBe(0);
    await act(async () => late(new MessageEvent('message', {data: stale}))); expect(value('pos-state')).toBe('CANCELLED'); expect(value('pos-processed')).toBe(reported);
  });
  it('preserves a confirmed terminal snapshot when completion races with Cancel', async () => {
    vi.useFakeTimers(); await mount(); await click('Chọn proposer · 1 round'); const w = worker(); w.ignoreCommands = true;
    await click('Cancel'); await tick(); expect(value('pos-state')).toBe('CANCELLED'); expect(value('pos-processed')).toBe('1');
    expect(value('pos-counter-certainty')).toContain('Job hoàn tất đồng thời'); expect(value('pos-counter-certainty')).not.toContain('báo cáo gần nhất');
    expect(value('pos-proposer')).toBe(REF.main.rounds[0].proposerId); expect(w.terminated).toBe(true); expect(vi.getTimerCount()).toBe(0);
  });
  it.each([['Seed bytes32', adapters.POS_ALTERNATE_SEED], ['Validator 1 · ID', 'Alice'], ['Validator 1 · Stake', '11'], ['Start round', '1'], ['Số rounds', '32']])(
    'invalidates a live job on %s edit and rejects captured late callbacks after restart', async (label, next) => {
      await mount(); await click('Mẫu 1.024 rounds'); await click('Start mô phỏng'); const old = worker(), late = old.onmessage!; await change(label, next);
      expect(old.terminated).toBe(true); expect(value('pos-progress')).toBeUndefined(); expect(value('pos-state')).toBe('IDLE');
      await click('Start mô phỏng'); const id = old.commands[0].jobId;
      await act(async () => late(new MessageEvent('message', {data: {type: 'WORKER_ERROR', jobId: id}})));
      expect(value('pos-state')).toBe('RUNNING'); expect(worker().commands[0].jobId).not.toBe(id); expect(value('pos-processed')).toBe('0');
    });
  it('invalidates on eligibility/add/remove/reset, never mixes snapshots and preserves later edits', async () => {
    await mount(); await click('Mẫu 1.024 rounds'); await click('Start mô phỏng'); const first = worker(); await toggle('Validator 1 · Eligible');
    expect(first.terminated).toBe(true); expect(value('pos-total-stake')).toBe('90'); await click('Start mô phỏng'); const second = worker(); await click('Thêm validator'); expect(second.terminated).toBe(true);
    await click('Start mô phỏng'); const third = worker(); await click('Xóa validator 6'); expect(third.terminated).toBe(true);
    await click('Start mô phỏng'); const fourth = worker(); await click('Reset'); expect(fourth.terminated).toBe(true); expect(value('pos-state')).toBe('IDLE'); expect(value('pos-snapshot-hash')).toBe(REF.main.snapshot.hash);
  });
  it.each(['onerror', 'onmessageerror'])('handles %s with cleanup and permits retry', async kind => {
    await mount(); await click('Start mô phỏng'); const w = worker(); await act(async () => {if (kind === 'onerror') w.onerror?.(new ErrorEvent('error', {cancelable: true})); else w.onmessageerror?.();});
    expect(value('pos-state')).toBe('WORKER ERROR'); expect(w.terminated).toBe(true); expect(value('pos-progress')).toBeUndefined(); await single();
  });
  it('handles constructor/postMessage failures and a silent start without main-thread fallback', async () => {
    await mount(); vi.stubGlobal('Worker', undefined); await click('Start mô phỏng'); expect(value('pos-state')).toBe('WORKER ERROR'); expect(value('pos-proposer')).toBeUndefined();
    vi.stubGlobal('Worker', LocalWorker); vi.spyOn(LocalWorker.prototype, 'postMessage').mockImplementationOnce(() => {throw Error('Cannot clone');});
    await click('Start mô phỏng'); expect(worker().terminated).toBe(true); expect(value('pos-state')).toBe('WORKER ERROR');
    vi.useFakeTimers(); vi.spyOn(LocalWorker.prototype, 'postMessage').mockImplementationOnce(() => {}); await click('Start mô phỏng');
    await act(async () => {vi.advanceTimersByTime(4001);}); expect(value('pos-state')).toBe('WORKER ERROR'); expect(worker().terminated).toBe(true); expect(vi.getTimerCount()).toBe(0);
  });
  it('ignores unrelated job IDs and rejects a forged proposer/digest from the current Worker', async () => {
    await mount(); await click('Start mô phỏng'); const w = worker(), id = w.commands[0].jobId;
    await act(async () => w.deliver({type: 'WORKER_ERROR', jobId: id + 1})); expect(value('pos-state')).toBe('RUNNING');
    const job = createPosSimulation({...adapters.createPosForm(), roundCount: '64'}), p: any = structuredClone(job.step(4).progress); p.results[0].proposer.id = 'invented';
    await act(async () => w.deliver({type: 'PROGRESS', jobId: id, progress: p})); expect(value('pos-state')).toBe('WORKER ERROR'); expect(value('pos-verification')).toBeUndefined(); expect(w.terminated).toBe(true);
  });
  it.each(['RUNNING', 'PAUSED'])('cleans up an owned %s job on unmount and captured callbacks cannot update it', async state => {
    await mount(); await click('Mẫu 1.024 rounds'); await click('Start mô phỏng'); if (state === 'PAUSED') await click('Pause');
    const w = worker(), late = w.onmessage!; await act(async () => root.render(<p>Đã rời PoS Lab</p>));
    expect(w.terminated).toBe(true); expect(w.queue.size).toBe(0); expect(w.onmessage).toBeNull();
    await act(async () => late(new MessageEvent('message', {data: {type: 'WORKER_ERROR', jobId: w.commands[0].jobId}}))); expect(text()).toBe('Đã rời PoS Lab');
  });
  it.each([['Seed bytes32', 'bad'], ['Start round', '-1'], ['Số rounds', '1025']])('shows accessible validation for invalid %s', async (label, next) => {
    await mount(); await change(label, next); expect(value('pos-state')).toBe('INPUT ERROR'); expect(field(label).getAttribute('aria-invalid')).toBe('true'); expect(LocalWorker.instances).toHaveLength(0);
  });
  it('preserves uint64 max without rounding/wrap and treats validator text as text', async () => {
    await mount(); await change('Số rounds', '1'); await change('Start round', '18446744073709551615'); await single();
    expect(value('pos-current-round')).toBe('18446744073709551615'); expect(value('pos-next-round')).toBe('Hết miền uint64');
    await change('Validator 1 · ID', '<img src=x onerror=alert(1)> PRIVATE-POS-INPUT'); expect(document.querySelector('.pos-lab img')).toBeNull(); expect(value('pos-proposer')).toBeUndefined();
    await click('Reset'); expect(value('pos-state')).toBe('IDLE');
  });
  it('keeps all six labs reachable, preserves Hash default/fallback and cleans up on navigation', async () => {
    await act(async () => root.render(<MemoryRouter initialEntries={['/lab?tool=pos']}><LabPage/></MemoryRouter>));
    await click('Start mô phỏng'); const old = worker();
    for (const [name, heading] of [['Hash Commitment', 'Hash Lab'], ['Merkle Tree', 'Merkle Tree Lab'], ['Signature / EIP-712', 'Signature / EIP-712 Lab'],
      ['EVM Transaction', 'EVM Transaction Lab'], ['PoW Simulation', 'Proof of Work Lab'], ['PoS Simulation', 'Proof of Stake Lab']]) {
      const link = [...document.querySelectorAll('a')].find(a => a.textContent === name)!; await act(async () => link.click());
      expect(document.querySelector('h1')?.textContent).toContain(heading); expect(link.getAttribute('aria-current')).toBe('page');
    }
    expect(old.terminated).toBe(true); expect(value('pos-state')).toBe('IDLE');
    await act(async () => root.render(<MemoryRouter key="fallback" initialEntries={['/lab?tool=unknown']}><LabPage/></MemoryRouter>));
    expect(document.querySelector('h1')?.textContent).toContain('Hash Lab');
  });
});
