// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {expect, it, vi} from 'vitest';
import {RegistryProjectCard, RegistryEmptyState, shortenValue} from './RegistryProjectCard';
import {UNKNOWN_REVIEWER_TEXT, UNTRUSTED_REVIEWER_TEXT, type ReleaseInfo} from '../../blockchain/releases';
import {decodeSnapshot} from '../../blockchain/historicalSnapshot';
import type {OnchainSnapshot} from '../../blockchain/types';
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
    // 30 cards already cover a full page of the list; 100 only made this test time out on a busy machine.
    for (const count of [1, 2, 3, 6, 10, 30]) {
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
    expect(cards[0].querySelector('[aria-label="Mở metadata trong thẻ mới"]')?.getAttribute('href')).toBe(`https://ipfs.filebase.io/ipfs/${record.metadataURI.slice(7)}`);
    const details = host.querySelectorAll('details');
    expect(details[0].open).toBe(false); details[0].open = true; expect(details[1].open).toBe(false);
    for (const value of [record.projectId, record.creator, record.escrow, record.metadataURI]) expect(details[0].textContent).toContain(value);
    await act(async () => root.render(<MemoryRouter><RegistryProjectCard project={{...record, metadataURI: 'javascript:alert(1)'}}/></MemoryRouter>));
    expect(host.querySelector('[aria-label="Mở metadata trong thẻ mới"]')).toBeNull();
    await act(async () => root.render(<MemoryRouter><RegistryProjectCard project={{projectId: 'demo-slug' as `0x${string}`}}/></MemoryRouter>));
    expect(host.querySelector('.registry-view-project')).toBeNull();
    await act(async () => root.render(<MemoryRouter><RegistryProjectCard project={record}/></MemoryRouter>));
    copy.mockRejectedValueOnce(new Error('Unavailable'));
    await act(async () => (host.querySelector('[aria-label="Copy project ID"]') as HTMLButtonElement).click());
    expect(host.querySelector('[role="status"]')?.textContent).toContain('Copy unavailable');
    await act(async () => root.render(<RegistryEmptyState/>));
    expect(host.textContent).toContain('Chưa có dự án nào.');
  } finally {await act(async () => root.unmount()); host.remove(); vi.unstubAllGlobals();}
});

it('keeps fixture values and full technical prose while simplifying Beginner cards and showing exact Expert funding', async () => {
  const {GuidedModeProvider, ModeToggle} = await import('../guided/GuidedMode');
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host);
  const state = JSON.parse(JSON.stringify(snapshot.projects[1].state), (_, value) => value?.__bigint !== undefined ? BigInt(value.__bigint) : value);
  const record = snapshot.projects[1].record as unknown as Parameters<typeof RegistryProjectCard>[0]['project'];
  const description = `A concise project summary. Registry: ${record.creator}. ReviewCoordinator and ReviewerStaking details remain available.`;
  localStorage.setItem('trustlaunch.presentation', 'guided');
  try {
    for (const projectState of [0, 1, 2, 3]) {
      const fixture = {...state, projectState, fundingGoal: 1n, totalContributed: projectState === 0 ? 0n : 1n, milestones: [{...state.milestones[0], state: projectState === 3 ? 5 : 2}]};
      const before = JSON.stringify(fixture, (_, value) => typeof value === 'bigint' ? value.toString() : value);
      await act(async () => root.render(<MemoryRouter><GuidedModeProvider key={projectState}><ModeToggle/><RegistryProjectCard project={record} summary={{state: fixture, metadata: {version:1, title:'Acceptance fixture', description, milestones:[]}}}/></GuidedModeProvider></MemoryRouter>));
      const card = host.querySelector('article')!;
      const panel = card.querySelector('details')!;
      expect(panel.open).toBe(false);
      expect(card.querySelector('.registry-card-description')?.textContent).toBe('A concise project summary.');
      expect(panel.textContent).toContain('A concise project summary.');
      expect(panel.textContent).toContain('ReviewCoordinator and ReviewerStaking details remain available.');
      expect(panel.querySelector('.description-fields dt')?.textContent).toBe('Registry');
      expect(panel.querySelector('.description-fields dd details code')?.textContent).toBe(record.creator);
      expect(panel.textContent).toContain(record.creator!);
      expect(panel.textContent).toContain('0,000001');
      expect(card.querySelector('.project-card-status')?.textContent).toBe(['Đang gọi vốn','Đang thực hiện','Đã mở hoàn tiền','Đã hoàn tất'][projectState]);
      expect(card.querySelector('.project-card-progress')?.textContent).toContain(`${projectState === 3 ? 1 : 0} / 1 hoàn thành`);
      if (projectState !== 0) expect(card.querySelector('.project-card-progress')?.textContent).toContain('Đã gọi đủ vốn');
      await act(async () => [...host.querySelectorAll('button')].find(button => button.textContent === 'Chuyên gia')!.click());
      expect(card.querySelector('.project-card-progress')?.textContent).toContain('0,000001 mUSDC');
      expect(JSON.stringify(fixture, (_, value) => typeof value === 'bigint' ? value.toString() : value)).toBe(before);
      localStorage.setItem('trustlaunch.presentation', 'guided');
    }
  } finally {await act(async () => root.unmount()); host.remove(); localStorage.removeItem('trustlaunch.presentation');}
});


