// @vitest-environment happy-dom
import {afterEach, describe, expect, it, vi} from 'vitest';
import {createRoot} from 'react-dom/client';
import {act} from 'react';
import {MemoryRouter} from 'react-router-dom';
import targets from '../../presentation.targets.json';
import {resolvePresentationTarget} from '../../presentation.config';
import {isPortfolioPublic, presentationMode, requireFullDapp} from './presentation';
import {isPortfolioLocation, PORTFOLIO_LEGACY_PATH} from './portfolioPolicy';
import {Header} from '../components/layout/Header';
import {Sidebar} from '../components/layout/Sidebar';
import {Footer} from '../components/layout/Footer';
import {PresentationGate} from './PortfolioPresentation';
import {selectWalletProvider, sessionWalletTransport} from '../blockchain/walletProvider';
import {journeyEvidence} from '../pages/DemoJourneyPage/journey';
import {RouteErrorRecovery} from '../components/feedback/Recovery';
import {createWalletClient} from 'viem';

afterEach(() => {vi.unstubAllEnvs(); vi.unstubAllGlobals(); document.body.innerHTML = '';});
describe('explicit presentation build policy', () => {
  it('selects separate public and full artifacts', () => {
    expect(resolvePresentationTarget('build', 'portfolio', targets)).toEqual({presentation: 'portfolio-public', outDir: 'dist'});
    expect(resolvePresentationTarget('build', 'full', targets)).toEqual({presentation: 'full-dapp', outDir: 'dist-full'});
  });
  it.each(['production', 'development', 'test', '', 'full-dapp'])('refuses implicit/unknown build mode %s', mode => {
    expect(() => resolvePresentationTarget('build', mode, targets)).toThrow(/explicit/);
  });
  it.each([undefined, {}, {portfolio: {presentation: 'full-dapp', outDir: 'dist'}}, {portfolio: {presentation: 'portfolio-public', outDir: 'dist-full'}}])('fails closed on missing/inconsistent public target', value => {
    expect(() => resolvePresentationTarget('build', 'portfolio', value)).toThrow(/Missing or inconsistent/);
  });
  it.each(['', 'full-dapp', 'public'])('rejects conflicting public overrides %s', value => {
    expect(() => resolvePresentationTarget('build', 'portfolio', targets, value)).toThrow(/conflicts/);
  });
});
describe('public route allowlist', () => {
  it.each(['/', '/explore?status=FUNDING', '/demo/journey', '/projects/opentrace', '/research', '/research/openai', '/lab', PORTFOLIO_LEGACY_PATH])('allows %s', path => {
    const u = new URL(path, 'https://portfolio.invalid'); expect(isPortfolioLocation(u.pathname, u.search)).toBe(true);
  });
  it.each(['/lab/extra', '/create', '/dashboard', '/activity', '/founder/projects/opentrace', '/sepolia', '/sepolia/projects', '/sepolia/create', '/sepolia/reviewer', '/sepolia/dashboard', PORTFOLIO_LEGACY_PATH.split('?')[0], PORTFOLIO_LEGACY_PATH + '&registry=active', '/sepolia/projects/0x' + '1'.repeat(64) + '?registry=legacy', '/sepolia/evidence?uri=https://arbitrary.invalid&hash=0x00'])('blocks %s', path => {
    const u = new URL(path, 'https://portfolio.invalid'); expect(isPortfolioLocation(u.pathname, u.search)).toBe(false);
  });
  it('binds the evidence viewer to the approved URI/hash', () => {
    const p = new URLSearchParams({uri: journeyEvidence.uri, hash: journeyEvidence.hash});
    expect(isPortfolioLocation('/sepolia/evidence', '?' + p)).toBe(true);
    p.set('hash', '0x' + '0'.repeat(64)); expect(isPortfolioLocation('/sepolia/evidence', '?' + p)).toBe(false);
  });
});
describe('public wallet and shell boundary', () => {
  it.each(['portfolio-public', undefined, '', 'full', 'broken'])('blocks provider discovery/dispatch for %s', async value => {
    vi.stubEnv('VITE_APP_PRESENTATION', value as string);
    const request = vi.fn(); vi.stubGlobal('ethereum', {request});
    expect(isPortfolioPublic()).toBe(true); expect(() => requireFullDapp()).toThrow(/disabled/);
    await expect(selectWalletProvider()).rejects.toThrow(/disabled/);
    expect(() => sessionWalletTransport({request} as never, () => true)).toThrow(/disabled/);
    expect(request).not.toHaveBeenCalled();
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
  it('keeps error recovery links inside the public allowlist', async () => {
    vi.stubEnv('VITE_APP_PRESENTATION', 'portfolio-public');
    const host = document.createElement('div'); document.body.append(host); const root = createRoot(host);
    await act(async () => root.render(<MemoryRouter><RouteErrorRecovery/></MemoryRouter>));
    for (const a of host.querySelectorAll('a[href]')) {
      const u = new URL(a.getAttribute('href')!, 'https://portfolio.invalid');
      expect(isPortfolioLocation(u.pathname, u.search)).toBe(true);
    }
    await act(async () => root.unmount());
  });
  it('renders header/sidebar/footer without wallet or excluded destinations', async () => {
    vi.stubEnv('VITE_APP_PRESENTATION', 'portfolio-public');
    const request = vi.fn(); Object.defineProperty(window, 'ethereum', {value: {request, isConnected: () => true}, configurable: true});
    const host = document.createElement('div'); document.body.append(host); const root = createRoot(host);
    await act(async () => {root.render(<MemoryRouter initialEntries={[PORTFOLIO_LEGACY_PATH]}><Header/><Sidebar/><Footer/></MemoryRouter>);});
    expect(host.textContent).not.toContain('Kết nối ví'); expect(host.textContent).toContain('PROD-REPUTATION-001 OPEN');
    for (const a of host.querySelectorAll('a[href]')) {
      const href = a.getAttribute('href')!; if (href.startsWith('http')) continue;
      const u = new URL(href, 'https://portfolio.invalid'); expect(isPortfolioLocation(u.pathname, u.search), href).toBe(true);
    }
    expect(request).not.toHaveBeenCalled(); await act(async () => root.unmount());
  });
  it('renders a configuration stop before mounting children when runtime config is absent', async () => {
    vi.stubEnv('VITE_APP_PRESENTATION', undefined as unknown as string);
    const host = document.createElement('div'), child = vi.fn(() => <p>must not mount</p>); document.body.append(host); const root = createRoot(host); const Child = child;
    await act(async () => root.render(<PresentationGate><Child/></PresentationGate>));
    expect(host.textContent).toContain('Cấu hình presentation không hợp lệ'); expect(child).not.toHaveBeenCalled();
    await act(async () => root.unmount());
  });
});
