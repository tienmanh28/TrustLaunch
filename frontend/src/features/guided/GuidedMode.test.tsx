// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import {expect, it} from 'vitest';
import {GuidedModeProvider, ModeToggle, useGuidedMode} from './GuidedMode';
it('defaults to Guided, exposes explicit display options, and persists Advanced without changing child state', async () => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  localStorage.clear();
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host);
  const snapshot = {state: 'Completed', milestone: 'Released', credit: 1};
  function View() {const {advanced} = useGuidedMode(); return <><ModeToggle/><p data-mode={advanced ? 'advanced' : 'guided'}>{JSON.stringify(snapshot)}</p></>;}
  try {
    await act(async () => root.render(<GuidedModeProvider><View/></GuidedModeProvider>));
    expect(host.querySelector('p')?.getAttribute('data-mode')).toBe('guided');
    const value = host.querySelector('p')!.textContent;
    await act(async () => (host.querySelectorAll('button')[1] as HTMLButtonElement).click());
    expect(host.querySelector('p')!.textContent).toBe(value);
    expect(localStorage.getItem('trustlaunch.presentation')).toBe('advanced');
    expect(host.querySelectorAll('button')[1].getAttribute('aria-pressed')).toBe('true');
    await act(async () => root.render(<GuidedModeProvider key="reload"><View/></GuidedModeProvider>));
    expect(host.querySelector('p')?.getAttribute('data-mode')).toBe('advanced');
  } finally {await act(async () => root.unmount());host.remove();localStorage.clear();}
});
it('remembers onboarding dismissal and keeps a reusable reopen entry', async () => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  localStorage.clear();
  const {Onboarding} = await import('./GuidedMode');
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(<Onboarding/>));
    expect(host.textContent).toContain('Chào mừng đến TrustLaunch');
    await act(async () => host.querySelector('button')!.click());
    expect(localStorage.getItem('trustlaunch.onboarding')).toBe('seen');
    await act(async () => root.render(<Onboarding key="reload"/>));
    expect(host.textContent).not.toContain('Chào mừng đến TrustLaunch');
    expect(host.textContent).toContain('Xem hướng dẫn');
    await act(async () => host.querySelector('button')!.click());
    expect(host.textContent).toContain('Chào mừng đến TrustLaunch');
  } finally {await act(async () => root.unmount());host.remove();localStorage.clear();}
});
it('waits for a delayed portal slot without painting onboarding in the header or losing dismissal', async () => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});localStorage.clear();
  const {Onboarding} = await import('./GuidedMode');
  const host = document.createElement('div');document.body.append(host);const root = createRoot(host);
  let slot: HTMLDivElement | undefined;
  try {
    await act(async () => root.render(<Onboarding portalTarget="delayed-home-slot"/>));
    expect(host.textContent).toBe('');
    await act(async () => {slot = document.createElement('div');slot.id = 'delayed-home-slot';document.body.append(slot);await new Promise(resolve => setTimeout(resolve, 0));});
    expect(host.textContent).toBe('');expect(slot!.textContent).toContain('Chào mừng đến TrustLaunch');
    await act(async () => slot!.querySelector('button')!.click());
    expect(localStorage.getItem('trustlaunch.onboarding')).toBe('seen');expect(slot!.textContent).toContain('Xem hướng dẫn');
    await act(async () => slot!.querySelector('button')!.click());expect(slot!.textContent).toContain('Chào mừng đến TrustLaunch');
  } finally {await act(async () => root.unmount());slot?.remove();host.remove();localStorage.clear();}
});
