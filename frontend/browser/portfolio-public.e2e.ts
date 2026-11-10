import {test, expect, type BrowserContext, type Page} from '@playwright/test';
import {isPortfolioLocation, PORTFOLIO_LEGACY_PATH} from '../src/app/portfolioPolicy';
import {journeyEvidence} from '../src/pages/DemoJourneyPage/journey';

const origin = 'http://127.0.0.1:4322';
const reads = new Set(['eth_chainId', 'eth_blockNumber', 'eth_call', 'eth_getCode', 'eth_getBlockByNumber', 'eth_getBalance', 'eth_getLogs']);
async function observe(context: BrowserContext, authorized: boolean) {
  const rpc: string[] = [], writes: string[] = [];
  await context.addInitScript(authorized => {
    const methods: string[] = [];
    Object.assign(window, {portfolioWalletRequests: methods});
    localStorage.setItem('trustlaunch.presentation', 'advanced');
    // Neither storage nor query parameters may select the Full DApp.
    localStorage.setItem('VITE_APP_PRESENTATION', 'full-dapp');
    if (!authorized) return;
    const provider = {isMetaMask: true, isConnected: () => true, on: () => {}, removeListener: () => {},
      request: async ({method}: {method: string}) => {
        methods.push(method);
        if (method === 'eth_chainId') return '0xaa36a7';
        if (method === 'eth_accounts') return ['0x1111111111111111111111111111111111111111'];
        throw new Error('Unexpected wallet request in Portfolio Public: ' + method);
      }};
    Object.defineProperty(window, 'ethereum', {value: provider, configurable: true});
    window.addEventListener('eip6963:requestProvider', () => window.dispatchEvent(new CustomEvent('eip6963:announceProvider', {detail: {info: {rdns: 'io.metamask', name: 'Authorized test wallet', uuid: 'portfolio-test'}, provider}})));
  }, authorized);
  await context.route('**/*', async route => {
    const r = route.request(), url = new URL(r.url());
    if (['GET', 'HEAD'].includes(r.method())) return url.origin === origin ? route.continue() : route.fulfill({status: 503, body: 'Fixture: external read unavailable'});
    const headers = {'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST, OPTIONS'};
    if (r.method() === 'OPTIONS') return route.fulfill({status: 204, headers});
    try {
      const body = r.postDataJSON(), batch = Array.isArray(body) ? body : [body];
      if (!batch.every(x => x?.jsonrpc === '2.0' && reads.has(x.method))) throw new Error('write or unknown method');
      rpc.push(...batch.map(x => x.method));
      const response = batch.map(x => x.method === 'eth_chainId' ? {jsonrpc: '2.0', id: x.id, result: '0xaa36a7'}
        : x.method === 'eth_blockNumber' ? {jsonrpc: '2.0', id: x.id, result: '0xb80000'}
        : {jsonrpc: '2.0', id: x.id, error: {code: -32000, message: 'Synthetic unavailable state; use labeled historical fallback'}});
      return route.fulfill({headers, json: Array.isArray(body) ? response : response[0]});
    } catch {writes.push(r.url()); return route.abort('blockedbyclient');}
  });
  return {rpc, writes};
}
async function shellIsPublic(page: Page) {
  await expect(page.getByRole('button', {name: /kết nối ví|góp vốn|rút tiền|claim|withdraw|approve/i})).toHaveCount(0);
  await expect(page.locator('body')).toContainText('Portfolio Public');
  await expect(page.getByRole('region', {name: 'Phục hồi nội dung'})).toHaveCount(0);
  await expect(page.getByRole('contentinfo')).toContainText('PROD-REPUTATION-001 OPEN');
  const bad = await page.locator('a[href]').evaluateAll(elements => elements.map(a => a.getAttribute('href')!).filter(h => h.startsWith('/')));
  for (const href of bad) {const u = new URL(href, origin); expect(isPortfolioLocation(u.pathname, u.search), href).toBe(true);}
  expect(await page.evaluate(() => (window as unknown as {portfolioWalletRequests: string[]}).portfolioWalletRequests)).toEqual([]);
}
const evidencePath = '/sepolia/evidence?' + new URLSearchParams({uri: journeyEvidence.uri, hash: journeyEvidence.hash});
const allowed = ['/', '/explore', '/demo/journey', '/projects/opentrace', '/research', '/research/openai', '/lab', PORTFOLIO_LEGACY_PATH, evidencePath];

for (const authorized of [false, true]) {
  test(`all public routes and refresh with ${authorized ? 'authorized' : 'absent'} provider`, async ({context, page}) => {
    const observation = await observe(context, authorized), errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
    for (const path of allowed) {
      await page.goto(path); await expect(page.locator('h1').first()).toBeVisible(); await shellIsPublic(page);
      if (path === PORTFOLIO_LEGACY_PATH) {
        await page.reload(); await expect(page.getByRole('heading', {name: 'Dự án lịch sử · chỉ đọc', exact: true})).toBeVisible();
        await expect(page.locator('main')).toContainText('0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e');
        await expect(page.locator('main')).not.toContainText('REMEDIATED REGISTRY →'); await shellIsPublic(page);
      }
    }
    expect(errors).toEqual([]); expect(observation.writes).toEqual([]);
  });
}
const excluded = ['/governance', '/governance/proposals', '/governance/proposals/0x1111111111111111111111111111111111111111/1', '/governance?presentation=full-dapp', '/sepolia/vesting', '/sepolia/vesting?presentation=full-dapp', '/create', '/dashboard', '/activity', '/founder/projects/opentrace', '/sepolia', '/sepolia/projects', '/sepolia/create', '/sepolia/reviewer', '/sepolia/dashboard',
  PORTFOLIO_LEGACY_PATH.split('?')[0], PORTFOLIO_LEGACY_PATH + '&registry=active', PORTFOLIO_LEGACY_PATH.replace('legacy', 'active'),
  '/sepolia/projects/0x' + '1'.repeat(64) + '?registry=legacy', '/sepolia/evidence?uri=https://unapproved.invalid&hash=0x00'];
test('direct excluded URLs never mount wallet pages, even with an authorized provider', async ({context, page}) => {
  const observation = await observe(context, true);
  for (const path of excluded) {
    await page.goto(path); await expect(page.getByRole('heading', {name: 'Trang này không thuộc Portfolio Public'})).toBeVisible();
    await shellIsPublic(page);
  }
  await page.reload(); await expect(page.getByRole('heading', {name: 'Trang này không thuộc Portfolio Public'})).toBeVisible();
  expect(observation.rpc).toEqual([]); expect(observation.writes).toEqual([]);
});
for (const width of [390, 1440]) test(`navigation and deep links remain public at ${width}px`, async ({context, page}) => {
  const observation = await observe(context, true); await page.setViewportSize({width, height: 844});
  await page.goto('/?presentation=full-dapp'); await shellIsPublic(page);
  if (width < 900) await page.getByRole('button', {name: 'Mở thanh điều hướng'}).click();
  await page.getByRole('navigation', {name: 'Không gian làm việc'}).getByRole('link', {name: 'Khám phá demo', exact: true}).click();
  await expect(page).toHaveURL(/\/explore$/); await page.reload(); await shellIsPublic(page);
  if (width < 900) await expect(page.locator('#app-sidebar')).toHaveAttribute('aria-hidden', 'true');
  await page.goto('/demo/journey'); await page.getByRole('link', {name: 'Xem dự án Sepolia · chỉ đọc', exact: true}).click();
  await expect(page).toHaveURL(new RegExp('registry=legacy')); await page.reload(); await shellIsPublic(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  expect(observation.writes).toEqual([]);
});
