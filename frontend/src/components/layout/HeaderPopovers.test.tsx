// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {expect, it} from 'vitest';
import {HeaderPopover, HeaderPopoverGroup} from './HeaderPopovers';

it('excludes the other popover, handles outside/Escape/repeated toggles, preserves nested disclosure and actions, and closes on navigation', async () => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host); let actions = 0;
  const render = (resetKey: string) => <HeaderPopoverGroup resetKey={resetKey}>
    <HeaderPopover name="testnet-tools"><summary>Tools</summary><a href="/activity">Activity</a></HeaderPopover>
    <HeaderPopover name="wallet-status"><summary>Wallet</summary><button onClick={() => actions++}>Read</button><details><summary>Details</summary>Raw</details></HeaderPopover>
  </HeaderPopoverGroup>;
  try {
    await act(async () => root.render(render('/sepolia/projects')));
    const tools = host.querySelector<HTMLDetailsElement>('[data-header-popover="testnet-tools"]')!;
    const wallet = host.querySelector<HTMLDetailsElement>('[data-header-popover="wallet-status"]')!;
    const click = async (element: HTMLElement) => act(async () => element.click());
    await click(tools.querySelector('summary')!); expect(tools.open).toBe(true); expect(wallet.open).toBe(false);
    await click(wallet.querySelector('summary')!); expect(wallet.open).toBe(true); expect(tools.open).toBe(false);
    await click(wallet.querySelector('button')!); expect(actions).toBe(1); expect(wallet.open).toBe(true);
    await click(wallet.querySelector('details')!.querySelector('summary')!); expect(wallet.open).toBe(true);
    await click(tools.querySelector('summary')!); expect(tools.open).toBe(true); expect(wallet.open).toBe(false);
    await click(tools.querySelector('summary')!); expect(tools.open).toBe(false);
    await click(wallet.querySelector('summary')!);
    await act(async () => document.body.dispatchEvent(new Event('pointerdown', {bubbles: true}))); expect(wallet.open).toBe(false);
    await click(wallet.querySelector('summary')!);
    await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', {key:'Escape', bubbles:true})));
    expect(wallet.open).toBe(false); expect(document.activeElement).toBe(wallet.querySelector('summary'));
    await click(tools.querySelector('summary')!);
    await act(async () => root.render(render('/activity'))); expect(tools.open).toBe(false);
  } finally {await act(async () => root.unmount()); host.remove();}
});
