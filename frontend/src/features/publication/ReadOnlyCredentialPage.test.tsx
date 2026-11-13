// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {ReadOnlyCredentialPage, type lookupPublishedCredential} from './ReadOnlyCredentialPage';
const PROJECT = '0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38';
let root: Root, host: HTMLDivElement;
beforeEach(() => {vi.stubEnv('DEV', false); vi.stubEnv('VITE_APP_PRESENTATION', 'owner-review'); Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);});
afterEach(async () => {await act(async () => root.unmount()); host.remove(); vi.unstubAllEnvs();});
async function mount(read: typeof lookupPublishedCredential) {await act(async () => root.render(<MemoryRouter><ReadOnlyCredentialPage read={read}/></MemoryRouter>));}
async function submit() {await act(async () => host.querySelector('form')!.dispatchEvent(new Event('submit', {bubbles: true, cancelable: true})));}
async function edit(value: string) {await act(async () => {const input = host.querySelector('input')!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value); input.dispatchEvent(new Event('input', {bubbles: true}));});}
function result() {return {block: {number: 100n, hash: '0x' + 'a'.repeat(64)}, project: {projectId: PROJECT, creator: '0x' + '1'.repeat(40), escrow: '0x' + '2'.repeat(40)},
  status: {kind: 'issued', tokenId: 99n, blockNumber: 100n}, metadata: {name: '<script>text only</script>'}} as unknown as Awaited<ReturnType<typeof lookupPublishedCredential>>;}
it('renders a successful pinned read as text and clears it immediately when project input changes', async () => {
  await mount(vi.fn(async () => result())); await submit();
  expect(host.textContent).toContain('Credential đã cấp'); expect(host.textContent).toContain('Snapshot finalized #100');
  expect(host.textContent).toContain('<script>text only</script>'); expect(host.querySelector('script')).toBeNull();
  await edit('0x' + '2'.repeat(64)); expect(host.querySelector('[data-testid="credential-issued"]')).toBeNull();
});
it('discards a late RPC result after the input changes, including changes back to the original ID', async () => {
  let finish!: (value: ReturnType<typeof result>) => void;
  const read = vi.fn(() => new Promise<ReturnType<typeof result>>(resolve => {finish = resolve;}));
  await mount(read); await submit(); expect(host.textContent).toContain('Đang đọc và đối chiếu');
  await edit('0x' + '2'.repeat(64)); await edit(PROJECT);
  await act(async () => finish(result())); expect(host.querySelector('[data-testid="credential-issued"]')).toBeNull();
});
it('invalid IDs and failed RPC reads never become a credential or eligibility claim', async () => {
  const read = vi.fn(async () => {throw new Error('RPC failed');}); await mount(read);
  await edit('0x00'); await submit(); expect(read).not.toHaveBeenCalled(); expect(host.querySelector('[role="alert"]')!.textContent).toContain('bytes32');
  await edit(PROJECT); await submit(); expect(host.querySelector('[role="alert"]')!.textContent).toContain('Chưa có kết luận');
  expect(host.querySelector('[data-testid="credential-issued"]')).toBeNull();
});
