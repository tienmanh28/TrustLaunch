// @vitest-environment happy-dom
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {MemoryRouter} from 'react-router-dom';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {readLegacyRegistryConfig, REMEDIATED_STACK} from '../../blockchain/config';
import {V2_TEST_STACK} from '../../blockchain/deployments.test-support';
import {releaseInfo, reviewerWarning, unknownReviewerText, untrustedReviewerText} from '../../blockchain/releases';
import {ReleaseScope, useRelease, useReleasePath} from './ReleaseContext';
import {ReleaseNotice, ReleaseSwitch} from './ReleaseNotice';
import {registrySource, withRelease} from './releaseRoute';

vi.mock('../../blockchain/deploymentBundle.json', async () => ({default: (await import('../../blockchain/deployments.test-support')).v2TestBundle()}));

const query = (text: string) => new URLSearchParams(text);
const v2 = releaseInfo({chainId: 11155111, registryAddress: V2_TEST_STACK.registry});
const v1 = releaseInfo({chainId: 11155111, registryAddress: REMEDIATED_STACK.registry});
const legacy = releaseInfo(readLegacyRegistryConfig()!);

describe('choosing a deployment from the URL once v2 is current', () => {
  it('defaults to v2, reads v1 and legacy only when named, and refuses anything else', () => {
    expect([registrySource(query('')), registrySource(query('registry=v2')), registrySource(query('registry=v1')), registrySource(query('registry=legacy'))]).toEqual(['v2', 'v2', 'v1', 'legacy']);
    for (const value of ['', 'V1', 'v3', REMEDIATED_STACK.registry]) expect(registrySource(query(`registry=${value}`)), value).toBe('unknown');
  });
  it('adds the release to a path without losing its query or hash, and leaves a named Registry alone', () => {
    expect(withRelease('/sepolia/projects', 'v2')).toBe('/sepolia/projects');
    expect(withRelease('/sepolia/projects', 'v1')).toBe('/sepolia/projects?registry=v1');
    expect(withRelease('/sepolia/projects/0x1?from=reviewer#review', 'v1')).toBe('/sepolia/projects/0x1?from=reviewer&registry=v1#review');
    expect(withRelease('/sepolia/projects/0x1?registry=legacy', 'v1')).toBe('/sepolia/projects/0x1?registry=legacy');
  });
});

it('F8: warns unless both the reviewer and the enrollment Registry come from the same manifest', () => {
  const pair = {reviewer: V2_TEST_STACK.coordinator, enrollmentRegistry: V2_TEST_STACK.registry};
  expect(reviewerWarning(pair, v2)).toBeUndefined();
  expect(reviewerWarning({reviewer: REMEDIATED_STACK.coordinator, enrollmentRegistry: REMEDIATED_STACK.registry}, v1)).toBeUndefined();
  for (const bad of [{...pair, reviewer: V2_TEST_STACK.staking}, {...pair, enrollmentRegistry: V2_TEST_STACK.staking}, {...pair, enrollmentRegistry: null},
    {reviewer: REMEDIATED_STACK.coordinator, enrollmentRegistry: REMEDIATED_STACK.registry}]) expect(reviewerWarning(bad, v2)).toBe(untrustedReviewerText());
  // Not read is never reported as fine.
  expect(reviewerWarning({reviewer: pair.reviewer}, v2)).toBe(unknownReviewerText());
  expect(reviewerWarning({enrollmentRegistry: pair.enrollmentRegistry}, v2)).toBe(unknownReviewerText());
  expect(reviewerWarning({reviewer: V2_TEST_STACK.staking}, legacy)).toBe(untrustedReviewerText());
});

describe('page scope and notices', () => {
  let root: Root, host: HTMLElement;
  beforeEach(() => {Object.assign(globalThis, {IS_REACT_ACT_ENVIRONMENT: true}); host = document.createElement('div'); document.body.append(host); root = createRoot(host);});
  afterEach(async () => {await act(async () => root.unmount()); host.remove();});
  const show = (node: React.ReactNode, path = '/sepolia/projects') => act(async () => root.render(<MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>));
  function Probe() {const release = useRelease(), path = useReleasePath(); return <p>{release} {path('/sepolia/dashboard')}</p>;}

  it('passes the chosen release to the page and shows nothing for an unknown one', async () => {
    await show(<ReleaseScope><Probe/></ReleaseScope>); expect(host.textContent).toBe('v2 /sepolia/dashboard');
    await show(<ReleaseScope key="v1"><Probe/></ReleaseScope>); await act(async () => root.unmount()); root = createRoot(host);
    await show(<ReleaseScope><Probe/></ReleaseScope>, '/sepolia/projects?registry=v1'); expect(host.textContent).toBe('v1 /sepolia/dashboard?registry=v1');
    await act(async () => root.unmount()); root = createRoot(host);
    await show(<ReleaseScope><Probe/></ReleaseScope>, '/sepolia/projects?registry=v9');
    expect(host.querySelector('[role="alert"]')).not.toBeNull(); expect(host.textContent).not.toContain('/sepolia/dashboard');
  });
  it('labels v1 as superseded with both reasons and says refunds still work; v2 carries no notice', async () => {
    await show(<ReleaseNotice info={v1}/>);
    const notice = host.querySelector('[data-release-state="superseded"]')!;
    expect(notice.textContent).toContain('đã được thay thế'); expect(notice.textContent).toContain('Khi dự án mở hoàn tiền, người đã góp vẫn nhận lại được');
    expect([...notice.querySelectorAll('a')].map(a => a.textContent)).toEqual(['Chi tiết lỗi H1', 'Chi tiết lỗi M1']);
    await show(<ReleaseNotice info={legacy}/>); expect(host.querySelector('[data-release-state="superseded"]')).not.toBeNull();
    await show(<ReleaseNotice info={v2}/>); expect(host.textContent).toBe('');
  });
  it('lets the visitor switch release and marks the current one', async () => {
    await show(<ReleaseSwitch path="/sepolia/projects" release="v1"/>);
    expect([...host.querySelectorAll('a')].map(a => [a.getAttribute('href'), a.getAttribute('aria-current')])).toEqual([['/sepolia/projects', null], ['/sepolia/projects?registry=v1', 'page']]);
  });
});
