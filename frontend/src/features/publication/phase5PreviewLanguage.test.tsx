// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {afterEach, beforeEach, expect, it} from 'vitest';
import {applyLocaleForTest, type Locale} from '../../i18n';
import {GovernancePreview} from './Phase5Preview';

const TIMELOCKED = `0x${'8'.repeat(40)}`;
let host: HTMLDivElement, root: Root;
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => {await act(async () => root.unmount()); host.remove(); applyLocaleForTest('vi');});

async function queuePreview(locale: Locale) {
  applyLocaleForTest(locale);
  await act(async () => root.render(<MemoryRouter key={locale} initialEntries={[`/p/${TIMELOCKED}/1`]}><Routes><Route path="/p/:governor/:proposalId" element={<GovernancePreview/>}/></Routes></MemoryRouter>));
  const press = async (name: RegExp) => {
    const button = [...host.querySelectorAll('button')].find(item => name.test(item.textContent ?? ''));
    expect(button, `${name}`).toBeDefined();
    await act(async () => button!.click());
  };
  await press(/Demo wallet|ví Demo/i);
  const state = host.querySelector<HTMLSelectElement>('select[aria-label="Governance Demo state"]')!;
  await act(async () => {state.value = 'Succeeded'; state.dispatchEvent(new Event('change', {bubbles: true}));});
  await press(/queue/i);
  const data = host.textContent!.match(/0x[0-9a-f]{200,}/)?.[0];
  expect(data).toBeDefined();
  return {data, text: host.textContent!};
}

it('prepares the same demo calldata in both languages and shows the description in the language of the page', async () => {
  const vi = await queuePreview('vi'), en = await queuePreview('en');
  expect(en.data).toBe(vi.data);
  expect(vi.text).toContain('Demo: đổi displayPageSize từ 20 thành 30');
  expect(en.text).toContain('Demo: change displayPageSize from 20 to 30');
  expect(en.text).not.toContain('đổi displayPageSize');
});
