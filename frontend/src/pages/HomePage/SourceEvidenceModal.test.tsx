// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {HomeProblemCases} from './HomeProblemCases';
import {homepageCases} from './homepageCases';

let root: Root;
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById('root')!);
});
afterEach(async () => {await act(async () => root.unmount()); vi.restoreAllMocks();});
async function render() {await act(async () => root.render(<HomeProblemCases/>));}
function sourceButtons() {return [...document.querySelectorAll<HTMLButtonElement>('.home-case-source button')];}
async function click(element: HTMLElement) {await act(async () => element.click());}

it.each(homepageCases)('opens verified evidence for $name with original and approved alternatives', async item => {
  await render();
  await click(sourceButtons()[homepageCases.indexOf(item)]);
  const dialog = document.querySelector('[role="dialog"]')!;
  expect(dialog.getAttribute('aria-modal')).toBe('true');
  expect(dialog.textContent).toContain(`Dẫn chứng: ${item.name}`);
  expect(dialog.textContent).toContain(item.source);
  expect(dialog.textContent).toContain(item.sourceTitle);
  expect(dialog.textContent).toContain(item.sourceDate);
  expect(dialog.textContent).toContain(item.evidenceSummary);
  expect(dialog.textContent).toContain(item.legalContext);
  expect(dialog.textContent).toContain('không khẳng định URL luôn truy cập được');

  const links = [...dialog.querySelectorAll<HTMLAnchorElement>('a')];
  expect(links.filter(link => link.href === item.href)).toHaveLength(2);
  expect(links.find(link => link.textContent?.includes('Mở nguồn gốc'))).toMatchObject({target: '_blank'});
  for (const link of links) {
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
    expect(link.rel).toContain('noreferrer');
  }
  expect(links.map(link => link.href)).toEqual([item.href, item.href, ...item.alternatives.map(source => source.href)]);
});

it('closes with Escape and returns focus to the exact source control', async () => {
  await render();
  const opener = sourceButtons()[1];
  opener.focus();
  await click(opener);
  expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  await act(async () => window.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true})));
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  expect(document.activeElement).toBe(opener);
  expect(document.body.style.overflow).toBe('');
});

it('closes from its labelled control, restores focus and does not alter history or scroll', async () => {
  await render();
  const opener = sourceButtons()[0];
  const historyLength = history.length;
  const scroll = vi.spyOn(window, 'scrollTo');
  opener.focus();
  await click(opener);
  const dialog = document.querySelector('[role="dialog"]')!;
  const close = dialog.querySelector<HTMLButtonElement>('button[aria-label="Đóng cửa sổ"]')!;
  expect(close).not.toBeNull();
  await click(close);
  expect(document.querySelector('[role="dialog"]')).toBeNull();
  expect(document.activeElement).toBe(opener);
  expect(history.length).toBe(historyLength);
  expect(scroll).not.toHaveBeenCalled();
});

it.each(['light', 'dark'])('retains source evidence semantics in %s theme', async theme => {
  document.documentElement.dataset.theme = theme;
  await render();
  await click(sourceButtons()[2]);
  expect(document.querySelector('[role="dialog"] .home-source-evidence')).not.toBeNull();
  expect(document.querySelectorAll('.home-source-alternatives')).toHaveLength(0);
  delete document.documentElement.dataset.theme;
});
