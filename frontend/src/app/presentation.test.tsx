// @vitest-environment happy-dom
import {afterEach, describe, expect, it, vi} from 'vitest';
import {createRoot} from 'react-dom/client';
import {act} from 'react';
import {MemoryRouter, matchRoutes} from 'react-router-dom';
import targets from '../../presentation.targets.json';
import {resolvePresentationTarget} from '../../presentation.config';
import {isOwnerReview, isPortfolioPublic, presentationMode, requireFullDapp, requireTransactionAccess} from './presentation';
import {canonicalFromLegacyOwner, canonicalizeLegacyOwnerLocation} from './legacyOwnerPath';
import {presentationRoutes} from './ownerRoutes';
import publicationPaths from '../../publication.paths.json';
import {Header} from '../components/layout/Header';
import {Sidebar} from '../components/layout/Sidebar';
import {SectionTabs} from '../features/publication/SectionTabs';
import {Footer} from '../components/layout/Footer';
import {PresentationGate} from './PresentationGate';
import {selectWalletProvider, sessionWalletTransport} from '../blockchain/walletProvider';
import {RouteErrorRecovery} from '../components/feedback/Recovery';
import {publishedFeatures, isFeatureActive, sectionOf, sectionTabs, siteSections} from '../features/publication/featureCatalog';
import {createWalletClient} from 'viem';
import {WalletProvider} from '../features/wallet/WalletContext';
import {ToastProvider} from '../components/feedback/ToastContext';

/** True when a site-relative href reaches a concrete published route (not the 404 catch-all). */
function resolvesToRoute(href: string) {
  const u = new URL(href, 'https://site.invalid');
  const matches = matchRoutes(presentationRoutes, u.pathname);
  return !!matches && matches.at(-1)!.route.path !== '*' && matches.at(-1)!.route.path !== '404';
}

