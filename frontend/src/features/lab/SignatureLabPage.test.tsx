// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {SignatureLabPage} from './SignatureLabPage';
import {LabPage} from './LabPage';
import {processSignatureJob, type SignatureJob, type SignatureReply} from './signatureLabUi';
import {SIGNATURE_FIXTURES} from './signatureFixtures';

class LocalWorker {
  static instances: LocalWorker[] = []; static automatic = true;
  onmessage: ((event: MessageEvent<SignatureReply>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null; onmessageerror: (() => void) | null = null;
  job!: SignatureJob; task: Promise<void> = Promise.resolve(); terminated = false;
  constructor(public url: URL, public options: WorkerOptions) {LocalWorker.instances.push(this);}
  postMessage(job: SignatureJob) {this.job = structuredClone(job); if (LocalWorker.automatic) this.task = this.deliver();}
  terminate() {this.terminated = true;}
  async deliver() {this.onmessage?.(new MessageEvent('message', {data: await processSignatureJob(this.job)}));}
}
let root: Root; const fetch = vi.fn(), wallet = vi.fn(), clipboard = vi.fn();
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); LocalWorker.instances = []; LocalWorker.automatic = true;
  vi.stubGlobal('Worker', LocalWorker); vi.stubGlobal('fetch', fetch); vi.stubGlobal('ethereum', {request: wallet});
  Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: clipboard.mockResolvedValue(undefined)}});
  document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);
});
afterEach(async () => {
  await act(async () => root.unmount()); expect(fetch).not.toHaveBeenCalled(); expect(wallet).not.toHaveBeenCalled();
  vi.unstubAllGlobals(); fetch.mockReset(); wallet.mockReset(); clipboard.mockReset();
});
const field = (label: string) => document.querySelector('[aria-label="' + label + '"]') as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const button = (name: string) => [...document.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === name)!;
const click = async (name: string) => {await act(async () => {button(name).click(); await LocalWorker.instances.at(-1)?.task;});};
const run = () => click('Phân tích và xác minh');
const crypto = () => document.querySelector('[data-testid="sig-crypto-result"] > strong')?.textContent;
const policy = () => document.querySelector('[data-testid="sig-policy-result"] > strong')?.textContent;
const applicationPolicy = () => document.querySelector('[data-testid="sig-application-policy"]')?.textContent;
const text = () => document.body.textContent ?? '';
const digest = () => document.querySelector('[data-testid="sig-digest"]')?.textContent;
const mount = async () => {await act(async () => root.render(<SignatureLabPage/>));};
async function change(label: string, value: string) {
  await act(async () => {const input = field(label), proto = input instanceof HTMLSelectElement ? HTMLSelectElement.prototype
    : input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event(input instanceof HTMLSelectElement ? 'change' : 'input', {bubbles: true}));});
}

