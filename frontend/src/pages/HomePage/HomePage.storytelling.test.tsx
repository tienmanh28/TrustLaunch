// @vitest-environment happy-dom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {HomePage} from './HomePage';
import {HomeProblemCases} from './HomeProblemCases';
import {GuidedModeProvider} from '../../features/guided/GuidedMode';
const mocks = vi.hoisted(() => ({read: vi.fn(), metadata: vi.fn(), state: vi.fn()}));
vi.mock('../../features/projects/ProjectContext', () => ({useProjects: () => ({projects: []})}));
vi.mock('../../blockchain/config', () => ({readRegistryConfig: () => ({chainId: 11155111}), chainLabel: () => 'Sepolia', escrowConfigForProject: () => ({})}));
vi.mock('../../blockchain/registryGateway', () => ({RegistryGateway: class {config = {chainId: 11155111}; readProject = mocks.read; readVerifiedMetadata = mocks.metadata;}}));
vi.mock('../../blockchain/gateway', () => ({SepoliaGateway: class {read = mocks.state;}}));
vi.mock('../../blockchain/historicalSnapshot', () => ({loadHistoricalSnapshot: async () => {throw Error('Unavailable');}}));
vi.mock('../../blockchain/readModel', async original => ({...await original<typeof import('../../blockchain/readModel')>(), discoverProjects: async () => ({source: 'rpc', page: {projectIds: ['0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38','0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840'], total: 2n, snapshotBlock: 321n}, projects: [], notice: ''})}));
let root: Root;
beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); localStorage.clear();
  document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);
  mocks.read.mockImplementation(async projectId => ({projectId, escrow: `0x${'b'.repeat(40)}`}));
  mocks.metadata.mockRejectedValue(new Error('Unavailable'));
  mocks.state.mockResolvedValue({projectState: 1, totalContributed: 100_000_000n, fundingGoal: 200_000_000n, milestones: [{state: 2}]});
});
afterEach(async () => {await act(async () => root.unmount()); vi.restoreAllMocks(); vi.resetAllMocks(); delete document.documentElement.dataset.theme;});
async function render() {await act(async () => root.render(<MemoryRouter><GuidedModeProvider><HomePage/></GuidedModeProvider></MemoryRouter>));}
it('explains the problem and workflow before projects, research and role actions', async () => {
  await render();
  expect([...document.querySelectorAll('.home-primary > section')].map(el => el.getAttribute('aria-labelledby') || el.getAttribute('aria-label'))).toEqual(['home-hero-title','home-problem-title','home-why-title','home-how-title','Khám phá dự án','home-research-title','home-roles-title']);
  const links = document.querySelectorAll('.home-hero a'); expect(links).toHaveLength(1);
  expect(links[0].textContent).toContain('Tìm hiểu TrustLaunch'); expect(links[0].getAttribute('href')).toBe('#real-world-problem');
  expect(document.querySelector('#real-world-problem')?.getAttribute('tabindex')).toBe('-1');
  expect(document.querySelectorAll('h1')).toHaveLength(1); expect(document.querySelectorAll('.home-story-steps > li')).toHaveLength(5);
});
it('provides primary-source links, attributes allegations and states protocol limits', async () => {
  await render();
  const links = [...document.querySelectorAll<HTMLAnchorElement>('.home-case-source a')];
  expect(links.map(a => a.href)).toEqual(['https://www.justice.gov/usao-sdny/pr/three-united-kingdom-nationals-charged-connection-evolved-apes-nft-scam','https://www.justice.gov/criminal/criminal-vns/case/united-states-v-le-ahn-tuan','https://www.chainalysis.com/blog/2021-crypto-scam-revenues/']);
  for (const link of links) {expect(link.textContent).toBe('Xem nguồn ↗'); expect(link.target).toBe('_blank'); expect(link.rel).toContain('noopener'); expect(link.getAttribute('aria-label')).toContain('mở tab mới');}
  expect(document.querySelector('.home-case-legal')?.textContent).toContain('không được trình bày như phán quyết kết tội');
  expect(document.querySelector('.home-risk-note')?.textContent).toContain('không bảo đảm dự án thành công');
  expect(document.querySelector('.home-story-steps li:last-child')?.textContent).toContain('Phần chưa giải ngân có thể được hoàn theo trạng thái dự án');
});
it('retains real discovery and cards, exact project copy, IDs, amounts and technical disclosure', async () => {
  await render(); const section = document.querySelector('.home-projects-section')!;
  expect(section.querySelector('h2')?.textContent).toBe('Khám phá dự án trên testnet');
  expect(section.textContent).toContain('Xem tiến độ và bằng chứng trước khi tham gia.');
  expect([...section.querySelectorAll('.registry-card h3')].map(el => el.textContent)).toEqual(['Chương trình tài trợ nghiên cứu','Quỹ đổi mới cộng đồng']);
  expect([...section.querySelectorAll('.registry-view-project')].map(el => el.getAttribute('href'))).toEqual(['/sepolia/projects/0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38','/sepolia/projects/0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840']);
  expect(section.querySelectorAll('.registry-technical:not([open])')).toHaveLength(2); expect(section.textContent).toContain('100 / 200 mUSDC');
  expect(mocks.state).toHaveBeenCalledTimes(2); expect(mocks.state).toHaveBeenCalledWith(undefined,321n);
});
it('preserves late role destinations, research, demo and advanced education', async () => {
  localStorage.setItem('trustlaunch.presentation','advanced'); await render();
  expect([...document.querySelectorAll('.home-role-card a')].map(a => a.getAttribute('href'))).toEqual(['/sepolia/create','/sepolia/projects','/sepolia/reviewer']);
  for (const path of ['/research','/explore','/create']) expect(document.querySelector(`a[href="${path}"]`)).not.toBeNull();
  expect(document.querySelector('#how-it-works-details')?.hasAttribute('open')).toBe(true);
  expect(document.querySelector('.home-demo-disclosure')?.hasAttribute('open')).toBe(false);
});
it.each(['light','dark'])('keeps narrative/card semantics in %s theme', async theme => {
  document.documentElement.dataset.theme = theme; await render();
  expect(document.querySelectorAll('.home-case-card')).toHaveLength(3); expect(document.querySelectorAll('.registry-card')).toHaveLength(2);
  expect(document.querySelector('.home-story-steps')?.tagName).toBe('OL'); expect(document.querySelectorAll('.home-role-card a')).toHaveLength(3);
});
it('renders editorial cases without network or wallet requests', async () => {
  const fetch = vi.spyOn(globalThis,'fetch'); const request = vi.fn(); vi.stubGlobal('ethereum',{request});
  try {await act(async () => root.render(<HomeProblemCases/>)); expect(fetch).not.toHaveBeenCalled(); expect(request).not.toHaveBeenCalled();}
  finally {vi.unstubAllGlobals();}
});