it.each([
  ['0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38', 'Chương trình tài trợ nghiên cứu', 'D2', 'Tài trợ theo từng cột mốc với bằng chứng có thể kiểm chứng, hỗ trợ các dự án nghiên cứu và phát triển ý tưởng mới.'],
  ['0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840', 'Quỹ đổi mới cộng đồng', 'D2-M', 'Hỗ trợ các ý tưởng và dự án đổi mới từ cộng đồng, với Reviewer đánh giá theo tiêu chí từng cột mốc; khác địa chỉ không bảo đảm độc lập danh tính.'],
])('uses display copy for %s while preserving provenance, routes and changing real states', async (id, title, fixtureLabel, displayDescription) => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host);
  const base = JSON.parse(JSON.stringify(snapshot.projects[1].state), (_, value) => value?.__bigint !== undefined ? BigInt(value.__bigint) : value);
  const project = JSON.parse(JSON.stringify({...snapshot.projects[1].record, projectId: id}), (_, value) => value?.__bigint !== undefined ? BigInt(value.__bigint) : value) as Parameters<typeof RegistryProjectCard>[0]['project'];
  const metadata = Object.freeze({version: 1 as const, title: 'Canonical title from verified metadata', description: 'Original description retained verbatim.', milestones: []});
  try {
    for (const [projectState, milestoneState, sentence] of [
      [3, 5, 'Tất cả milestone đã hoàn tất'], [1, 2, 'Reviewer đang xác minh bằng chứng'],
      [1, 1, 'Xem bằng chứng và trạng thái reviewer trong dự án'], [1, 4, 'Xem bằng chứng và trạng thái reviewer trong dự án'],
      [2, 6, 'Có thể yêu cầu hoàn vốn'], [0, 0, 'Đang gọi vốn'],
    ] as const) {
      const state = {...base, projectState, milestones: [{...base.milestones[0], state: milestoneState}]};
      const before = JSON.stringify({project, metadata, state}, (_, value) => typeof value === 'bigint' ? value.toString() : value);
      await act(async () => root.render(<MemoryRouter><RegistryProjectCard project={project} summary={{metadata, state}}/></MemoryRouter>));
      expect(host.querySelector('h3')?.textContent).toBe(title);
      expect(host.querySelector('.registry-card-description')?.textContent).toBe(displayDescription);
      expect(host.querySelector('.project-card-current-step')?.textContent).toBe(sentence);
      expect(host.querySelector('.project-card-status')?.textContent).toBe(['Đang gọi vốn','Đang thực hiện','Đã mở hoàn tiền','Đã hoàn tất'][projectState]);
      expect(host.querySelector('.registry-view-project')?.getAttribute('href')).toBe(`/sepolia/projects/${id}`);
      const technical = host.querySelector('details')!;
      expect(technical.open).toBe(false);
      for (const value of [fixtureLabel, metadata.title, metadata.description, id, project.creator!, project.escrow!, project.metadataURI!]) expect(technical.textContent).toContain(value);
      expect(host.querySelector('header')?.textContent).not.toContain(fixtureLabel);
      expect(JSON.stringify({project, metadata, state}, (_, value) => typeof value === 'bigint' ? value.toString() : value)).toBe(before);
    }
    await act(async () => root.render(<MemoryRouter><RegistryProjectCard project={project}/></MemoryRouter>));
    expect(host.querySelector('h3')?.textContent).toBe(title);
    expect(host.querySelector('.project-card-current-step')?.textContent).toContain('Chưa có tiến độ đã xác minh');
    expect(host.querySelector('.project-card-status')).toBeNull();
  } finally {await act(async () => root.unmount()); host.remove();}
});
it('marks a superseded deployment and warns when the reviewer is not the TrustLaunch Coordinator', async () => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  const stack = {registry: '0x1111111111111111111111111111111111111111', coordinator: '0x2222222222222222222222222222222222222222'} as const;
  const release = {release: 'v1', superseded: true, ...stack} as const;
  const raw = decodeSnapshot(JSON.stringify(snapshot.projects[0].state)) as OnchainSnapshot;
  const host = document.createElement('div'), root = createRoot(host);
  const show = (state: OnchainSnapshot, info: ReleaseInfo) => act(async () => root.render(<MemoryRouter><RegistryProjectCard project={{projectId: `0x${'1'.repeat(64)}`}} summary={{state}} release={info}/></MemoryRouter>));
  const warning = () => host.querySelector('.registry-card-warning')?.textContent;
  await show({...raw, reviewer: stack.coordinator, enrollmentRegistry: stack.registry}, release);
  expect(host.textContent).toContain('v1 · đã được thay thế'); expect(warning()).toBeUndefined();
  await show({...raw, reviewer: stack.registry, enrollmentRegistry: stack.registry}, {...release, superseded: false});
  expect(host.textContent).not.toContain('đã được thay thế'); expect(warning()).toBe(UNTRUSTED_REVIEWER_TEXT);
  await show({...raw, reviewer: stack.coordinator, enrollmentRegistry: undefined}, release); expect(warning()).toBe(UNKNOWN_REVIEWER_TEXT);
  await act(async () => root.unmount());
});