describe('Signature UI with the real approved model behind a controlled Worker', () => {
  it('loads a public fixture without computing or asking for a wallet/key', async () => {
    await mount(); expect(field('Signature · 65 byte').value).toBe(SIGNATURE_FIXTURES[0].signature);
    expect(LocalWorker.instances).toHaveLength(0); expect(crypto()).toBeUndefined(); expect(text()).toContain('Giới hạn MVP');
  });
  it('displays three golden hashes, recovered signer and copies the digest', async () => {
    await mount(); await run(); expect(digest()).toBe(SIGNATURE_FIXTURES[0].hashes.signingDigest); expect(crypto()).toBe('VALID');
    expect(document.querySelector('[data-testid="sig-domain-hash"]')?.textContent).toBe(SIGNATURE_FIXTURES[0].hashes.domainSeparator);
    expect(document.querySelector('[data-testid="sig-message-hash"]')?.textContent).toBe(SIGNATURE_FIXTURES[0].hashes.messageHash);
    expect(document.querySelector('[data-testid="sig-recovered"]')?.textContent).toBe(SIGNATURE_FIXTURES[0].expectedSigner);
    await click('Sao chép Signing digest'); expect(clipboard).toHaveBeenCalledWith(digest());
  });
  it.each(['Domain name', 'Domain version', 'Chain ID', 'Verifying contract', 'Expected signer'])('keeps the original signature when editing %s', async label => {
    await mount(); await run(); const original = field('Signature · 65 byte').value;
    const value = label.includes('signer') || label === 'Verifying contract' ? '0x1111111111111111111111111111111111111111' : '2';
    await change(label, value); expect(crypto()).toBeUndefined(); expect(digest()).toBeUndefined();
    expect(field('Signature · 65 byte').value).toBe(original); await run(); expect(crypto()).toBe('SIGNER MISMATCH');
    await click('Khôi phục fixture'); await run(); expect(crypto()).toBe('VALID');
  });
  it('shows invalid signature separately from input errors', async () => {
    await mount(); await click('Chữ ký không hợp lệ'); await run(); expect(crypto()).toBe('INVALID SIGNATURE');
    await change('Signature · 65 byte', '0x12'); await run(); expect(crypto()).toBeUndefined(); expect(text()).toContain('INPUT ERROR');
    expect(digest()).toBe(SIGNATURE_FIXTURES[0].hashes.signingDigest);
    await change('Message JSON', '{'); await run(); expect(digest()).toBeUndefined(); expect(text()).toContain('Message phải là JSON hợp lệ');
  });
  it('changes message and resets while retaining the original public signature', async () => {
    await mount(); await click('Đổi message'); await run(); expect(crypto()).toBe('SIGNER MISMATCH');
    expect(field('Signature · 65 byte').value).toBe(SIGNATURE_FIXTURES[0].signature);
    await click('Khôi phục fixture'); await run(); expect(crypto()).toBe('VALID');
  });
  it('shows ACCEPTED only when both crypto and policy pass', async () => {
    await mount(); await change('Fixture', 'authorization'); await run(); expect(crypto()).toBe('VALID'); expect(policy()).toBe('ACCEPTED');
    expect(applicationPolicy()).toBe('ACCEPTED');
    await change('Expected nonce', '8'); await run(); expect(crypto()).toBe('VALID'); expect(policy()).toBe('REJECTED'); expect(text()).toContain('NONCE USED');
    expect(applicationPolicy()).toBe('NONCE USED');
    await change('Expected nonce', '6'); await run(); expect(text()).toContain('UNEXPECTED NONCE');
    await change('Expected nonce', '7'); await change('Now · Unix seconds', '2000000001'); await run(); expect(crypto()).toBe('VALID'); expect(text()).toContain('DEADLINE EXPIRED');
    await change('Now · Unix seconds', '2000000000'); await run(); expect(policy()).toBe('ACCEPTED');
    await click('Sai signer'); await run(); expect(crypto()).toBe('SIGNER MISMATCH'); expect(policy()).toBe('REJECTED');
    expect(applicationPolicy()).toBe('ACCEPTED');
  });
  it('reports both policy rejections while keeping the signed digest and signature unchanged', async () => {
    await mount(); await change('Fixture', 'authorization');
    await change('Expected nonce', '8'); await change('Now · Unix seconds', '2000000001'); await run();
    expect(crypto()).toBe('VALID'); expect(policy()).toBe('REJECTED');
    expect(applicationPolicy()).toBe('NONCE USED · DEADLINE EXPIRED');
    expect(digest()).toBe(SIGNATURE_FIXTURES[1].hashes.signingDigest);
    expect(field('Signature · 65 byte').value).toBe(SIGNATURE_FIXTURES[1].signature);
  });
  it('rejects invalid policy input while retaining a valid crypto result', async () => {
    await mount(); await change('Fixture', 'authorization'); await change('Now · Unix seconds', 'bad'); await run();
    expect(crypto()).toBe('VALID'); expect(policy()).toBeUndefined(); expect(text()).toContain('INPUT ERROR');
  });
  it('edits signed nonce/deadline as strings and preserves large integers exactly', async () => {
    await mount(); await change('Fixture', 'authorization'); await change('Message nonce · đã ký', '9007199254740993');
    expect(field('Message JSON').value).toContain('"9007199254740993"'); await run();
    expect(digest()).toBe('0x0488e4551e653b7331a77ce0408a69277a3ca78999709d5ca9b28831d9685004'); expect(crypto()).toBe('SIGNER MISMATCH'); expect(policy()).toBe('REJECTED');
    await click('Khôi phục fixture'); await change('Message deadline · đã ký', '2000000001'); await run();
    expect(crypto()).toBe('SIGNER MISMATCH'); expect(policy()).toBe('REJECTED');
  });
  it('does not display or accept a rounded uint256 parsed from an unsafe JSON number', async () => {
    await mount(); await change('Fixture', 'authorization');
    await change('Message JSON', '{"action":"Học chữ ký 🚀","nonce":9007199254740993,"deadline":"2000000000"}');
    expect(field('Message nonce · đã ký').value).toBe(''); expect(text()).toContain('JSON number vượt precision an toàn');
    await run(); expect(text()).toContain('INPUT ERROR'); expect(policy()).toBeUndefined();
  });
  it('ignores responses after reset, rapid edits, fixture switches and later runs', async () => {
    LocalWorker.automatic = false; await mount(); await run(); const old = LocalWorker.instances[0];
    await change('Domain name', 'changed'); await change('Fixture', 'authorization'); expect(old.terminated).toBe(true);
    await act(async () => old.deliver()); expect(crypto()).toBeUndefined(); await run(); const latest = LocalWorker.instances.at(-1)!;
    await act(async () => old.deliver()); expect(policy()).toBeUndefined();
    await act(async () => latest.deliver()); expect(crypto()).toBe('VALID'); expect(policy()).toBe('ACCEPTED');
    await act(async () => old.deliver()); expect(crypto()).toBe('VALID'); expect(policy()).toBe('ACCEPTED');
    expect(digest()).toBe(SIGNATURE_FIXTURES[1].hashes.signingDigest);
    await run(); const pending = LocalWorker.instances.at(-1)!; await click('Khôi phục fixture');
    await act(async () => pending.deliver()); expect(crypto()).toBeUndefined();
  });
  it('cancels explicitly and reports Worker unavailability without a blocking fallback', async () => {
    LocalWorker.automatic = false; await mount(); await run(); await click('Dừng tính toán');
    expect(LocalWorker.instances[0].terminated).toBe(true); expect(button('Phân tích và xác minh').disabled).toBe(false);
    vi.stubGlobal('Worker', undefined); await run(); expect(text()).toContain('Không khởi tạo được Web Worker');
  });
  it('ignores wrong job IDs and stale Worker errors while a newer job is busy', async () => {
    LocalWorker.automatic = false; await mount(); await run(); const old = LocalWorker.instances[0];
    expect(document.querySelector('[aria-busy="true"]')).not.toBeNull();
    await change('Fixture', 'authorization'); await run(); const latest = LocalWorker.instances.at(-1)!;
    await act(async () => {
      old.onerror?.(new ErrorEvent('error', {cancelable: true})); old.onmessageerror?.();
      latest.onmessage?.(new MessageEvent('message', {data: {kind: 'system-error', id: old.job.id}}));
    });
    expect(latest.terminated).toBe(false); expect(button('Phân tích và xác minh').disabled).toBe(true);
    expect(text()).not.toContain('Không hoàn tất được tính toán');
    await act(async () => latest.deliver()); expect(crypto()).toBe('VALID'); expect(policy()).toBe('ACCEPTED');
  });
  it.each(['error', 'messageerror', 'system-error'])('reports a Worker %s and allows retry', async failure => {
    LocalWorker.automatic = false; await mount(); await run(); const failed = LocalWorker.instances[0];
    await act(async () => {
      if (failure === 'error') failed.onerror?.(new ErrorEvent('error', {cancelable: true}));
      else if (failure === 'messageerror') failed.onmessageerror?.();
      else failed.onmessage?.(new MessageEvent('message', {data: {id: failed.job.id, kind: 'system-error'}}));
    });
    expect(failed.terminated).toBe(true); expect(button('Phân tích và xác minh').disabled).toBe(false);
    expect(document.querySelector('[role="alert"]')).not.toBeNull(); expect(crypto()).toBeUndefined();
    LocalWorker.automatic = true; await run(); expect(crypto()).toBe('VALID');
  });
  it('terminates an in-flight Worker when leaving the lab and ignores its late result', async () => {
    LocalWorker.automatic = false; await mount(); await run(); const pending = LocalWorker.instances[0];
    await act(async () => root.render(<p>Phòng khác</p>)); expect(pending.terminated).toBe(true);
    await act(async () => pending.deliver()); expect(text()).toBe('Phòng khác');
  });
  it('associates a message validation error with its keyboard-accessible editor', async () => {
    await mount(); await change('Message JSON', '{'); await run();
    expect(field('Message JSON').getAttribute('aria-invalid')).toBe('true');
    expect(field('Message JSON').getAttribute('aria-describedby')).toContain('sig-error-messageJson');
    expect(document.getElementById('sig-error-messageJson')?.textContent).toContain('JSON hợp lệ');
  });
  it('keeps all three labs reachable at their existing query locations', async () => {
    await act(async () => root.render(<MemoryRouter initialEntries={['/lab?tool=signature']}><LabPage/></MemoryRouter>));
    expect(document.querySelector('h1')?.textContent).toBe('Signature / EIP-712 Lab');
    for (const [name, title] of [['Hash Commitment', 'Hash Lab'], ['Merkle Tree', 'Merkle Tree Lab'], ['Signature / EIP-712', 'Signature / EIP-712 Lab']]) {
      const link = [...document.querySelectorAll('a')].find(a => a.textContent === name)!;
      await act(async () => link.click()); expect(document.querySelector('h1')?.textContent).toContain(title);
    }
  });
});
