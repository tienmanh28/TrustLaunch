import {decodeFunctionData, encodeFunctionResult, multicall3Abi, type Hex} from 'viem';
import phase1EscrowAbi from '../../contracts/deployments/sepolia/abi/MilestoneEscrow.json' with {type: 'json'};
import phase1TokenAbi from '../../contracts/deployments/sepolia/abi/MockUSDC.json' with {type: 'json'};
import phase1 from '../../contracts/deployments/sepolia/manifest.json' with {type: 'json'};
import {test, expect, type BrowserContext, type Page} from '@playwright/test';
import {PORTFOLIO_LEGACY_PATH} from '../src/app/portfolioPolicy';
import {journeyEvidence} from '../src/pages/DemoJourneyPage/journey';
import {discoveryFeatures, publishedFeatures} from '../src/features/publication/featureCatalog';

const origin = 'http://127.0.0.1:4322';
const reads = new Set(['eth_chainId', 'eth_blockNumber', 'eth_call', 'eth_getCode', 'eth_getBlockByNumber', 'eth_getBalance', 'eth_getLogs']);
/** Fresh browser, optionally with an already-authorized provider; external reads fail so pages must show labelled fallbacks. */
async function observe(context: BrowserContext, authorized: boolean, advanced = false, answer?: (method: string, params: any[]) => unknown) {
  const rpc: string[] = [], writes: string[] = [];
  await context.addInitScript(({authorized, advanced}) => {
    const methods: string[] = [];
    // Advanced display mode shows extra technical and wallet-adjacent controls.
    localStorage.setItem('trustlaunch.presentation', advanced ? 'advanced' : 'guided');
    Object.assign(window, {siteWalletRequests: methods});
    // Neither storage nor query parameters may select another presentation.
    localStorage.setItem('VITE_APP_PRESENTATION', 'full-dapp');
    if (!authorized) return;
    const provider = {isMetaMask: true, isConnected: () => true, on: () => {}, removeListener: () => {},
      request: async ({method}: {method: string}) => {
        methods.push(method);
        if (method === 'eth_chainId') return '0xaa36a7';
        if (method === 'eth_accounts') return ['0x1111111111111111111111111111111111111111'];
        throw new Error('Unexpected wallet request: ' + method);
      }};
    Object.defineProperty(window, 'ethereum', {value: provider, configurable: true});
    window.addEventListener('eip6963:requestProvider', () => window.dispatchEvent(new CustomEvent('eip6963:announceProvider', {detail: {info: {rdns: 'io.metamask', name: 'Authorized test wallet', uuid: 'site-test'}, provider}})));
  }, {authorized, advanced});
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
        : answer?.(x.method, x.params) !== undefined ? {jsonrpc: '2.0', id: x.id, result: answer(x.method, x.params)}
        : {jsonrpc: '2.0', id: x.id, error: {code: -32000, message: 'Synthetic unavailable state; use labeled historical fallback'}});
      return route.fulfill({headers, json: Array.isArray(body) ? response : response[0]});
    } catch {writes.push(r.url()); return route.abort('blockedbyclient');}
  });
  return {rpc, writes};
}
const walletRequests = (page: Page) => page.evaluate(() => (window as unknown as {siteWalletRequests: string[]}).siteWalletRequests);
/** Every page says what kind of data it shows: the shared notice, or MÔ PHỎNG on the start page and the simulation. */
async function expectDataSource(page: Page, label?: string) {
  if (/^\/(bat-dau(\/[^/]+)?)?$/.test(new URL(page.url()).pathname)) return expect(page.locator('main').getByText('MÔ PHỎNG').first(), label).toBeVisible();
  return expect(page.getByRole('note', {name: 'Chế độ trải nghiệm'}), label).toBeVisible();
}
/** The one shared shell: header, six-entry menu, mode notice; never the retired layout names. */
async function sharedShell(page: Page) {
  await expect(page.locator('header.app-topbar')).toHaveCount(1);
  await expect(page.locator('#app-sidebar .sidebar-brand')).toContainText('TrustLaunch');
  await expect(page.locator('nav[aria-label="Điều hướng TrustLaunch"]')).toHaveCount(1);
  await expectDataSource(page);
  await expect(page.locator('body')).not.toContainText(/Portfolio Public|Owner Review|Trang này không thuộc/);
  await expect(page.getByRole('region', {name: 'Phục hồi nội dung'})).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no horizontal overflow').toBe(true);
  expect(await walletRequests(page)).toEqual([]);
}
const evidencePath = '/sepolia/evidence?' + new URLSearchParams({uri: journeyEvidence.uri, hash: journeyEvidence.hash});
// Previously published public URLs plus every feature group entry point.
const routes = ['/', '/features', '/about', '/docs', '/explore', '/demo/journey', '/projects/opentrace', '/projects/opentrace?tab=economics', '/dung-thu', '/research', '/research/openai', '/lab', PORTFOLIO_LEGACY_PATH, evidencePath, '/bat-dau', '/bat-dau/tao-du-an', '/bat-dau/gop-von', '/bat-dau/tham-dinh',
  ...discoveryFeatures.map(f => f.href)];

