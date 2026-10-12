// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {HomeProblemCases} from './HomeProblemCases';
import {Modal} from '../../components/ui/Modal';
import {homepageCases} from './homepageCases';
import {SourceEvidenceModal} from './SourceEvidenceModal';
import {evidenceDate, primaryReadingSource, sourcesForCase, sourceTypeLabels} from './evidenceSources';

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

it.each(homepageCases)('opens an attributed Evidence Hub for $name with a tested article and supporting sources', async item => {
  await render();await click(sourceButtons()[homepageCases.indexOf(item)]);
  const dialog = document.querySelector('[role="dialog"]')!;
  const primary = primaryReadingSource(item.id, item.primarySourceId)!;
  expect(dialog.getAttribute('aria-modal')).toBe('true');
  expect(dialog.getAttribute('aria-describedby')).toBeTruthy();
  expect(dialog.textContent).toContain(`Dẫn chứng: ${item.name}`);
  expect(dialog.textContent).toContain(item.story);
  expect(dialog.textContent).toContain(item.promise);
  expect(dialog.textContent).toContain(item.evidenceSummary);
  expect(dialog.textContent).toContain(item.legalContext);
  expect(dialog.textContent).toContain(primary.articleTitle);
  expect(dialog.textContent).toContain(primary.author);
  expect(dialog.textContent).toContain(evidenceDate(primary.publicationDate));
  expect(dialog.textContent).toContain('không bảo đảm mọi URL luôn mở được');
  const links = [...dialog.querySelectorAll<HTMLAnchorElement>('a')];
  const cta = links.find(link => link.textContent?.includes('Đọc bài viết gốc'))!;
  expect(cta.href).toBe(primary.url);
  expect(links).toHaveLength(sourcesForCase(item.id).length);
  expect(links.some(link => link.textContent === link.href)).toBe(false);
  for (const source of sourcesForCase(item.id)) {
    expect(links.some(link=>link.href===source.url)).toBe(true);
    expect(dialog.textContent).toContain(sourceTypeLabels[source.sourceType]);
  }
  for (const link of links) {expect(link.target).toBe('_blank');expect(link.rel).toContain('noopener');expect(link.rel).toContain('noreferrer');}
  expect(document.body.style.position).toBe('fixed');
  expect(document.getElementById('root')?.inert).toBe(true);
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
  expect(document.querySelectorAll('.evidence-supporting .evidence-source-card')).toHaveLength(1);
  delete document.documentElement.dataset.theme;
});

it('uses a readable article fallback when the configured source is restricted or missing',async()=>{
  const item = {...homepageCases[0], primarySourceId:'evolved-doj'};
  await act(async()=>root.render(<SourceEvidenceModal item={item} onClose={()=>{}}/>));
  expect(document.querySelector<HTMLAnchorElement>('[data-modal-footer] a')?.href).toContain('decrypt.co/234302');
  expect(primaryReadingSource(item.id,'missing')?.sourceId).toBe('evolved-decrypt');
});
it('handles missing publication metadata honestly',async()=>{
  await render();await click(sourceButtons()[0]);
  expect(document.querySelector('[role=dialog]')?.textContent).toContain('Ngày công bố chưa xác định');
  expect(evidenceDate(undefined)).toBe('Ngày công bố chưa xác định');
  expect(document.querySelector('[role=dialog]')?.textContent).toContain('Khả năng truy cập chưa xác minh');
});
it('restores body styles and inert state after backdrop dismissal',async()=>{
  document.body.style.overflow='auto';document.body.style.position='relative';
  await render();const opener=sourceButtons()[0];opener.focus();await click(opener);
  await click(document.querySelector('[role=dialog] > [aria-hidden=true]') as HTMLElement);
  expect(document.querySelector('[role=dialog]')).toBeNull();
  expect(document.body.style.overflow).toBe('auto');expect(document.body.style.position).toBe('relative');
  expect(document.getElementById('root')?.inert).not.toBe(true);expect(document.activeElement).toBe(opener);
  document.body.style.overflow='';document.body.style.position='';
});
it('keeps primary recommendations as journalism and ties all sources to relevant case claims',()=>{
  const expected = ['decrypt.co','vnexpress.net','decrypt.co'];
  homepageCases.forEach((item,index)=>{
    const primary=primaryReadingSource(item.id,item.primarySourceId)!;
    expect(new URL(primary.url).hostname).toBe(expected[index]);
    expect(primary.sourceType).toBe('secondary-journalism');
    for(const source of sourcesForCase(item.id)){expect(source.relevantClaims.every(claim=>item.claimIds.some(id=>id===claim))).toBe(true);}
  });
});

it('preserves the existing inline modal mode for unrelated confirmation flows',async()=>{
  await act(async()=>root.render(<Modal isOpen title="Confirm" onClose={()=>{}}>Existing flow</Modal>));
  expect(document.getElementById('root')?.querySelector('[role=dialog]')).not.toBeNull();
  expect(document.getElementById('root')?.inert).not.toBe(true);
  expect(document.body.style.position).not.toBe('fixed');
});

it('does not fabricate a CTA when no readable source exists for the case',async()=>{
  await act(async()=>root.render(<SourceEvidenceModal item={{...homepageCases[0],id:'unresolved-case'}} onClose={()=>{}}/>));
  expect(document.querySelector('[data-modal-footer] a')).toBeNull();
  expect(document.querySelector('[role=dialog]')?.textContent).toContain('Chưa có bài đọc phù hợp được xác minh');
});
