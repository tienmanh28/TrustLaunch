// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {HashLabPage} from './HashLabPage';

let root: Root;
const request = vi.fn();
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  vi.stubGlobal('ethereum', {request}); // any wallet access would show up here
  document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);
});
afterEach(async () => {await act(async () => root.unmount()); vi.unstubAllGlobals(); request.mockReset();});
const text = () => document.body.textContent ?? '';

it('renders the educational scope, both digests and two exact matches against real Sepolia records, with no wallet access', async () => {
  await act(async () => root.render(<HashLabPage/>));
  expect(document.querySelector('h1')?.textContent).toBe('Hash Lab: dùng hash để “niêm phong” một nội dung');
  expect(text()).toContain('không cần ví');
  expect(text()).toContain('Các mô phỏng PoW/PoS chưa được xây');
  expect(text()).toContain('Keccak-256');
  expect(text()).toContain('SHA-256');
  expect([...document.querySelectorAll('[role="status"]')].filter(e => e.textContent === '✓ Khớp chính xác')).toHaveLength(2);
  expect(text()).toContain('0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38');
  expect(text()).toContain('73002107174169453473529278073254802841711812705507562918153895292408102874636');
  const links = [...document.querySelectorAll('a')].map(a => a.getAttribute('href'));
  expect(links).toContain('https://sepolia.etherscan.io/tx/0x108e7d0e19af0bf5cc6bb3c69d2e4dceacb3b4866a00cef55586de3541249aa6');
  expect(links).toContain('https://sepolia.etherscan.io/address/0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547');
  expect(request).not.toHaveBeenCalled();
});

it('updates the digests as the text changes and shows the avalanche comparison on demand', async () => {
  await act(async () => root.render(<HashLabPage/>));
  const area = document.querySelector('textarea')!;
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!;
    setter.call(area, 'abc'); area.dispatchEvent(new Event('input', {bubbles: true}));
  });
  expect(text()).toContain('0x4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45');
  expect(text()).toContain('0xba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  const toggle = [...document.querySelectorAll('button')].find(b => b.textContent?.includes('Đổi 1 bit'))!;
  await act(async () => toggle.click());
  expect(text()).toMatch(/\d+\/256 bit của hash đã đổi/);
  expect(text()).toContain('`bc'); // 'a' (0x61) xor 1 = '`' (0x60)
  expect(request).not.toHaveBeenCalled();
});
