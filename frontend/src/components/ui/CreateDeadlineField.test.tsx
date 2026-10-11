// @vitest-environment happy-dom
import React, {act, useState} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {CreateDeadlineField} from './CreateDeadlineField';
import {CreateStepper} from './CreateStepper';
import {localDeadline} from './createDeadline';
let root: Root;
const emitted = vi.fn();
function Harness({initial = ''}: {initial?: string}) {
  const [value, setValue] = useState(initial);
  return <CreateDeadlineField label="Hạn huy động" value={value} onChange={next => {setValue(next);emitted(next);}}/>;
}
beforeEach(() => {Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});document.body.innerHTML='<div id="root"></div>';root=createRoot(document.getElementById('root')!);emitted.mockClear();vi.useFakeTimers();vi.setSystemTime(new Date(2026, 9, 11, 10));});
afterEach(async () => {await act(async () => root.unmount());vi.useRealTimers();});
async function click(text: string) {await act(async () => [...document.querySelectorAll('button')].find(node => node.textContent === text)!.click());}
async function edit(placeholder: string, text: string) {const node=document.querySelector<HTMLInputElement>(`input[placeholder="${placeholder}"]`)!;await act(async () => {Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(node,text);node.dispatchEvent(new Event('input',{bubbles:true}));});}
it.each([3,7,14,30])('selects +%i days via real buttons and shows human confirmation', async days => {
  await act(async () => root.render(<Harness/>));await click(`+${days} ngày`);
  expect(emitted).toHaveBeenLastCalledWith(String(Math.floor(new Date(2026,9,11+days,23,59).getTime()/1000)));
  expect(document.querySelector(`[aria-pressed="true"]`)?.textContent).toBe(`+${days} ngày`);
  expect(document.querySelector('[role="status"]')?.textContent).toContain('lúc 23:59');
  expect(document.body.textContent).not.toMatch(/Unix|IPFS|metadata|AM\/PM/);
  expect(document.querySelector('input[type="datetime-local"]')).toBeNull();
});
it('supports custom date, 24-hour time, accessible errors and never retains a stale valid timestamp', async () => {
  await act(async () => root.render(<Harness/>));await click('Tùy chọn');
  expect(document.querySelector('[role="alert"]')?.textContent).toBe('Hãy chọn ngày kết thúc đợt gọi vốn.');
  await edit('DD/MM/YYYY','18102026');await edit('23:59','1700');
  expect(emitted).toHaveBeenLastCalledWith(localDeadline('18/10/2026','17:00'));
  await edit('DD/MM/YYYY','10/10/2026');
  expect(document.querySelector('[role="alert"]')?.textContent).toContain('Ngày này đã qua');
  const date = document.querySelector<HTMLInputElement>('input[placeholder="DD/MM/YYYY"]')!;
  expect(date.getAttribute('aria-invalid')).toBe('true');
  expect(date.getAttribute('aria-describedby')).toContain(document.querySelector('[role="alert"]')!.id);
  await edit('DD/MM/YYYY','31/02/2026');expect(emitted).toHaveBeenLastCalledWith('NaN');
  await edit('DD/MM/YYYY','18/10/2026');await edit('23:59','2460');expect(emitted).toHaveBeenLastCalledWith('NaN');
  await edit('DD/MM/YYYY','');expect(emitted).toHaveBeenLastCalledWith('');
});
it('does not round or rewrite a restored canonical deadline containing seconds', async () => {
  const initial = String(Math.floor(new Date(2026,9,18,17,30,47).getTime()/1000));
  await act(async () => root.render(<Harness initial={initial}/>));expect(emitted).not.toHaveBeenCalled();
  expect(document.querySelector<HTMLInputElement>('input[placeholder="23:59"]')!.value).toBe('17:30');
});
it('keeps external draft discard synchronized with the custom control', async () => {
  const change = vi.fn();await act(async () => root.render(<CreateDeadlineField label="Hạn huy động" value={localDeadline('18/10/2026','17:00')} onChange={change}/>));
  await act(async () => root.render(<CreateDeadlineField label="Hạn huy động" value="" onChange={change}/>));
  expect(document.querySelector<HTMLInputElement>('input[placeholder="DD/MM/YYYY"]')!.value).toBe('');expect(change).not.toHaveBeenCalled();
});
it('shows reached live steps without inventing completion and preserves mobile jump navigation', async () => {
  const jump=vi.fn(),labels=['Thông tin dự án','Gọi vốn','Cột mốc','Reviewer','Kiểm tra & tạo'];
  await act(async () => root.render(<CreateStepper labels={labels} current={1} onStep={jump}/>));
  expect(document.querySelectorAll('.create-step-connector')).toHaveLength(4);
  expect(document.querySelector('[aria-current="step"]')?.textContent).toBe('2. Gọi vốn');
  expect(document.querySelectorAll('button')).toHaveLength(5);
  expect(document.querySelectorAll('.lucide-check')).toHaveLength(0);
  await click('5. Kiểm tra & tạo');expect(jump).toHaveBeenLastCalledWith(4);
  const select=document.querySelector('select')!;await act(async () => {select.value='2';select.dispatchEvent(new Event('change',{bubbles:true}));});expect(jump).toHaveBeenLastCalledWith(2);
});
it('retains the demo route noninteractive stepper and its known completion state', async () => {
  await act(async () => root.render(<CreateStepper labels={['Thông tin','Gọi vốn','Cột mốc','Kiểm tra']} current={2} completed={i=>i<2}/>));
  expect(document.querySelectorAll('button')).toHaveLength(0);expect(document.querySelector('select')).toBeNull();
  expect(document.querySelectorAll('.lucide-check')).toHaveLength(2);
});
