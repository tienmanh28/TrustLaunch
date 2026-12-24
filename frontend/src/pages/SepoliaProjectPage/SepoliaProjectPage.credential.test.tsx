// @vitest-environment happy-dom
import {act, useEffect, useState} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {SepoliaProjectPage} from './SepoliaProjectPage';

const id = `0x${'5'.repeat(64)}` as const, address = `0x${'1'.repeat(40)}` as const;
const mocks = vi.hoisted(() => ({mounts: 0, reads: [] as {resolve: (value: unknown) => void; reject: (cause: Error) => void}[]}));
vi.mock('../../blockchain/config', async original => ({...await original<typeof import('../../blockchain/config')>(),
  readRegistryConfig: () => ({chainId: 11155111, rpcUrl: 'https://rpc.invalid', registryAddress: `0x${'2'.repeat(40)}`, registryDeploymentBlock: 1n, mockUSDCAddress: `0x${'3'.repeat(40)}`})}));
vi.mock('../../blockchain/registryGateway', () => ({RegistryGateway: class {
  publicClient = {};
  readProject = () => new Promise((resolve, reject) => {mocks.reads.push({resolve, reject});});
  readVerifiedMetadata = async () => {throw Error('fixture');};
}}));
vi.mock('../../blockchain/historicalSnapshot', async original => ({...await original<typeof import('../../blockchain/historicalSnapshot')>(), loadHistoricalSnapshot: async () => {throw Error('fixture');}}));
vi.mock('../SepoliaEscrowPage/SepoliaEscrowPage', () => ({SepoliaEscrowPage: () => null}));
vi.mock('../../features/reviewer/ReviewerHistoryPanel', () => ({ReviewerHistoryPanel: () => null}));
vi.mock('../../features/reviewer/ProjectReviewerPanel', () => ({ProjectReviewerPanel: ({onRefresh}: {onRefresh: () => void}) => <button data-testid="refresh" onClick={onRefresh}/>}));
vi.mock('../../features/credential/CredentialPanel', () => ({CredentialPanel: () => {
  const [open, setOpen] = useState(false);
  useEffect(() => {mocks.mounts++;}, []);
  return <><button data-testid="mint" onClick={() => setOpen(true)}/>{open && <div role="dialog"/>}</>;
}}));

let root: Root;
beforeEach(() => {Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); sessionStorage.clear(); mocks.mounts = 0; mocks.reads = []; document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);});
afterEach(async () => {await act(async () => root.unmount()); document.body.innerHTML = '';});
const click = (testId: string) => act(async () => document.querySelector<HTMLElement>(`[data-testid="${testId}"]`)!.click());
const record = {projectId: id, creator: address, escrow: address, metadataURI: 'ipfs://x', metadataHash: id, createdAt: 1n, snapshotBlock: 1n};
const open = async () => {
  await act(async () => root.render(<MemoryRouter initialEntries={[`/sepolia/projects/${id}`]}><Routes><Route path="/sepolia/projects/:projectId" element={<SepoliaProjectPage/>}/></Routes></MemoryRouter>));
  expect(document.querySelector('[data-testid="mint"]')).toBeNull(); // nothing before the first verified read
  await act(async () => mocks.reads[0].resolve(record));
  await click('mint');
};

it('keeps the mint dialog open while the page re-reads the project', async () => {
  await open(); await click('refresh');
  expect(mocks.reads).toHaveLength(2);
  expect(document.querySelector('[role="dialog"]')).not.toBeNull();
  await act(async () => mocks.reads[1].resolve(record));
  expect(document.querySelector('[role="dialog"]')).not.toBeNull(); expect(mocks.mounts).toBe(1);
});
it('removes the credential panel when the re-read fails', async () => {
  await open(); await click('refresh');
  await act(async () => mocks.reads[1].reject(Error('rpc down')));
  expect(document.querySelector('[data-testid="mint"]')).toBeNull(); expect(document.querySelector('[role="dialog"]')).toBeNull();
});
