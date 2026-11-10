// @vitest-environment happy-dom
import {act, type ReactNode} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, it} from 'vitest';
import {glossaryEntry} from './glossary';
import {Term} from './Term';

let root: Root, host: HTMLDivElement;
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  host = document.createElement('div'); document.body.append(host); root = createRoot(host);
});
afterEach(async () => {await act(async () => root.unmount()); host.remove();});

async function render(node: ReactNode) {await act(async () => root.render(node));}
const trigger = () => host.querySelector<HTMLButtonElement>('.term-trigger')!;
const popover = () => host.querySelector<HTMLElement>('[role="tooltip"]')!;
const isOpen = () => !popover().hidden && trigger().getAttribute('aria-expanded') === 'true';
const press = (key: string, target: EventTarget = document.activeElement ?? document) =>
  act(async () => {target.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true, cancelable: true}));});
// A real mouse or tap sends pointerdown, then focus, then click.
const tap = (element: HTMLElement) => act(async () => {
  element.dispatchEvent(new Event('pointerdown', {bubbles: true}));
  element.focus();
  element.click();
});

it('renders the glossary term inline with a hidden explanation wired through aria-describedby', async () => {
  await render(<p>Tiền nằm trong <Term termKey="escrow"/> của dự án.</p>);
  // The hidden explanation stays in the DOM (for aria-describedby), so it is part of textContent.
  expect(host.querySelector('p')!.textContent).toBe(`Tiền nằm trong Escrow${glossaryEntry('escrow').explain} của dự án.`);
  expect(trigger().textContent).toBe('Escrow');
  expect(trigger().type).toBe('button');
  expect(popover().textContent).toBe(glossaryEntry('escrow').explain);
  expect(trigger().getAttribute('aria-describedby')).toBe(popover().id);
  expect(popover().hidden).toBe(true);
  expect(trigger().getAttribute('aria-expanded')).toBe('false');
  // useBoundedPopover positions the container's last child, so the panel must stay last.
  expect(host.querySelector('.term')!.lastElementChild).toBe(popover());
});

it('lets children replace the label and accepts a direct explanation for terms outside the glossary', async () => {
  await render(<><Term termKey="vote-snapshot">snapshot phiếu</Term><Term explain="Một câu giải thích riêng.">slug</Term></>);
  const [first, second] = [...host.querySelectorAll<HTMLButtonElement>('.term-trigger')];
  const [firstTip, secondTip] = [...host.querySelectorAll<HTMLElement>('[role="tooltip"]')];
  expect(first.textContent).toBe('snapshot phiếu'); expect(firstTip.textContent).toBe(glossaryEntry('vote-snapshot').explain);
  expect(second.textContent).toBe('slug'); expect(secondTip.textContent).toBe('Một câu giải thích riêng.');
  expect(first.getAttribute('aria-describedby')).not.toBe(second.getAttribute('aria-describedby'));
});

it('opens and closes with the mouse or touch: one tap opens, a second tap closes', async () => {
  await render(<Term termKey="gas"/>);
  await tap(trigger()); expect(isOpen()).toBe(true);
  await tap(trigger()); expect(isOpen()).toBe(false);
  await act(async () => trigger().click()); expect(isOpen()).toBe(true);
});

it('opens on keyboard focus, toggles with Enter/Space activation, and closes on Escape keeping focus', async () => {
  await render(<Term termKey="quorum"/>);
  await act(async () => trigger().focus()); expect(isOpen()).toBe(true);
  await press('Escape'); expect(isOpen()).toBe(false); expect(document.activeElement).toBe(trigger());
  await act(async () => trigger().click()); expect(isOpen()).toBe(true); // Enter/Space on a button fire click
  await act(async () => trigger().click()); expect(isOpen()).toBe(false);
});

it('Escape closes only the term, not an enclosing dialog listening on window', async () => {
  let windowEscapes = 0;
  const onKey = (event: KeyboardEvent) => {if (event.key === 'Escape') windowEscapes++;};
  window.addEventListener('keydown', onKey);
  try {
    await render(<Term termKey="timelock"/>);
    await act(async () => trigger().click()); expect(isOpen()).toBe(true);
    await press('Escape', trigger()); expect(isOpen()).toBe(false); expect(windowEscapes).toBe(0);
    await press('Escape', trigger()); expect(windowEscapes).toBe(1); // closed term no longer intercepts
  } finally {window.removeEventListener('keydown', onKey);}
});

it('closes on a pointer press outside and when focus leaves, but not on a press inside the popover', async () => {
  await render(<p><Term termKey="receipt"/> <button type="button">khác</button></p>);
  const other = host.querySelector<HTMLButtonElement>('button:not(.term-trigger)')!;
  await act(async () => trigger().click()); expect(isOpen()).toBe(true);
  await act(async () => {popover().dispatchEvent(new Event('pointerdown', {bubbles: true}));}); expect(isOpen()).toBe(true);
  await act(async () => {document.body.dispatchEvent(new Event('pointerdown', {bubbles: true}));}); expect(isOpen()).toBe(false);
  await act(async () => trigger().focus()); expect(isOpen()).toBe(true);
  await act(async () => other.focus()); expect(isOpen()).toBe(false);
});