for (const authorized of [false, true]) for (const advanced of [false, true]) {
  test(`every route renders the shared shell with zero wallet requests (${authorized ? 'authorized' : 'no'} provider, ${advanced ? 'advanced' : 'guided'} mode)`, async ({context, page}) => {
    test.setTimeout(90_000); // about forty full page loads
    const observation = await observe(context, authorized, advanced), errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
    for (const path of [...new Set(routes)]) {
      await page.goto(path); await expect(page.locator('main h1').first(), path).toBeVisible(); await sharedShell(page);
      if (path === PORTFOLIO_LEGACY_PATH) {
        await page.reload(); await expect(page.getByRole('heading', {name: 'Dự án lịch sử · chỉ đọc', exact: true})).toBeVisible();
        await expect(page.locator('main')).toContainText('0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e'); await sharedShell(page);
      }
    }
    expect(errors).toEqual([]); expect(observation.writes).toEqual([]);
  });
}
test('development and write-capable URLs never mount wallet-writing pages', async ({context, page}) => {
  const observation = await observe(context, true);
  for (const path of ['/sepolia/vesting', '/sepolia/vesting?presentation=full-dapp', '/deploy', '/admin']) {
    await page.goto(path); await expect(page).toHaveURL(/\/404$/); await sharedShell(page);
  }
  await page.goto('/sepolia/create?presentation=full-dapp'); await expect(page.getByRole('heading', {name: 'Tạo dự án on-chain: RESTRICTED'})).toBeVisible();
  await expect(page.getByRole('note', {name: 'Chế độ trải nghiệm'})).toContainText('RESTRICTED'); await sharedShell(page);
  await page.getByRole('link', {name: 'Thử tạo dự án, bản mô phỏng'}).click(); await expect(page).toHaveURL(/\/bat-dau\/tao-du-an$/);
  await page.goto('/governance?presentation=full-dapp'); await expect(page.getByRole('button', {name: 'Dùng ví Demo', exact: true}).first()).toBeVisible(); await sharedShell(page);
  expect(observation.writes).toEqual([]);
});
// [menu entry, tab inside that section (if any), URL, notice label]
const journey: readonly [string, string | undefined, RegExp, string][] = [
  ['Dùng thử', undefined, /\/dung-thu$/, 'DEMO / SIMULATION'], ['Dùng thử', 'Tạo dự án', /\/bat-dau\/tao-du-an$/, ''], ['Dùng thử', 'Thẩm định', /\/bat-dau\/tham-dinh$/, ''],
  ['Dùng thử', 'Mở khoá token', /\/vesting$/, 'DEMO / SIMULATION'], ['Dùng thử', 'Bỏ phiếu quản trị', /\/governance$/, 'DEMO / SIMULATION'],
  ['Dự án trên Sepolia', undefined, /\/sepolia\/projects$/, 'SEPOLIA READ-ONLY'], ['Dự án trên Sepolia', 'Dự án của tôi', /\/sepolia\/dashboard$/, 'SEPOLIA READ-ONLY'],
  ['Dự án trên Sepolia', 'Huy hiệu hoàn thành', /\/credentials$/, 'SEPOLIA READ-ONLY'], ['Dự án trên Sepolia', 'Token và bỏ phiếu', /\/phase5$/, 'SEPOLIA READ-ONLY'],
  ['Phòng thí nghiệm', undefined, /\/lab$/, 'DEMO / SIMULATION'], ['Phòng thí nghiệm', 'Nghiên cứu kinh doanh', /\/research$/, 'DEMO / SIMULATION'],
  ['Giới thiệu', undefined, /\/about$/, 'TÌM HIỂU TRUSTLAUNCH'], ['Giới thiệu', 'Tất cả tính năng', /\/features$/, 'TRẢI NGHIỆM CHỨC NĂNG'],
  ['Tài liệu', undefined, /\/docs$/, 'TÌM HIỂU TRUSTLAUNCH'], ['Trang chủ', undefined, /\/$/, ''],
];
for (const width of [375, 768, 1440]) test(`the menu moves between feature groups, survives refresh and keeps one shell at ${width}px`, async ({context, page}) => {
  test.setTimeout(120_000);
  const observation = await observe(context, true), errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await page.setViewportSize({width, height: 844}); await page.goto('/'); await sharedShell(page);
  await expect(page.getByRole('heading', {name: 'Hôm nay bạn muốn làm gì?'})).toBeVisible();
  const nav = page.locator('nav[aria-label="Điều hướng TrustLaunch"]');
  for (const [entry, tab, url, notice] of journey) {
    const label = tab ?? entry;
    if (width < 900) {await page.getByRole('button', {name: 'Mở thanh điều hướng'}).click(); await expect(page.locator('#app-sidebar')).not.toHaveAttribute('aria-hidden', 'true');}
    await nav.getByRole('link', {name: entry, exact: true}).click();
    const tabs = page.getByRole('navigation', {name: `Trong mục ${entry}`});
    if (tab) await tabs.getByRole('link', {name: tab, exact: true}).click();
    await expect(page, label).toHaveURL(url);
    await expect(nav.locator('[aria-current]'), label).toHaveText(entry);
    if (tab && notice) await expect(tabs.locator('[aria-current]'), label).toHaveText(tab);
    if (notice) await expect(page.getByRole('note', {name: 'Chế độ trải nghiệm'}).locator('strong'), label).toHaveText(new RegExp('^' + notice.replace(/[/]/g, '\\/')));
    if (width < 900) await expect(page.locator('#app-sidebar')).toHaveAttribute('aria-hidden', 'true');
    await page.reload(); await expect(page, label).toHaveURL(url); await expect(page.locator('main h1').first()).toBeVisible(); await sharedShell(page);
  }
  expect(errors).toEqual([]); expect(observation.writes).toEqual([]);
});
test('legacy /owner links open the same website at the root path, keeping query and refresh', async ({context, page}) => {
  const observation = await observe(context, true);
  await page.goto('/'); const rootNav = await page.locator('nav[aria-label="Điều hướng TrustLaunch"]').innerText();
  const rootHeader = await page.locator('header.app-topbar').evaluate(h => h.className);
  for (const [legacy, root] of [['/owner/', '/'], ['/owner', '/'], ['/owner/features', '/features'], ['/owner/credentials', '/credentials'], ['/owner/vesting', '/vesting'],
    ['/owner/sepolia/dashboard?probe=1', '/sepolia/dashboard?probe=1'], ['/owner/lab?tool=pow', '/lab?tool=pow'], ['/owner/projects/opentrace', '/bat-dau/gop-von'], ['/owner/demo/journey', '/demo/journey']]) {
    await page.goto(legacy); await expect(page).toHaveURL(origin + root); await expect(page.locator('main h1').first()).toBeVisible(); await sharedShell(page);
    expect(await page.locator('nav[aria-label="Điều hướng TrustLaunch"]').innerText(), legacy).toBe(rootNav);
    expect(await page.locator('header.app-topbar').evaluate(h => h.className), legacy).toBe(rootHeader);
    await page.reload(); await expect(page).toHaveURL(origin + root);
  }
  // A crafted protocol-relative legacy path stays on this origin and still renders.
  await page.goto('/owner//evil.example/x'); await expect(page).toHaveURL(origin + '/404'); await sharedShell(page);
  expect(observation.writes).toEqual([]);
});
test('every discovery card is labelled with its data source and opens that page', async ({context, page}) => {
  test.setTimeout(90_000);
  const observation = await observe(context, false);
  await page.goto('/');
  for (const f of discoveryFeatures) {
    const card = page.locator('article.feature-card').filter({has: page.getByRole('heading', {name: f.title, exact: true})});
    await expect(card.locator('.feature-kind').first(), f.id).toHaveText(f.kind ?? 'TÌM HIỂU');
    await card.getByRole('link', {name: `Mở ${f.title}`, exact: true}).click();
    await expect(page, f.id).toHaveURL(origin + f.href); await expect(page.locator('main h1').first()).toBeVisible();
    if (f.href.startsWith('/bat-dau/')) {expect(f.kind).toBe('DEMO / SIMULATION'); await expectDataSource(page, f.id); await page.goto('/'); continue;}
    const notice = await page.getByRole('note', {name: 'Chế độ trải nghiệm'}).locator('strong').innerText();
    if (f.kind === 'SEPOLIA READ-ONLY') expect(notice, f.id).toMatch(/^SEPOLIA READ-ONLY/);
    if (f.kind === 'DEMO / SIMULATION') expect(notice, f.id).toBe('DEMO / SIMULATION');
    await page.goto('/');
  }
  await expect(page.getByRole('complementary', {name: 'Giới hạn công bố'})).toContainText('PROD-REPUTATION-001 OPEN');
  expect(publishedFeatures.some(f => f.kind === 'LIVE ON-CHAIN')).toBe(false);
  expect(await walletRequests(page)).toEqual([]); expect(observation.writes).toEqual([]);
});

