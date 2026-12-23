// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter, Route, Routes, useLocation} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {BaseError, ContractFunctionRevertedError, encodeErrorResult} from 'viem';
import {projectRegistryAbi} from '../../blockchain/registry';
import {SepoliaProjectPage} from './SepoliaProjectPage';

const id = `0x${'5'.repeat(64)}` as const;
const mocks = vi.hoisted(() => ({reads: [] as string[], onV1: true, v1: ''}));
vi.mock('../../blockchain/deploymentBundle.json', async () => ({default: (await import('../../blockchain/deployments.test-support')).v2TestBundle()}));
vi.mock('../../blockchain/config', async original => {
  const real = await original<typeof import('../../blockchain/config')>();
  mocks.v1 = real.REMEDIATED_STACK.registry;
  return {...real, readRegistryConfig: (release?: string) => release === 'v1'
    ? {chainId: 11155111, rpcUrl: 'https://rpc.invalid', registryAddress: real.REMEDIATED_STACK.registry, registryDeploymentBlock: 1n, mockUSDCAddress: real.REMEDIATED_STACK.token} : real.readRegistryConfig('v2')};
});
vi.mock('../../blockchain/registryGateway', () => ({RegistryGateway: class {
  constructor(public config: {registryAddress: string}) {}
  async readProject() {
    mocks.reads.push(this.config.registryAddress);
    // The first v1 read is the lookup before the redirect; the page that opens afterwards may keep loading.
    if (this.config.registryAddress === mocks.v1 && mocks.onV1) return mocks.reads.filter(x => x === mocks.v1).length === 1 ? {projectId: id} : new Promise(() => {});
    throw unknown();
  }
  readVerifiedMetadata = async () => {throw Error('fixture');};
}}));
vi.mock('../../blockchain/historicalSnapshot', async original => ({...await original<typeof import('../../blockchain/historicalSnapshot')>(), loadHistoricalSnapshot: async () => {throw Error('fixture');}}));
const unknown = () => new BaseError('unknown', {cause: new ContractFunctionRevertedError({abi: projectRegistryAbi, functionName: 'getProject', data: encodeErrorResult({abi: projectRegistryAbi, errorName: 'UnknownProject', args: [id]} as never)})});

let root: Root, where = '';
function Where() {const l = useLocation(); where = l.pathname + l.search + l.hash; return null;}
beforeEach(() => {Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); sessionStorage.clear(); mocks.reads = []; mocks.onV1 = true; document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);});
afterEach(async () => {await act(async () => root.unmount()); document.body.innerHTML = '';});
const open = async (path: string) => {
  await act(async () => root.render(<MemoryRouter initialEntries={[path]}><Where/><Routes><Route path="/sepolia/projects/:projectId" element={<SepoliaProjectPage/>}/></Routes></MemoryRouter>));
  await act(async () => {await new Promise(resolve => setTimeout(resolve, 30));});
};
it('a project on neither release stays on v2 and offers the v1 lookup', async () => {
  mocks.onV1 = false; await open(`/sepolia/projects/${id}`);
  expect(where).toBe(`/sepolia/projects/${id}`); expect(document.body.textContent).toContain('Dự án này không có trên bản v2');
  expect([...document.querySelectorAll('a')].some(a => a.getAttribute('href') === `/sepolia/projects/${id}?registry=v1`)).toBe(true);
});
it('an old link without a Registry opens on v1 when v1 has the project, keeping its query and hash', async () => {
  await open(`/sepolia/projects/${id}?from=reviewer#review`);
  expect(where).toBe(`/sepolia/projects/${id}?from=reviewer&registry=v1#review`);
  expect(document.querySelector('[data-release-state="superseded"]')).not.toBeNull();
});
it('a link that names v2 is never moved to v1', async () => {
  await open(`/sepolia/projects/${id}?registry=v2`);
  expect(where).toBe(`/sepolia/projects/${id}?registry=v2`); expect(mocks.reads).not.toContain(mocks.v1);
});
