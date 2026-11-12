// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {MerkleLabPage} from './MerkleLabPage';
import {LabPage} from './LabPage';
import {processMerkleJob, type MerkleJob, type MerkleReply} from './merkleLabUi';

const ROOT = '0xb22c0efd0d3e042bd140fbbad6f313b2cedbcc1b3b30abab7b96cddefb4b806d';
class LocalWorker {
  static instances: LocalWorker[] = [];
  static automatic = true;
  onmessage: ((event: MessageEvent<MerkleReply>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  onmessageerror: (() => void) | null = null;
  job!: MerkleJob; terminated = false;
  constructor(public url: URL, public options: WorkerOptions) {LocalWorker.instances.push(this);}
  postMessage(job: MerkleJob) {
    this.job = structuredClone(job);
    if (LocalWorker.automatic) queueMicrotask(() => {if (!this.terminated) this.deliver();});
  }
  terminate() {this.terminated = true;}
  deliver() {this.onmessage?.(new MessageEvent('message', {data: processMerkleJob(this.job)}));}
}
let root: Root;
const wallet = vi.fn(), fetch = vi.fn(), clipboard = vi.fn();
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  LocalWorker.instances = []; LocalWorker.automatic = true;
  vi.stubGlobal('Worker', LocalWorker); vi.stubGlobal('ethereum', {request: wallet}); vi.stubGlobal('fetch', fetch);
  Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: clipboard.mockResolvedValue(undefined)}});
  document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);
});
afterEach(async () => {
  await act(async () => root.unmount()); expect(wallet).not.toHaveBeenCalled(); expect(fetch).not.toHaveBeenCalled();
  vi.unstubAllGlobals(); vi.restoreAllMocks(); wallet.mockReset(); fetch.mockReset(); clipboard.mockReset();
});
const button = (name: string) => {
  const found = [...document.querySelectorAll('button')].find(b => b.textContent?.trim() === name);
  if (!found) throw Error('Missing button: ' + name); return found;
};
const click = async (name: string) => {await act(async () => {button(name).click();});};
const field = (label: string) => {
  const found = document.querySelector('[aria-label="' + label + '"]') as HTMLInputElement | HTMLTextAreaElement | null;
  if (!found) throw Error('Missing field: ' + label); return found;
};
async function change(input: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  await act(async () => {
    const prototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype
      : input instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input', {bubbles: true}));
  });
}
const leaf = (index: number) => document.getElementById('mk-leaf-' + index) as HTMLTextAreaElement;
const pinned = () => document.querySelector('[data-testid="merkle-committed-root"]')?.textContent;
const result = () => document.querySelector('[data-testid="merkle-result"] strong')?.textContent;
const mount = async () => {await act(async () => root.render(<MerkleLabPage/>));};

