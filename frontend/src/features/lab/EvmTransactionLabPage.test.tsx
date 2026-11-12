// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {EvmTransactionLabPage} from './EvmTransactionLabPage';
import {LabPage} from './LabPage';
import {processEvmJob, type EvmJob, type EvmReply} from './evmTransactionLabUi';
import {evmJson} from './evmTransactionLabForms';
import {PUBLIC_APPROVAL_TRANSACTION as TX, TRANSFER_CALLDATA} from './evmTransactionLab.fixtures';
class LocalWorker {
  static instances: LocalWorker[] = []; static automatic = true;
  onmessage: ((e: MessageEvent<EvmReply>) => void) | null = null; onerror: ((e: ErrorEvent) => void) | null = null; onmessageerror: (() => void) | null = null;
  job!: EvmJob; task = Promise.resolve(); terminated = false;
  constructor(public url: URL, public options: WorkerOptions) {LocalWorker.instances.push(this);}
  postMessage(job: EvmJob) {this.job = structuredClone(job); if (LocalWorker.automatic) this.task = this.deliver();}
  terminate() {this.terminated = true;}
  async deliver() {this.onmessage?.(new MessageEvent('message', {data: processEvmJob(this.job)}));}
}
let root: Root; const fetch = vi.fn(), wallet = vi.fn(), clipboard = vi.fn();
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); LocalWorker.instances = []; LocalWorker.automatic = true;
  vi.stubGlobal('Worker', LocalWorker); vi.stubGlobal('fetch', fetch); vi.stubGlobal('ethereum', {request: wallet});
  Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: clipboard.mockResolvedValue(undefined)}});
  document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);
});
afterEach(async () => {await act(async () => root.unmount()); expect(fetch).not.toHaveBeenCalled(); expect(wallet).not.toHaveBeenCalled();
  vi.unstubAllGlobals(); vi.clearAllMocks();});
