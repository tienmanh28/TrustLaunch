// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {expect, it, vi} from 'vitest';
import {RegistryProjectCard, RegistryEmptyState, shortenValue} from './RegistryProjectCard';
import snapshot from '../../../public/historical/sepolia-v1.json';
it('formats identifiers generically', () => {
  expect(shortenValue('0x' + 'a'.repeat(64), 6, 5)).toBe('0xaaaa...aaaaa');
  expect(shortenValue('short')).toBe('short');
});
it('renders arbitrary counts, copies full values and preserves independent details and routes', async () => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host); const copy = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', {...navigator, clipboard: {writeText: copy}});
  const raw = snapshot.projects[0].record;
  const record = {projectId: raw.projectId as `0x${string}`, creator: raw.creator as `0x${string}`, escrow: raw.escrow as `0x${string}`, metadataURI: raw.metadataURI};
  try {
    for (const count of [1, 2, 3, 6, 10, 100]) {
      await act(async () => root.render(<MemoryRouter>{Array.from({length: count}, (_, i) => <RegistryProjectCard key={i} project={{...record, projectId: `0x${i.toString(16).padStart(64, '0')}`}} legacy/>)}</MemoryRouter>));
      expect(host.querySelectorAll('article')).toHaveLength(count);
    }
    await act(async () => root.render(<MemoryRouter><RegistryProjectCard project={record} legacy/><RegistryProjectCard project={record}/></MemoryRouter>));
    const cards = host.querySelectorAll('article');
    for (const [label, value] of [['project ID', record.projectId], ['Creator address', record.creator], ['Escrow address', record.escrow], ['metadata URI', record.metadataURI]]) {
      await act(async () => (cards[0].querySelector(`[aria-label="Copy ${label}"]`) as HTMLButtonElement).click());
      expect(copy).toHaveBeenLastCalledWith(value);
    }
    expect(cards[0].querySelector('[role="status"]')?.textContent).toBe('Copied');
    expect(cards[0].querySelector('.registry-view-project')?.getAttribute('href')).toBe(`/sepolia/projects/${record.projectId}?registry=legacy`);
    expect(cards[1].querySelector('.registry-view-project')?.getAttribute('href')).toBe(`/sepolia/projects/${record.projectId}`);
    expect(cards[0].querySelector('[aria-label="Open metadata in a new tab"]')?.getAttribute('href')).toBe(`https://lime-active-goose-564.mypinata.cloud/ipfs/${record.metadataURI.slice(7)}`);
    const details = host.querySelectorAll('details');
    expect(details[0].open).toBe(false); details[0].open = true; expect(details[1].open).toBe(false);
    for (const value of [record.projectId, record.creator, record.escrow, record.metadataURI]) expect(details[0].textContent).toContain(value);
    await act(async () => root.render(<MemoryRouter><RegistryProjectCard project={{...record, metadataURI: 'javascript:alert(1)'}}/></MemoryRouter>));
    expect(host.querySelector('[aria-label="Open metadata in a new tab"]')).toBeNull();
    await act(async () => root.render(<MemoryRouter><RegistryProjectCard project={{projectId: 'demo-slug' as `0x${string}`}}/></MemoryRouter>));
    expect(host.querySelector('.registry-view-project')).toBeNull();
    await act(async () => root.render(<MemoryRouter><RegistryProjectCard project={record}/></MemoryRouter>));
    copy.mockRejectedValueOnce(new Error('Unavailable'));
    await act(async () => (host.querySelector('[aria-label="Copy project ID"]') as HTMLButtonElement).click());
    expect(host.querySelector('[role="status"]')?.textContent).toContain('Copy unavailable');
    await act(async () => root.render(<RegistryEmptyState/>));
    expect(host.textContent).toContain('No registry projects found.');
  } finally {await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals();}
});