/** A public node that knows one funded project with two milestones; every other contract call fails. */
function fundedEscrowNode() {
  const at = 1_790_000_000, day = 86_400, two = '0x2222222222222222222222222222222222222222';
  const milestone = (allocation: bigint, state: number, days: number) => ({allocation, submissionDeadline: BigInt(at + days * day), criteriaHash: `0x${'11'.repeat(32)}`, evidenceHash: `0x${'00'.repeat(32)}`, evidenceURI: '', reviewDeadline: 0n, retryDeadline: 0n, rejectionCount: 0, state});
  const values: Record<string, unknown> = {creator: two, reviewer: '0x3333333333333333333333333333333333333333', fundingToken: phase1.contracts.mockUSDC.address, fundingGoal: 900_000_000n, fundingDeadline: BigInt(at + 5 * day),
    reviewPeriod: 172_800n, retryPeriod: 172_800n, projectState: 1, currentMilestoneId: 0n, totalContributed: 900_000_000n, totalReleaseCredited: 0n, creatorWithdrawable: 0n, totalCreatorWithdrawn: 0n, remainingRefundPool: 0n, totalRefunded: 0n, milestoneCount: 2n};
  const milestones = [milestone(400_000_000n, 1, 20), milestone(500_000_000n, 0, 40)];
  const one = (data: Hex): Hex => {
    const {functionName, args} = decodeFunctionData({abi: [...phase1EscrowAbi, ...phase1TokenAbi] as any, data}) as {functionName: string; args?: any[]};
    const result = functionName === 'getMilestone' ? milestones[Number(args![0])] : values[functionName];
    if (result === undefined) throw new Error(functionName);
    return encodeFunctionResult({abi: phase1EscrowAbi as any, functionName, result} as any);
  };
  return (method: string, params: any[]): unknown => {
    if (method === 'eth_getCode') return '0x60006000';
    if (method === 'eth_getBlockByNumber') return {number: '0xb80000', hash: `0x${'ab'.repeat(32)}`, parentHash: `0x${'aa'.repeat(32)}`, timestamp: `0x${at.toString(16)}`, transactions: [], uncles: [], gasLimit: '0x1', gasUsed: '0x0', size: '0x1', difficulty: '0x0', extraData: '0x', baseFeePerGas: '0x1'};
    if (method !== 'eth_call') return undefined;
    try {
      const {args} = decodeFunctionData({abi: multicall3Abi, data: params[0].data});
      return encodeFunctionResult({abi: multicall3Abi, functionName: 'aggregate3', result: (args![0] as readonly {callData: Hex}[]).map(call => {try {return {success: true, returnData: one(call.callData)};} catch {return {success: false, returnData: '0x' as Hex};}})});
    } catch {return undefined;}
  };
}

for (const width of [390, 768, 1440]) for (const provider of [false, true]) test(`escrow state, capital and milestone deadlines are readable without connecting a wallet at ${width}px (${provider ? 'idle' : 'no'} provider)`, async ({context, page}) => {
  await page.setViewportSize({width, height: 900});
  const observation = await observe(context, provider, false, fundedEscrowNode());
  await page.goto('/sepolia');
  const main = page.locator('main');
  await expect(main).toContainText('900 mUSDC'); await expect(main).toContainText('400 mUSDC'); await expect(main).toContainText('500 mUSDC');
  await expect(main).toContainText('Trạng thái: Đang thực hiện'); await expect(main).toContainText('1 / 2 · Chờ bằng chứng');
  const schedule = main.getByRole('region', {name: 'Lịch dự án'}); await expect(schedule.getByText('Hạn nộp bằng chứng')).toHaveCount(2);
  await expect(schedule).toContainText('11/10/2026 lúc'); await expect(schedule).toContainText('31/10/2026 lúc');
  await sharedShell(page); expect(observation.writes).toEqual([]);
});
