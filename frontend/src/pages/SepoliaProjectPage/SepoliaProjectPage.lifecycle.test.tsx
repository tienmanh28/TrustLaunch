// @vitest-environment happy-dom
import React, {StrictMode, act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {createMemoryRouter, RouterProvider, MemoryRouter, Route, Routes} from 'react-router-dom';
import {writeCachedProject} from '../../blockchain/readCache';
import type {RegistryGateway} from '../../blockchain/registryGateway';
import {SepoliaProjectPage} from './SepoliaProjectPage';

const mocks = vi.hoisted(() => ({config: undefined as unknown, gateway: undefined as unknown as RegistryGateway}));
vi.mock('../../blockchain/config', async original => ({
  ...await original<typeof import('../../blockchain/config')>(), readRegistryConfig: () => mocks.config,
}));
vi.mock('../../blockchain/registryGateway', async original => ({
  ...await original<typeof import('../../blockchain/registryGateway')>(),
  RegistryGateway: class { constructor() { return mocks.gateway; } },
}));
vi.mock('../../blockchain/readModel', () => ({indexedActivity: vi.fn(async () => ({items: [], indexedBlock: 120n}))}));
vi.mock('../SepoliaEscrowPage/SepoliaEscrowPage', () => ({SepoliaEscrowPage: ({registryVerified, onSnapshotReady}: {
  registryVerified: boolean; onSnapshotReady: () => void;
}) => {
  React.useEffect(() => { onSnapshotReady(); }, [onSnapshotReady]);
  return <div data-testid="escrow" data-verified={registryVerified} />;
}}));

const id = `0x${'a'.repeat(64)}` as const;
const config = {chainId: 11155111 as const, registryAddress: `0x${'4'.repeat(40)}` as const,
  registryDeploymentBlock: 90n, mockUSDCAddress: `0x${'2'.repeat(40)}` as const};
const project = {projectId: id, creator: `0x${'5'.repeat(40)}` as const,
  escrow: `0x${'3'.repeat(40)}` as const, slugHash: `0x${'6'.repeat(64)}` as const,
  metadataHash: `0x${'7'.repeat(64)}` as const, metadataURI: 'ipfs://metadata', snapshotBlock: 120n};
let root: Root;
let resolveProject: (value: typeof project) => void;
let readProject: ReturnType<typeof vi.fn>;

beforeEach(() => {
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  sessionStorage.clear();
  mocks.config = config;
  readProject = vi.fn(() => new Promise<typeof project>(resolve => { resolveProject = resolve; }));
  mocks.gateway = {readProject, readVerifiedMetadata: vi.fn(async () => ({title: 'Project', description: '', milestones: []}))} as unknown as RegistryGateway;
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById('root')!);
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  document.body.innerHTML = '';
});
function page() {
  return <StrictMode><MemoryRouter initialEntries={[`/sepolia/projects/${id}`]}><Routes>
    <Route path="/sepolia/projects/:projectId" element={<SepoliaProjectPage />} />
  </Routes></MemoryRouter></StrictMode>;
}

describe('Sepolia Project Registry lifecycle', () => {
  it('deduplicates StrictMode Registry reads and shows skeleton without cache', async () => {
    await act(async () => { root.render(page()); });
    expect(readProject).toHaveBeenCalledTimes(1);
    expect(document.querySelector('[aria-label="Đang tải bố cục dự án"]')).not.toBeNull();
    await act(async () => { resolveProject(project); });
    expect(document.querySelector('[data-testid="escrow"]')?.getAttribute('data-verified')).toBe('true');
  });

  it('shows cached project immediately but gates escrow actions until Registry verifies', async () => {
    writeCachedProject(config, project);
    await act(async () => { root.render(page()); });
    expect(document.querySelector('[data-testid="escrow"]')?.getAttribute('data-verified')).toBe('false');
    expect(readProject).toHaveBeenCalledTimes(1);
    await act(async () => { resolveProject(project); });
    expect(document.querySelector('[data-testid="escrow"]')?.getAttribute('data-verified')).toBe('true');
  });
});


it('clears the previous project and verified actions when the route parameter changes', async () => {
  const router = createMemoryRouter([{path: '/sepolia/projects/:projectId', element: <SepoliaProjectPage/>}], {initialEntries: [`/sepolia/projects/${id}`]});
  try {
    await act(async () => root.render(<RouterProvider router={router}/>));
    await act(async () => resolveProject(project));
    expect(document.querySelector('[data-testid="escrow"]')?.getAttribute('data-verified')).toBe('true');
    await act(async () => {await router.navigate('/sepolia/projects/invalid');});
    expect(document.querySelector('[data-testid="escrow"]')).toBeNull();
    expect(document.body.textContent).toContain('Mã dự án (project ID) không hợp lệ.');
  } finally {router.dispose();}
});