afterEach(() => {vi.unstubAllEnvs(); vi.unstubAllGlobals(); document.body.innerHTML = '';});
describe('explicit presentation build policy', () => {
  it('builds one published website at dist and a separate local Full DApp', () => {
    expect(resolvePresentationTarget('build', 'owner', targets)).toEqual({presentation: 'owner-review', outDir: 'dist'});
    expect(resolvePresentationTarget('build', 'full', targets)).toEqual({presentation: 'full-dapp', outDir: 'dist-full'});
  });
  it.each(['production', 'development', 'test', '', 'full-dapp', 'portfolio', 'public'])('refuses implicit/unknown/retired build mode %s', mode => {
    expect(() => resolvePresentationTarget('build', mode, targets)).toThrow(/explicit/);
  });
  it.each([undefined, {}, {owner: {presentation: 'full-dapp', outDir: 'dist'}}, {owner: {presentation: 'owner-review', outDir: 'dist-full'}}])('fails closed on missing/inconsistent website target', value => {
    expect(() => resolvePresentationTarget('build', 'owner', value)).toThrow(/Missing or inconsistent/);
  });
  it.each(['', 'full-dapp', 'portfolio-public'])('rejects conflicting website overrides %s', value => {
    expect(() => resolvePresentationTarget('build', 'owner', targets, value)).toThrow(/conflicts/);
  });
});
describe('legacy /owner links open the same website', () => {
  it.each([['/owner', '/'], ['/owner/', '/'], ['/owner/features', '/features'], ['/owner/credentials', '/credentials'], ['/owner/sepolia/dashboard', '/sepolia/dashboard'], ['/owner/governance/proposals/0x1/1', '/governance/proposals/0x1/1']])('%s -> %s', (legacy, root) => {
    expect(canonicalFromLegacyOwner(legacy)).toBe(root);
  });
  it.each([['/owner//evil.example/x', '/evil.example/x'], ['/owner///evil.example', '/evil.example'], ['/owner/\\evil.example', '/evil.example'], ['/owner/\\/evil.example', '/evil.example']])('never yields a protocol-relative path: %s -> %s', (legacy, root) => {
    expect(canonicalFromLegacyOwner(legacy)).toBe(root);
    expect(new URL(canonicalFromLegacyOwner(legacy)!, 'https://trustlaunch.pages.dev').origin).toBe('https://trustlaunch.pages.dev');
  });
  it('a refused history update cannot crash startup', () => {
    const replaceState = vi.fn(() => {throw new DOMException('cross-origin', 'SecurityError');});
    expect(canonicalizeLegacyOwnerLocation({pathname: '/owner/credentials', search: '', hash: ''}, {replaceState, state: null})).toBe(false);
  });
  it.each(['/', '/owners', '/ownerx/features', '/about', '/explore'])('leaves %s untouched', path => {
    expect(canonicalFromLegacyOwner(path)).toBeUndefined();
  });
  it('rewrites in place, keeping query and hash and history state', () => {
    const replaceState = vi.fn(), state = {key: 'k'};
    expect(canonicalizeLegacyOwnerLocation({pathname: '/owner/sepolia/evidence', search: '?uri=ipfs%3A%2F%2Fx&hash=0x1', hash: '#top'}, {replaceState, state})).toBe(true);
    expect(replaceState).toHaveBeenCalledWith(state, '', '/sepolia/evidence?uri=ipfs%3A%2F%2Fx&hash=0x1#top');
    expect(canonicalizeLegacyOwnerLocation({pathname: '/lab', search: '', hash: ''}, {replaceState, state})).toBe(false);
    expect(replaceState).toHaveBeenCalledTimes(1);
  });
  it('every accepted legacy deep link maps to a concrete route of the website', () => {
    for (const path of publicationPaths.routes) {
      const concrete = path.replace(':projectId', 'opentrace').replace(':governor', '0x1').replace(':proposalId', '1').replace(':caseId', 'openai').replace(':flow', 'gop-von');
      if (concrete === '/404') continue;
      expect(resolvesToRoute(concrete), concrete).toBe(true);
      expect(canonicalFromLegacyOwner('/owner' + (concrete === '/' ? '/' : concrete)), concrete).toBe(concrete);
    }
  });
});
describe('wallet and transaction boundary', () => {
  it.each(['portfolio-public', undefined, '', 'full', 'broken'])('blocks provider discovery/dispatch for unconfigured presentation %s', async value => {
    vi.stubEnv('VITE_APP_PRESENTATION', value as string);
    const request = vi.fn(); vi.stubGlobal('ethereum', {request});
    expect(presentationMode()).toBe('blocked'); expect(isPortfolioPublic()).toBe(true); expect(() => requireFullDapp()).toThrow(/disabled/);
    await expect(selectWalletProvider()).rejects.toThrow(/disabled/);
    expect(() => sessionWalletTransport({request} as never, () => true)).toThrow(/disabled/);
    expect(request).not.toHaveBeenCalled();
  });
  it('the published website never grants transaction access', () => {
    vi.stubEnv('VITE_APP_PRESENTATION', 'owner-review');
    expect(isOwnerReview()).toBe(true); expect(isPortfolioPublic()).toBe(false);
    expect(() => requireTransactionAccess()).toThrow(/READ-ONLY/);
  });
  it('does not regress Full DApp access when explicitly selected', () => {
    vi.stubEnv('VITE_APP_PRESENTATION', 'full-dapp'); expect(presentationMode()).toBe('full-dapp'); expect(() => requireFullDapp()).not.toThrow();
  });
  it('rechecks the mode at dispatch even for a transport created earlier in Full DApp', async () => {
    vi.stubEnv('VITE_APP_PRESENTATION', 'full-dapp'); const request = vi.fn();
    const wallet = createWalletClient({transport: sessionWalletTransport({request} as never, () => true)});
    vi.stubEnv('VITE_APP_PRESENTATION', 'portfolio-public');
    await expect(wallet.request({method: 'eth_sendTransaction', params: []} as never)).rejects.toThrow(/disabled/);
    expect(request).not.toHaveBeenCalled();
  });
  it('renders a configuration stop before mounting children when runtime config is absent or retired', async () => {
    for (const value of [undefined, 'portfolio-public']) {
      vi.stubEnv('VITE_APP_PRESENTATION', value as unknown as string);
      const host = document.createElement('div'), child = vi.fn(() => <p>must not mount</p>); document.body.append(host); const root = createRoot(host); const Child = child;
      await act(async () => root.render(<PresentationGate><Child/></PresentationGate>));
      expect(host.textContent).toContain('Cấu hình presentation không hợp lệ'); expect(child).not.toHaveBeenCalled();
      await act(async () => root.unmount());
    }
  });
});
describe('one shared website shell', () => {
  async function renderShell(path: string) {
    vi.stubEnv('VITE_APP_PRESENTATION', 'owner-review');
    const request = vi.fn(); Object.defineProperty(window, 'ethereum', {value: {request, isConnected: () => true}, configurable: true});
    const host = document.createElement('div'); document.body.append(host); const root = createRoot(host);
    await act(async () => {root.render(<ToastProvider><WalletProvider><MemoryRouter initialEntries={[path]}><Header/><Sidebar/><SectionTabs/><Footer/></MemoryRouter></WalletProvider></ToastProvider>);});
    return {host, root, request};
  }
  it.each(['/', '/about', '/bat-dau/gop-von', '/sepolia/dashboard', '/credentials', '/lab?tool=pow', '/governance/proposals/0x1/1'])('renders the same six-entry menu, no wallet request and only live links on %s', async path => {
    const {host, root, request} = await renderShell(path);
    const nav = host.querySelector('nav[aria-label="Điều hướng TrustLaunch"]')!;
    expect(nav).not.toBeNull();
    expect([...nav.querySelectorAll('a')].map(a => a.textContent)).toEqual(['Trang chủ', 'Dùng thử', 'Dự án trên Sepolia', 'Phòng thí nghiệm', 'Giới thiệu', 'Tài liệu']);
    const current = nav.querySelectorAll('[aria-current]');
    expect(current.length, path).toBe(1); expect(current[0].textContent, path).toBe(siteSections.find(x => x.id === sectionOf(path.split('?')[0]))!.nav);
    expect(host.textContent).not.toMatch(/Owner Review|Portfolio Public/);
    expect(host.textContent).toContain('PROD-REPUTATION-001 OPEN');
    for (const a of host.querySelectorAll('a[href]')) {
      const href = a.getAttribute('href')!; if (href.startsWith('http')) continue;
      expect(resolvesToRoute(href), href).toBe(true);
    }
    expect(request).not.toHaveBeenCalled(); await act(async () => root.unmount());
  });
  it('reaches every published feature in at most two clicks: menu entry, then a tab or a lab tool', async () => {
    for (const f of publishedFeatures) {
      const section = siteSections.find(s => s.href === f.href || sectionTabs[s.id].some(tab => tab.href === f.href)) ?? (f.parent === 'hash' ? siteSections.find(s => s.id === 'lab') : undefined);
      expect(section, f.id).toBeDefined(); expect(sectionOf(f.href.split('?')[0]), f.id).toBe(section!.id);
      const {host, root} = await renderShell(section!.href);
      if (f.href !== section!.href && !f.parent) expect(host.querySelector(`.section-tabs a[href="${f.href}"]`)?.textContent, f.id).toBe(f.nav);
      await act(async () => root.unmount()); host.remove();
    }
  });
  it.each([['/dung-thu', 7, 'Tất cả bản thử'], ['/vesting', 7, 'Mở khoá token'], ['/governance/proposals/0x1/1', 7, 'Bỏ phiếu quản trị'], ['/sepolia', 7, 'Két giữ tiền'], ['/sepolia/evidence', 7, 'Danh sách dự án'],
    ['/lab?tool=pow', 2, 'Công cụ thí nghiệm'], ['/research/openai', 2, 'Nghiên cứu kinh doanh'], ['/features', 2, 'Tất cả tính năng'], ['/', 0, undefined], ['/docs', 0, undefined], ['/404', 0, undefined]] as const)('shows the tabs of the section on %s and marks one', async (path, count, active) => {
    const {host, root} = await renderShell(path);
    expect(host.querySelectorAll('.section-tabs a').length).toBe(count);
    expect([...host.querySelectorAll('.section-tabs [aria-current]')].map(a => a.textContent)).toEqual(active ? [active] : []);
    await act(async () => root.unmount());
  });
  it('labels the header mode by data source', async () => {
    for (const [path, label] of [['/', 'Mô phỏng'], ['/bat-dau/tham-dinh', 'Mô phỏng'], ['/vesting', 'Thử bằng mô phỏng'], ['/sepolia/projects', 'Dữ liệu Sepolia (chỉ đọc)'], ['/credentials', 'Dữ liệu Sepolia (chỉ đọc)'], ['/lab', 'Phòng thí nghiệm']]) {
      const {host, root} = await renderShell(path);
      expect(host.querySelector('[data-testid="site-mode"]')?.textContent, path).toBe(label);
      await act(async () => root.unmount());
    }
  });
  it('keeps exactly one active lab entry per tool', () => {
    const labs = publishedFeatures.filter(f => f.parent === 'hash');
    for (const tool of ['', '?tool=merkle', '?tool=signature', '?tool=evm', '?tool=pow', '?tool=pos'])
      expect(labs.filter(f => isFeatureActive(f, '/lab', tool)).length, tool).toBe(1);
  });
  it('keeps error recovery links on real routes', async () => {
    vi.stubEnv('VITE_APP_PRESENTATION', 'owner-review');
    const host = document.createElement('div'); document.body.append(host); const root = createRoot(host);
    await act(async () => root.render(<MemoryRouter><RouteErrorRecovery/></MemoryRouter>));
    for (const a of host.querySelectorAll('a[href]')) {
      const href = a.getAttribute('href')!; if (href.startsWith('http')) continue;
      expect(resolvesToRoute(href), href).toBe(true);
    }
    await act(async () => root.unmount());
  });
});
describe('feature catalog and data-source labels', () => {
  it('every feature (discovery card or sidebar entry) opens a concrete published route', () => {
    for (const f of publishedFeatures) expect(resolvesToRoute(f.href), f.href).toBe(true);
    expect(new Set(publishedFeatures.map(f => f.id)).size).toBe(publishedFeatures.length);
  });
  it('no published feature claims LIVE ON-CHAIN, and on-chain readers are labelled read-only by the page notice', async () => {
    const {siteNotice} = await import('../features/publication/OwnerReviewNotice');
    expect(publishedFeatures.some(f => f.kind === 'LIVE ON-CHAIN')).toBe(false);
    for (const f of publishedFeatures.filter(x => x.kind)) {
      const label = siteNotice(new URL(f.href, 'https://site.invalid').pathname).label;
      if (f.kind === 'SEPOLIA READ-ONLY') expect(label, f.id).toMatch(/^SEPOLIA READ-ONLY/);
      if (f.kind === 'DEMO / SIMULATION') expect(label, f.id).toBe('DEMO / SIMULATION');
    }
    expect(siteNotice('/sepolia/create').label).toBe('RESTRICTED');
  });
});
