// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {SUPERSEDED_CREATE_TEXT} from '../../blockchain/releases';
import {SepoliaCreateProjectPage} from './SepoliaCreateProjectPage';

vi.mock('../../blockchain/deploymentBundle.json', async () => ({default: (await import('../../blockchain/deployments.test-support')).v2TestBundle()}));
vi.mock('../../blockchain/config', async original => {
  const real = await original<typeof import('../../blockchain/config')>();
  return {...real, readRegistryConfig: (release?: string) => release === 'v1'
    ? {chainId: 11155111, rpcUrl: 'https://rpc.invalid', registryAddress: real.REMEDIATED_STACK.registry, mockUSDCAddress: real.REMEDIATED_STACK.token} : real.readRegistryConfig('v2')};
});
let root: Root;
beforeEach(() => {Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); sessionStorage.clear(); document.body.innerHTML = '<div id="root"></div>'; root = createRoot(document.getElementById('root')!);});
afterEach(async () => {await act(async () => root.unmount()); document.body.innerHTML = '';});
const open = (path: string) => act(async () => root.render(<MemoryRouter initialEntries={[path]}><SepoliaCreateProjectPage/></MemoryRouter>));

it('v1 superseded: no form at all, only the reason and a way to v2', async () => {
  await open('/sepolia/create?registry=v1');
  expect(document.body.textContent).toContain(SUPERSEDED_CREATE_TEXT);
  expect(document.querySelector('form, input, textarea, button:not(.term-trigger)')).toBeNull();
  expect([...document.querySelectorAll('a')].some(a => a.getAttribute('href') === '/sepolia/create')).toBe(true);
});
it('the default form targets v2 and an unknown Registry offers nothing', async () => {
  await open('/sepolia/create');
  expect(document.querySelector('input, textarea')).not.toBeNull(); expect(document.body.textContent).not.toContain('đã được thay thế');
  await act(async () => root.unmount()); root = createRoot(document.getElementById('root')!);
  await open('/sepolia/create?registry=other');
  expect(document.querySelector('[role="alert"]')).not.toBeNull(); expect(document.querySelector('input, textarea')).toBeNull();
});