const field = (label: string) => document.querySelector('[aria-label="' + label + '"]') as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const button = (name: string) => [...document.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === name)!;
const click = async (name: string) => {await act(async () => {button(name).click(); await Promise.all(LocalWorker.instances.map(w => w.task));});};
const text = () => document.body.textContent ?? '';
const data = (id: string) => document.querySelector('[data-testid="' + id + '"]')?.textContent;
const mount = async () => {await act(async () => root.render(<EvmTransactionLabPage/>));};
async function change(label: string, value: string) {
  await act(async () => {const input = field(label), proto = input instanceof HTMLSelectElement ? HTMLSelectElement.prototype
    : input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input', {bubbles: true}));});
}

describe('interactive EVM lab with the approved real model behind a controlled Worker', () => {
  it('loads bounded public data and all learning sections without I/O or automatic computation', async () => {
    await mount(); expect(field('Transaction JSON').value).toContain(TX.hash); expect(LocalWorker.instances).toHaveLength(0);
    expect(document.querySelector('h1')?.textContent).toBe('EVM Transaction Lab'); expect(text()).toContain('không giả định token có 18 decimals');
  });
  it('shows exact transaction fields, source provenance, hash and clipboard values', async () => {
    await mount(); await click('Phân tích transaction'); expect(data('evm-current-hash')).toBe(TX.hash);
    expect(text()).toContain('11155111'); expect(text()).toContain('69808'); expect(text()).toContain('DATA PARSED');
    await click('Sao chép Transaction hash đã đối chiếu'); expect(clipboard).toHaveBeenCalledWith(TX.hash);
    await click('Sao chép Input data'); expect(clipboard).toHaveBeenCalledWith(TX.input);
    await click('Sao chép From'); expect(clipboard).toHaveBeenCalledWith('0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69');
  });
  it('hides verified identity immediately after edits and never reuses the original hash', async () => {
    await mount(); await click('Phân tích transaction');
    await change('Transaction JSON', evmJson({...TX, nonce: '9'})); expect(data('evm-current-hash')).toBeUndefined();
    await click('Phân tích transaction'); expect(data('evm-current-hash')).toBeUndefined(); expect(data('evm-no-current-hash')).toContain('Chưa có hash');
    await change('Mẫu transaction', 'unsigned'); await click('Phân tích transaction'); expect(text()).toContain('không tự tạo sender');
    await click('Khôi phục transaction'); await click('Phân tích transaction'); expect(data('evm-current-hash')).toBe(TX.hash);
  });
  it.each(['Thử Chain ID = 0', 'Thử nonce âm', 'Thử address sai'])('reports invalid transaction data for %s without a success result', async action => {
    await mount(); await click(action); await click('Phân tích transaction'); expect(data('evm-error-transaction')).toContain('INVALID TRANSACTION DATA');
    expect(data('evm-transaction-result')).toBeUndefined(); expect(field('Transaction JSON').getAttribute('aria-invalid')).toBe('true');
  });
  it('encodes/decodes the transfer selector and exact ABI words', async () => {
    await mount(); await click('Encode calldata'); expect(field('Calldata').value).toBe(TRANSFER_CALLDATA); expect(data('evm-selector')).toBe('0xa9059cbb');
    await click('Decode calldata'); expect(data('evm-decoded-args')).toContain('1000000000000000000');
    await click('Sao chép Calldata đã phân tích'); expect(clipboard).toHaveBeenCalledWith(TRANSFER_CALLDATA);
    await change('Ví dụ ABI', 'approval'); await click('Decode calldata'); expect(data('evm-selector')).toBe('0x095ea7b3');
  });
  it('keeps maximum uint256 exact and rejects one-overflow without leaving stale output', async () => {
    await mount(); const max = '115792089237316195423570985008687907853269984665640564039457584007913129639935';
    await change('Số token · uint256 base units', max); await click('Encode calldata'); expect(data('evm-decoded-args')).toContain(max);
    await change('Số token · uint256 base units', (BigInt(max) + 1n).toString()); await click('Encode calldata');
    expect(data('evm-error-abi')).toContain('INPUT ERROR'); expect(data('evm-abi-result')).toBeUndefined();
  });
  it.each(['Calldata malformed', 'Selector không khớp'])('shows ABI DECODE ERROR for %s, then reset works', async action => {
    await mount(); await click(action); await click('Decode calldata'); expect(data('evm-error-abi')).toContain('ABI DECODE ERROR');
    await click('Khôi phục ABI'); await click('Decode calldata'); expect(data('evm-selector')).toBe('0xa9059cbb');
  });
  it('shows independent budget, actual fee, burn, tip, unused gas and exact ETH formatting', async () => {
    await mount(); await click('Tính phí mô phỏng'); expect(data('evm-max-budget')).toBe('5000000000000000'); expect(data('evm-actual-fee')).toBe('1344000000000000');
    expect(data('evm-base-burn')).toBe('1260000000000000'); expect(data('evm-priority-paid')).toBe('84000000000000');
    expect(data('evm-unused-gas')).toBe('58000 units'); expect(data('evm-budget-difference')).toBe('3656000000000000'); expect(text()).toContain('0.001344 ETH');
  });
  it('supports zero tip, absent usage, below-base caps and malformed fees with no invented actual fee', async () => {
    await mount(); await click('Priority = 0'); await click('Tính phí mô phỏng'); expect(data('evm-effective-tip')).toBe('0');
    await change('Gas used · units', ''); await click('Tính phí mô phỏng'); expect(data('evm-actual-fee')).toBeUndefined(); expect(data('evm-unknown-fee')).toContain('Chưa có gas used');
    await click('Mẫu max fee thấp hơn base'); await click('Tính phí mô phỏng'); expect(data('evm-fees-state')).toContain('FEE CONFIGURATION INVALID');
    expect(data('evm-actual-fee')).toBeUndefined(); await click('Khôi phục phí'); await change('Gas used · units', '100001'); await click('Tính phí mô phỏng');
    expect(data('evm-error-fees')).toContain('FEE CONFIGURATION INVALID'); expect(data('evm-max-budget')).toBeUndefined();
  });
  it('separates historical receipt fees from simulation, and charges a hypothetical revert', async () => {
    await mount(); await click('Đối chiếu receipt'); expect(data('evm-receipt-status')).toBe('SUCCESS'); expect(data('evm-receipt-fee')).toBe('113008369603247');
    expect(data('evm-receipt-origin')).toContain('lịch sử'); await change('Base fee · Wei/gas', '-1'); await click('Tính phí mô phỏng');
    expect(data('evm-receipt-fee')).toBe('113008369603247');
    await click('REVERTED minh họa'); await click('Đối chiếu receipt'); expect(data('evm-receipt-status')).toBe('REVERTED');
    expect(data('evm-receipt-origin')).toContain('minh họa'); expect(data('evm-receipt-fee')).toBe('113008369603247');
  });
  it('shows mismatch instead of a receipt success and handles JSON errors distinctly', async () => {
    await mount(); await click('Receipt mismatch'); await click('Đối chiếu receipt'); expect(data('evm-error-receipt')).toContain('RECEIPT MISMATCH');
    expect(data('evm-receipt-result')).toBeUndefined(); await change('Receipt JSON', '{'); await click('Đối chiếu receipt'); expect(data('evm-error-receipt')).toContain('INPUT ERROR');
  });
  it('invalidates a paired receipt when transaction data changes', async () => {
    await mount(); await click('Đối chiếu receipt'); await change('Transaction JSON', evmJson({...TX, nonce: '9'}));
    expect(data('evm-receipt-result')).toBeUndefined(); await click('Đối chiếu receipt'); expect(data('evm-receipt-origin')).toContain('minh họa');
  });
  it('keeps section jobs independent and discards stale replies/errors after edit and reset', async () => {
    LocalWorker.automatic = false; await mount(); await click('Encode calldata'); const old = LocalWorker.instances[0];
    await click('Tính phí mô phỏng'); const fee = LocalWorker.instances[1];
    await change('Số token · uint256 base units', '9007199254740993'); await click('Encode calldata'); const latest = LocalWorker.instances[2];
    await act(async () => {await old.deliver(); old.onerror?.(new ErrorEvent('error', {cancelable: true}));}); expect(data('evm-selector')).toBeUndefined();
    await act(async () => {await fee.deliver(); await latest.deliver();}); expect(data('evm-actual-fee')).toBe('1344000000000000'); expect(data('evm-decoded-args')).toContain('9007199254740993');
    await act(async () => old.deliver()); expect(data('evm-decoded-args')).toContain('9007199254740993');
    await click('Phân tích transaction'); const pending = LocalWorker.instances.at(-1)!; await click('Khôi phục toàn bộ');
    await act(async () => pending.deliver()); expect(data('evm-current-hash')).toBeUndefined(); expect(data('evm-actual-fee')).toBeUndefined();
  });
  it('ignores wrong job IDs/sections, then accepts the current result', async () => {
    LocalWorker.automatic = false; await mount(); await click('Phân tích transaction'); const w = LocalWorker.instances[0];
    await act(async () => {w.onmessage?.(new MessageEvent('message', {data: {id: w.job.id - 1, section: 'transaction', kind: 'system-error'}}));
      w.onmessage?.(new MessageEvent('message', {data: {id: w.job.id, section: 'fees', kind: 'system-error'}}));});
    expect(w.terminated).toBe(false); expect(data('evm-current-hash')).toBeUndefined(); await act(async () => w.deliver()); expect(data('evm-current-hash')).toBe(TX.hash);
  });
  it('reports Worker failure/unavailability and supports a retry without blocking fallback', async () => {
    LocalWorker.automatic = false; await mount(); await click('Phân tích transaction'); const w = LocalWorker.instances[0];
    await act(async () => w.onmessageerror?.()); expect(w.terminated).toBe(true); expect(text()).toContain('Không hoàn tất được tính toán');
    LocalWorker.automatic = true; await click('Phân tích transaction'); expect(data('evm-current-hash')).toBe(TX.hash);
    vi.stubGlobal('Worker', undefined); await click('Tính phí mô phỏng'); expect(text()).toContain('Không hoàn tất được tính toán');
    expect(text()).not.toContain('Đang tính toán local');
  });
  it('terminates jobs on unmount and never renders input as executable HTML', async () => {
    await mount(); await change('Transaction JSON', '<img src=x onerror=alert(1)>'); await click('Phân tích transaction');
    expect(data('evm-error-transaction')).toContain('INPUT ERROR'); expect(document.querySelector('.evm-lab img')).toBeNull();
    LocalWorker.automatic = false; await click('Tính phí mô phỏng'); const w = LocalWorker.instances.at(-1)!;
    await act(async () => root.render(<p>Đã rời lab</p>)); expect(w.terminated).toBe(true); await act(async () => w.deliver()); expect(text()).toBe('Đã rời lab');
  });
  it('handles clipboard rejection visibly and preserves keyboard focus through fallback', async () => {
    await mount(); await click('Phân tích transaction'); clipboard.mockRejectedValueOnce(Error('Denied'));
    const copy = button('Sao chép Transaction hash đã đối chiếu'); copy.focus(); await click('Sao chép Transaction hash đã đối chiếu');
    expect(text()).toContain('sao chép thủ công'); expect(document.activeElement).toBe(copy);
  });
  it('keeps all four labs reachable at their query locations', async () => {
    await act(async () => root.render(<MemoryRouter initialEntries={['/lab?tool=evm']}><LabPage/></MemoryRouter>));
    expect(document.querySelector('h1')?.textContent).toBe('EVM Transaction Lab');
    for (const [name, title] of [['Hash Commitment', 'Hash Lab'], ['Merkle Tree', 'Merkle Tree Lab'], ['Signature / EIP-712', 'Signature / EIP-712 Lab'], ['EVM Transaction', 'EVM Transaction Lab']]) {
      const link = [...document.querySelectorAll('a')].find(a => a.textContent === name)!;
      await act(async () => link.click()); expect(document.querySelector('h1')?.textContent).toContain(title);
    }
  });
});