describe('interactive Merkle workflow with the real model in a controlled local Worker', () => {
  it('starts without computing, explains limits and keeps input local', async () => {
    await mount(); expect(document.querySelector('h1')?.textContent).toBe('Merkle Tree Lab');
    expect(leaf(0).value).toBe('a'); expect(pinned()).toBeUndefined(); expect(LocalWorker.instances).toHaveLength(0);
    expect(document.body.textContent).toContain('[A,B,C]'); expect(document.body.textContent).toContain('OpenZeppelin');
  });
  it('builds, visualizes, verifies and copies the pinned root', async () => {
    await mount(); await click('Tạo cây và proof'); expect(pinned()).toBe(ROOT);
    expect(document.querySelectorAll('[data-testid="merkle-proof-path"] li')).toHaveLength(2);
    await click('Xác minh proof'); expect(result()).toBe('VALID');
    await click('Sao chép root'); expect(clipboard).toHaveBeenCalledWith(ROOT); expect(button('Đã sao chép')).toBeTruthy();
    expect(LocalWorker.instances.every(w => w.terminated)).toBe(true);
    expect(LocalWorker.instances[0].options.type).toBe('module');
  });
  it.each(['Sửa leaf mẫu', 'Sửa sibling mẫu', 'Dùng root khác', 'Dùng index khác'])('makes %s INVALID without a new commitment', async tamper => {
    await mount(); await click('Tạo cây và proof'); await click('Xác minh proof'); expect(result()).toBe('VALID');
    await click(tamper); expect(result()).toBeUndefined(); expect(pinned()).toBe(ROOT);
    await click('Xác minh proof'); expect(result()).toBe('INVALID'); expect(pinned()).toBe(ROOT);
    await click('Khôi phục proof gốc'); await click('Xác minh proof'); expect(result()).toBe('VALID');
  });
  it('distinguishes malformed input from a well-formatted invalid proof', async () => {
    await mount(); await click('Tạo cây và proof'); await change(field('Expected root'), '0x12');
    await click('Xác minh proof'); expect(result()).toBe('INPUT ERROR — Kiểm tra định dạng');
    expect(field('Expected root').getAttribute('aria-invalid')).toBe('true'); expect(pinned()).toBe(ROOT);
    await click('Khôi phục proof gốc'); await change(field('Sibling tầng 0'), 'bad');
    await click('Xác minh proof'); expect(result()).toContain('INPUT ERROR');
    await click('Khôi phục proof gốc'); await change(field('Index dùng để xác minh'), '99');
    await click('Xác minh proof'); expect(result()).toContain('INPUT ERROR');
  });
  it('enforces the byte limit before starting work', async () => {
    await mount(); await change(leaf(0), '🚀'.repeat(257));
    expect(button('Tạo cây và proof').disabled).toBe(true);
    expect(document.body.textContent).toContain('Vượt 1.024 byte UTF-8'); expect(LocalWorker.instances).toHaveLength(0);
    await change(leaf(0), 'a'); expect(button('Tạo cây và proof').disabled).toBe(false);
  });
  it('handles an empty list and then a singleton empty string', async () => {
    await mount();
    for (let i = 0; i < 3; i++) {
      await act(async () => (document.querySelector('[aria-label="Xóa leaf #0"]') as HTMLButtonElement).click());
    }
    expect(button('Tạo cây và proof').disabled).toBe(true);
    expect(document.body.textContent).toContain('Cần ít nhất một leaf');
    await click('Thêm leaf'); await click('Tạo cây và proof');
    expect(pinned()).toBe('0xbc36789e7a1e281436464229828f817d6612f7b477d66591ff96a9e064bcc98a');
    expect(button('Sửa sibling mẫu').disabled).toBe(true);
    await click('Xác minh proof'); expect(result()).toBe('VALID');
  });
  it('shows duplicate-last and preserves duplicate leaves on adding a fourth leaf', async () => {
    await mount(); await change(document.getElementById('mk-selected-index') as HTMLSelectElement, '2');
    await click('Tạo cây và proof'); expect(document.querySelectorAll('.mk-duplicate')).toHaveLength(1);
    await click('Thêm leaf'); await change(leaf(3), 'c'); await click('Tạo cây và proof');
    expect(pinned()).toBe(ROOT); expect(document.querySelectorAll('.mk-duplicate')).toHaveLength(0);
    await click('Xác minh proof'); expect(result()).toBe('VALID');
  });
  it('clears stale snapshots on source edits and supports successive edits/reset', async () => {
    await mount(); await click('Tạo cây và proof'); await change(leaf(0), 'first'); expect(pinned()).toBeUndefined();
    await change(leaf(0), 'Tiếng Việt'); await click('Tạo cây và proof'); expect(pinned()).not.toBe(ROOT);
    await click('Đặt lại mẫu'); expect(leaf(0).value).toBe('a'); expect(pinned()).toBeUndefined();
    await click('Tạo cây và proof'); expect(pinned()).toBe(ROOT);
  });
  it('cancels work and ignores late responses after reset or a new source', async () => {
    LocalWorker.automatic = false; await mount(); await click('Tạo cây và proof');
    const old = LocalWorker.instances[0]; expect(document.body.textContent).toContain('Đang tạo cây');
    await click('Đặt lại mẫu'); expect(old.terminated).toBe(true);
    await act(async () => old.deliver()); expect(pinned()).toBeUndefined();
    await change(leaf(0), 'new'); await click('Tạo cây và proof');
    const latest = LocalWorker.instances.at(-1)!;
    await act(async () => old.deliver()); expect(pinned()).toBeUndefined();
    await act(async () => latest.deliver()); expect(pinned()).not.toBe(ROOT);
  });
  it('does not apply a stale verification after trial edits', async () => {
    await mount(); await click('Tạo cây và proof'); LocalWorker.automatic = false;
    await click('Xác minh proof'); const old = LocalWorker.instances.at(-1)!;
    await click('Sửa leaf mẫu'); await act(async () => old.deliver()); expect(result()).toBeUndefined();
    expect(old.terminated).toBe(true); expect(pinned()).toBe(ROOT);
  });
  it('supports explicit cancellation without freezing input', async () => {
    LocalWorker.automatic = false; await mount(); await click('Tạo cây và proof'); await click('Dừng tính toán');
    expect(LocalWorker.instances[0].terminated).toBe(true); expect(button('Tạo cây và proof').disabled).toBe(false);
    await change(leaf(0), 'after cancellation'); expect(leaf(0).value).toBe('after cancellation');
  });
  it('reports Worker unavailability without synchronous heavy fallback', async () => {
    await mount(); vi.stubGlobal('Worker', undefined); await click('Tạo cây và proof');
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('Không thể khởi tạo Web Worker');
    expect(pinned()).toBeUndefined();
  });
  it('reports Worker crashes and accepts a later retry', async () => {
    LocalWorker.automatic = false; await mount(); await click('Tạo cây và proof');
    const broken = LocalWorker.instances[0], event = new ErrorEvent('error', {cancelable: true});
    await act(async () => broken.onerror?.(event));
    expect(broken.terminated).toBe(true); expect(event.defaultPrevented).toBe(true);
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('Không thể hoàn tất tính toán');
    expect(button('Tạo cây và proof').disabled).toBe(false);
    LocalWorker.automatic = true; await click('Tạo cây và proof'); expect(pinned()).toBe(ROOT);
  });
  it('reports a computation system-error reply without retaining a loading state', async () => {
    LocalWorker.automatic = false; await mount(); await click('Tạo cây và proof');
    const instance = LocalWorker.instances[0];
    await act(async () => instance.onmessage?.(new MessageEvent('message', {data: {id: instance.job.id, kind: 'system-error'}})));
    expect(instance.terminated).toBe(true); expect(button('Tạo cây và proof').disabled).toBe(false);
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('Không thể hoàn tất tính toán');
    expect(pinned()).toBeUndefined();
  });
  it('paginates inputs and focuses a newly added leaf', async () => {
    await mount(); for (let i = 0; i < 6; i++) await click('Thêm leaf');
    expect(document.body.textContent).toContain('Trang 2/2'); expect(document.activeElement).toBe(leaf(8));
    await click('Trang trước'); expect(leaf(0)).toBeTruthy();
    expect(document.querySelectorAll('.mk-leaf')).toHaveLength(8);
  });
  it('keeps Hash Lab available at the same /lab route and switches locally', async () => {
    await act(async () => root.render(<MemoryRouter initialEntries={['/lab']}><LabPage/></MemoryRouter>));
    expect(document.querySelector('h1')?.textContent).toContain('Hash Lab');
    const link = [...document.querySelectorAll('a')].find(a => a.textContent === 'Merkle Tree')!;
    await act(async () => link.click()); expect(document.querySelector('h1')?.textContent).toBe('Merkle Tree Lab');
    await click('Tạo cây và proof'); expect(pinned()).toBe(ROOT);
    await act(async () => [...document.querySelectorAll('a')].find(a => a.textContent === 'Hash Commitment')!.click());
    expect(document.querySelector('h1')?.textContent).toContain('Hash Lab');
    expect(document.querySelectorAll('h1')).toHaveLength(1);
  });
});
