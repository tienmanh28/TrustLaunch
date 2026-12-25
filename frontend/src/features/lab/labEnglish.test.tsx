// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {applyLocaleForTest, messages, useLocale} from '../../i18n';
import {processEvmJob, type EvmJob} from './evmTransactionLabUi';
import {LabPage} from './LabPage';
import {processMerkleJob, type MerkleJob} from './merkleLabUi';
import {createPosWorkerRuntime} from './posLabWorkerRuntime';
import type {PosCommand} from './posLabUi';
import {createPowWorkerRuntime} from './powLabWorkerRuntime';
import type {PowCommand} from './powLabUi';
import {processSignatureJob, type SignatureJob} from './signatureLabUi';

const VIETNAMESE = /[ăâđêôơưĂÂĐÊÔƠƯ\u1ea0-\u1ef9áàãạảéèẽẹẻíìĩỉịóòõọỏúùũụủýỳỹỷỵ]/;
const TOOLS = ['hash', 'merkle', 'signature', 'evm', 'pow', 'pos'] as const;
const lab = () => messages('lab');

/** The real job code of every lab behind one controlled Worker: PoW and PoS timers run only when flushed. */
class LocalWorker {
  static last: LocalWorker | null = null; static count = 0;
  onmessage: ((event: MessageEvent) => void) | null = null; onerror = null; onmessageerror = null;
  task: Promise<void> = Promise.resolve(); queue: Array<() => void> = []; terminated = false;
  post = (data: unknown) => {if (!this.terminated) this.onmessage?.(new MessageEvent('message', {data: structuredClone(data)}));};
  timers = {now: () => 0, schedule: (fn: () => void) => {this.queue.push(fn); return fn;}, clear: (id: unknown) => {this.queue = this.queue.filter(fn => fn !== id);}, post: this.post};
  receive: (command: unknown) => void;
  constructor(url: URL) {
    LocalWorker.last = this; LocalWorker.count++;
    const path = String(url);
    if (path.includes('posLab')) {const runtime = createPosWorkerRuntime(this.timers); this.receive = c => runtime.receive(c as PosCommand);}
    else if (path.includes('powLab')) {const runtime = createPowWorkerRuntime(this.timers); this.receive = c => runtime.receive(c as PowCommand);}
    else if (path.includes('merkleLab')) this.receive = job => this.post(processMerkleJob(job as MerkleJob));
    else if (path.includes('evmTransactionLab')) this.receive = job => this.post(processEvmJob(job as EvmJob));
    else this.receive = job => {this.task = processSignatureJob(job as SignatureJob).then(this.post);};
  }
  postMessage(data: unknown) {this.receive(structuredClone(data));}
  terminate() {this.terminated = true;}
}

let host: HTMLElement, root: Root; const network = vi.fn(), wallet = vi.fn();
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); LocalWorker.last = null; LocalWorker.count = 0;
  vi.stubGlobal('Worker', LocalWorker); vi.stubGlobal('fetch', network); vi.stubGlobal('ethereum', {request: wallet});
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); applyLocaleForTest('vi');
  expect(network).not.toHaveBeenCalled(); expect(wallet).not.toHaveBeenCalled(); vi.unstubAllGlobals();
});

/** A new tree per language, as the app's locale boundary renders it. */
const Page = () => {useLocale(); return <LabPage/>;};
const mount = (tool: string) => act(async () => root.render(<MemoryRouter initialEntries={[tool === 'hash' ? '/lab' : '/lab?tool=' + tool]}><Page/></MemoryRouter>));
const switchTo = (locale: 'vi' | 'en') => act(async () => applyLocaleForTest(locale));
const vietnameseLines = () => [...host.querySelectorAll('*')].flatMap(el => [
  ...[...el.childNodes].filter(node => node.nodeType === 3).map(node => node.textContent ?? ''),
  ...['aria-label', 'title', 'alt', 'placeholder'].map(name => el.getAttribute(name) ?? ''),
]).filter(line => VIETNAMESE.test(line));
const fields = () => [...host.querySelectorAll<HTMLInputElement>('input:not([type="file"]), textarea, select')].map(el => el.type === 'checkbox' ? String(el.checked) : el.value);
const data = (id: string) => host.querySelector(`[data-testid="${id}"]`)?.textContent;
const click = (name: string) => act(async () => {
  const found = [...host.querySelectorAll('button')].find(b => b.textContent?.trim() === name);
  if (!found) throw Error('Missing button: ' + name);
  found.click(); await LocalWorker.last?.task;
});
const flush = () => act(async () => {for (let i = 0; i < 500 && LocalWorker.last!.queue.length; i++) LocalWorker.last!.queue.shift()!();});
const type = (selector: string, value: string) => act(async () => {
  const input = host.querySelector(selector) as HTMLInputElement | HTMLTextAreaElement;
  const prototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, 'value')!.set!.call(input, value); input.dispatchEvent(new Event('input', {bubbles: true}));
});

