// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {expect, it, vi} from 'vitest';
import {REMEDIATED_STACK} from '../../blockchain/config';
import {releaseInfo, V2_NOT_DEPLOYED_TEXT} from '../../blockchain/releases';
import {ReleaseNotice, ReleaseSwitch} from './ReleaseNotice';
import {registrySource, withRelease} from './releaseRoute';

// A chain index without v2, independent of what the committed bundle says later.
vi.mock('../../blockchain/deploymentBundle.json', () => ({default: {schemaVersion: 1, chains: {11155111: {current: 'v1', v1: 'sepolia/manifest.json', v2: null}}}}));

it('before the v2 deployment: v1 stays the default, v2 cannot be selected, and the page says v2 is not deployed', async () => {
  expect(registrySource(new URLSearchParams())).toBe('v1');
  expect(registrySource(new URLSearchParams('registry=v2'))).toBe('unknown');
  expect(withRelease('/sepolia/projects', 'v1')).toBe('/sepolia/projects');
  const info = releaseInfo({chainId: 11155111, registryAddress: REMEDIATED_STACK.registry});
  expect(info).toMatchObject({release: 'v1', superseded: false});
  Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true});
  const host = document.createElement('div'), root = createRoot(host);
  await act(async () => root.render(<MemoryRouter><ReleaseNotice info={info}/><ReleaseSwitch path="/sepolia/projects" release="v1"/></MemoryRouter>));
  expect(host.textContent).toContain(V2_NOT_DEPLOYED_TEXT); expect(host.textContent).not.toContain('đã được thay thế');
  expect(host.querySelector('nav')).toBeNull();
  await act(async () => root.unmount());
});