describe('the labs in English', () => {
  it.each(TOOLS)('shows no Vietnamese in the %s lab', async tool => {
    applyLocaleForTest('en'); await mount(tool);
    expect(host.textContent!.length).toBeGreaterThan(1000);
    expect(vietnameseLines()).toEqual([]);
  });
  it.each(TOOLS)('keeps the same default data in both languages in the %s lab', async tool => {
    await mount(tool); const before = fields(); expect(before.length).toBeGreaterThan(0);
    await switchTo('en'); expect(fields()).toEqual(before);
  });
  it('keeps typed text and its digest in the hash lab', async () => {
    await mount('hash'); await type('textarea', 'abc');
    const digest = '0xba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
    expect(host.textContent).toContain(digest);
    await switchTo('en');
    expect(host.querySelector('textarea')!.value).toBe('abc'); expect(host.textContent).toContain(digest);
  });
});

describe('results and errors follow the language', () => {
  it('Merkle: a built proof stays and the notice is translated', async () => {
    await mount('merkle'); await click(lab().merkleLabPage.build); await click(lab().merkleLabPage.verify);
    const result = host.querySelector('[data-testid="merkle-result"]'), hashes = () => host.textContent!.match(/0x[0-9a-f]{64}/g), before = hashes(), typed = fields(), workers = LocalWorker.count;
    expect(result).not.toBeNull(); expect(before!.length).toBeGreaterThan(0);
    await switchTo('en');
    expect(vietnameseLines()).toEqual([]); expect(hashes()).toEqual(before); expect(fields()).toEqual(typed); expect(LocalWorker.count).toBe(workers);
    expect(host.querySelector('[data-testid="merkle-result"]')).toBe(result);
  });
  it('EIP-712: the digest and the verdict stay', async () => {
    await mount('signature'); await click(lab().signatureLabPage.analyze);
    const digest = data('sig-digest'); expect(digest).toMatch(/^0x/);
    await switchTo('en');
    expect(data('sig-digest')).toBe(digest); expect(host.querySelector('[data-testid="sig-crypto-result"] > strong')!.textContent).toBe('VALID');
    expect(vietnameseLines()).toEqual([]);
  });
  it('EIP-712: a Worker error code becomes a sentence in each language', async () => {
    await mount('signature'); await type('[aria-label="Signature · 65 byte"]', '0x12'); await click(lab().signatureLabPage.analyze);
    expect(data('sig-input-error')).toContain(lab().signatureLabUi.signatureFormat);
    await switchTo('en');
    expect(data('sig-input-error')).toContain(lab().signatureLabUi.signatureFormat); expect(vietnameseLines()).toEqual([]);
  });
  it('EVM: an analyzed transaction stays', async () => {
    await mount('evm'); await click(lab().evmTransactionLabPage.analyzeTransaction);
    const codes = () => [...host.querySelectorAll('code')].map(el => el.textContent), before = codes(), workers = LocalWorker.count;
    expect(workers).toBe(1);
    await switchTo('en');
    expect(codes()).toEqual(before); expect(LocalWorker.count).toBe(workers); expect(vietnameseLines()).toEqual([]);
  });
  it('PoW: a paused search keeps its cursor, resumes and finds the same nonce', async () => {
    await mount('pow'); await click(lab().powLabPage.start); await click('Pause');
    expect(data('pow-state')).toBe('PAUSED'); const typed = fields();
    await switchTo('en');
    expect(data('pow-state')).toBe('PAUSED'); expect(LocalWorker.last!.terminated).toBe(false); expect(fields()).toEqual(typed); expect(vietnameseLines()).toEqual([]);
    await click('Resume'); await flush();
    expect(data('pow-state')).toBe('FOUND'); expect(host.textContent).toContain('376'); expect(vietnameseLines()).toEqual([]);
  });
  it('PoW: an input error follows the language', async () => {
    await mount('pow'); await type('[aria-label="Previous hash"]', '0x12'); expect(data('pow-input-error')).toContain(lab().powLabUi.hash);
    await switchTo('en'); expect(data('pow-input-error')).toContain(lab().powLabUi.hash); expect(vietnameseLines()).toEqual([]);
  });
  it('PoS: a finished batch keeps its statistics and an edited stake', async () => {
    await mount('pos'); await type('[aria-label="Validator 1 · Stake"]', '11'); await click(lab().posLabPage.startBatch); await flush();
    expect(data('pos-state')).toBe('COMPLETED'); const facts = () => ['pos-processed', 'pos-snapshot-hash', 'pos-proposer', 'pos-frequency-count-0', 'pos-total-draws'].map(data), before = facts();
    await switchTo('en');
    expect(facts()).toEqual(before); expect(host.querySelector<HTMLInputElement>('[aria-label="Validator 1 · Stake"]')!.value).toBe('11'); expect(vietnameseLines()).toEqual([]);
  });
  it('PoS: a duplicate ID error follows the language', async () => {
    await mount('pos'); await type('[aria-label="Validator 2 · ID"]', 'A'); expect(data('pos-input-error')).toContain(lab().posLabUi.duplicateId);
    await switchTo('en'); expect(data('pos-input-error')).toContain(lab().posLabUi.duplicateId); expect(vietnameseLines()).toEqual([]);
  });
});
