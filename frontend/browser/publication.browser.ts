import {test, expect, type BrowserContext} from '@playwright/test';
import {discoveryFeatures} from '../src/features/publication/featureCatalog';
const PROJECT = '0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38';
// Hosted runs load each lazy route chunk from Cloudflare through request interception; allow for network latency there only.
const HOSTED = !!process.env.TRUSTLAUNCH_PUBLICATION_URL, LOAD = {timeout: HOSTED ? 20_000 : 5_000};
const GOV = '0x8888888888888888888888888888888888888888';
const ROUTES = ['/', '/features', '/about', '/docs', '/explore', '/projects/opentrace', '/create', '/dashboard', '/founder/projects/opentrace', '/activity', '/demo/journey',
  '/sepolia', '/sepolia/projects', `/sepolia/projects/${PROJECT}`, '/sepolia/dashboard', '/sepolia/reviewer', '/sepolia/create',
  '/sepolia/evidence', '/credentials', '/vesting', '/governance', '/governance/proposals', `/governance/proposals/${GOV}/1`,
  '/phase5', '/challenges', '/lab', '/research', '/research/openai', '/404'];
async function fixture(context: BrowserContext, origin: string, wallet = false) {
  await context.addInitScript(wallet => {
    const calls: string[] = [], listeners = new Map<string, Set<(value: unknown) => void>>();
    let account = '0x1111111111111111111111111111111111111111', chain = '0xaa36a7', reject = false;
    Object.assign(window, {publicationWallet: {calls, setReject: (value: boolean) => {reject = value;}, emit: (event: string, value: string) => {
      if (event === 'chainChanged') chain = value; if (event === 'accountsChanged') account = value;
      for (const fn of listeners.get(event) ?? []) fn(event === 'accountsChanged' ? [value] : value);
    }}});
    if (!wallet) return;
    const provider = {isMetaMask: true, isConnected: () => true, on: (event: string, fn: (v: unknown) => void) => {if (!listeners.has(event)) listeners.set(event, new Set()); listeners.get(event)!.add(fn);},
      removeListener: (event: string, fn: (v: unknown) => void) => listeners.get(event)?.delete(fn), request: async ({method}: {method: string}) => {
        calls.push(method);
        if (method === 'eth_chainId') return chain;
        if (method === 'eth_requestAccounts' && reject) throw {code: 4001, message: 'User rejected fixture connection'};
        if (['eth_accounts', 'eth_requestAccounts'].includes(method)) return [account];
        throw new Error('Forbidden wallet method: ' + method);
      }};
    Object.defineProperty(window, 'ethereum', {value: provider, configurable: true});
  }, wallet);
  const rpc: string[] = [], writes: string[] = [], forbidden: string[] = [];
  await context.route('**/*', async route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin === origin) return route.continue();
    if (/localhost|127\.0\.0\.1|\/api\//.test(url.href)) forbidden.push(url.href);
    const headers = {'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'POST,OPTIONS'};
    if (request.method() === 'OPTIONS') return route.fulfill({status: 204, headers});
    if (request.method() !== 'POST') return route.fulfill({status: 503, headers, body: 'Test: external content unavailable'});
    try {
      const body = request.postDataJSON(), batch = Array.isArray(body) ? body : [body];
      for (const item of batch) {
        if (!/^eth_(chainId|blockNumber|call|getCode|getBlockByNumber|getBalance|getLogs)$/.test(item.method)) writes.push(item.method);
        rpc.push(item.method);
      }
      const responses = batch.map(item => ({jsonrpc: '2.0', id: item.id, ...(item.method === 'eth_chainId' ? {result: '0xaa36a7'}
        : item.method === 'eth_blockNumber' ? {result: '0xb80000'} : {error: {code: -32000, message: 'Test: RPC unavailable'}})}));
      await route.fulfill({headers, json: Array.isArray(body) ? responses : responses[0]});
    } catch {writes.push(url.href); await route.abort();}
  });
  return {rpc, writes, forbidden};
}
for (const width of [390, 1440]) test(`all published routes and their legacy /owner links support direct navigation and refresh at ${width}px`, async ({page, context, baseURL}) => {
  test.setTimeout(HOSTED ? 400_000 : 120_000);
  const observed = await fixture(context, baseURL!, true), errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({width, height: 900});
  for (const path of [...ROUTES, ...ROUTES.map(p => '/owner' + p)]) {
    await page.goto(path); await expect(page.locator('main h1').first(), path).toBeVisible(LOAD);
    await expect(page, path).toHaveURL(baseURL + (path.startsWith('/owner') ? path.slice(6) : path));
    await expect(page.getByRole('note', {name: 'Chế độ trải nghiệm'})).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), path).toBe(true);
  }
  await page.goto('/credentials'); await page.reload(); await expect(page.getByRole('heading', {name: 'CredentialNFT · xác minh hoàn tất dự án'})).toBeVisible();
  expect(await page.evaluate(() => (window as any).publicationWallet.calls)).toEqual([]);
  expect(errors).toEqual([]); expect(observed.writes).toEqual([]); expect(observed.forbidden).toEqual([]);
});
test('feature discovery links resolve to the reviewed routes without wallet discovery', async ({context, page, baseURL}) => {
  const observed = await fixture(context, baseURL!, true);
  await page.goto('/'); await expect(page.getByRole('heading', {name: 'Khám phá và thử các tính năng'})).toBeVisible();
  for (const feature of discoveryFeatures) {
    await expect(page.getByRole('link', {name: `Mở ${feature.title}`, exact: true})).toHaveAttribute('href', feature.href);
    const response = await context.request.get(baseURL + feature.href); expect(response.status(), feature.href).toBe(200);
  }
  expect(await page.evaluate(() => (window as any).publicationWallet.calls)).toEqual([]); expect(observed.writes).toEqual([]);
});
test('Vesting uses existing dashboard, changes fixtures and previews claim without a wallet request', async ({context, page, baseURL}) => {
  const observed = await fixture(context, baseURL!, true);
  await page.goto('/vesting'); await expect(page.getByTestId('releasable')).toHaveText('500 DEMO');
  await expect(page.getByRole('button', {name: 'Chuẩn bị claim', exact: true})).toBeDisabled();
  await page.getByRole('button', {name: 'Dùng ví Demo', exact: true}).click(); await page.getByRole('button', {name: 'Chuẩn bị claim', exact: true}).click();
  await expect(page.getByRole('region', {name: 'Claim preview'})).toContainText('0x4e71d92d');
  await expect(page.getByRole('button', {name: 'Chỉ xem trước · không gửi claim', exact: true})).toBeDisabled();
  await page.getByLabel('Vesting Demo scenario').selectOption('before'); await expect(page.getByTestId('releasable')).toHaveText('0 DEMO');
  await expect(page.getByRole('region', {name: 'Claim preview'})).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).publicationWallet.calls)).toEqual([]); expect(observed.rpc).toEqual([]); expect(observed.writes).toEqual([]);
});
test('existing Demo creation, funding, proof, termination and refund persist across direct navigation', async ({context, page, baseURL}) => {
  test.setTimeout(90_000);
  const observed = await fixture(context, baseURL!, true);
  await page.goto('/create'); await page.getByLabel(/^Tên dự án\s*\*?$/).fill('Owner publication Demo');
  await page.getByRole('button', {name: 'Tiếp tục', exact: true}).click();
  await page.getByLabel(/^Mục tiêu gọi vốn \(Mock USDC\)\s*\*?$/).fill('1000');
  await page.getByRole('button', {name: 'Tiếp tục', exact: true}).click();
  await page.getByRole('button', {name: 'Tiếp tục', exact: true}).click();
  await page.getByRole('button', {name: 'Tạo dự án minh họa', exact: true}).click();
  await expect(page).toHaveURL(/\/projects\/[^/]+$/); await expect(page.getByRole('heading', {name: 'Owner publication Demo', exact: true})).toBeVisible();
  const projectURL = page.url();
  await page.getByRole('button', {name: 'Góp vốn mô phỏng (Mock USDC)', exact: true}).first().click();
  const contribution = page.getByRole('dialog'); await contribution.getByPlaceholder('Nhập số tiền...').fill('1000');
  await contribution.getByRole('button', {name: '1. Mô phỏng cấp quyền', exact: true}).click();
  await expect(contribution.getByRole('button', {name: '2. Xác nhận góp vốn mô phỏng', exact: true})).toBeEnabled();
  await contribution.getByRole('button', {name: '2. Xác nhận góp vốn mô phỏng', exact: true}).click();
  await expect(contribution).toContainText('Demo Tx:'); await contribution.getByRole('button', {name: 'Hoàn tất & Đóng', exact: true}).click();
  await page.getByRole('link', {name: 'Founder Portal', exact: true}).click();
  await page.getByRole('button', {name: 'Nộp bằng chứng', exact: true}).first().click();
  await page.getByLabel(/^Tóm tắt công việc đã hoàn thành\s*\*?$/).fill('Owner review: bằng chứng Demo, không on-chain.');
  await page.getByRole('button', {name: 'Lưu bằng chứng mô phỏng', exact: true}).click();
  await expect(page.getByRole('button', {name: 'Mở biểu quyết', exact: true}).first()).toBeVisible();
  await page.getByRole('button', {name: 'Chấm dứt chiến dịch', exact: true}).click();
  await page.getByRole('button', {name: 'Tôi hiểu và xác nhận chấm dứt dự án', exact: true}).click();
  await expect(page.getByRole('button', {name: 'Chấm dứt chiến dịch', exact: true})).toHaveCount(0);
  await page.goto('/dashboard'); await page.getByRole('tab', {name: /Hoàn tiền \(Refunds\)/}).click();
  const card = page.locator('div').filter({has: page.getByText('Owner publication Demo', {exact: true})}).filter({has: page.getByRole('button', {name: 'Nhận hoàn tiền mô phỏng', exact: true})}).last();
  await card.getByRole('button', {name: 'Nhận hoàn tiền mô phỏng', exact: true}).click();
  await page.getByRole('button', {name: 'Xác nhận nhận hoàn tiền mô phỏng', exact: true}).click();
  await expect(page.getByText('Đã nhận hoàn tiền mô phỏng!', {exact: true})).toBeVisible();
  await page.goto(projectURL); await page.reload(); await expect(page.getByRole('heading', {name: 'Owner publication Demo', exact: true})).toBeVisible();
  expect(await page.evaluate(() => (window as any).publicationWallet.calls)).toEqual([]); expect(observed.rpc).toEqual([]); expect(observed.writes).toEqual([]);
});
test('Governance validates existing sandbox payload, previews proposal/vote/queue/execute with no signing', async ({context, page, baseURL}) => {
  const observed = await fixture(context, baseURL!, true); await page.goto('/governance');
  await page.getByRole('button', {name: 'Dùng ví Demo', exact: true}).click();
  await page.getByLabel('Proposed page size').fill('101'); await page.getByLabel('Proposal description').fill('Owner sandbox preview');
  await page.getByRole('button', {name: 'Preview proposal', exact: true}).click(); await expect(page.getByRole('alert')).toContainText('Page size');
  await page.getByLabel('Proposed page size').fill('30'); await page.getByRole('button', {name: 'Preview proposal', exact: true}).click();
  await expect(page.getByRole('region', {name: 'Governance preview'})).toContainText('Action: propose');
  await expect(page.getByRole('button', {name: 'Chỉ xem trước · không gửi giao dịch', exact: true})).toBeDisabled();
  await page.getByRole('link', {name: 'Proposal 1', exact: true}).click(); await page.getByRole('button', {name: 'Dùng ví Demo', exact: true}).click();
  await page.getByRole('button', {name: 'Vote For', exact: true}).click(); await expect(page.getByRole('region', {name: 'Governance preview'})).toContainText('Action: vote');
  await page.getByLabel('Governance Demo state').selectOption('Succeeded'); await page.getByRole('button', {name: 'Xếp hàng đề xuất (queue)', exact: true}).click();
  await expect(page.getByRole('region', {name: 'Governance preview'})).toContainText('Action: queue');
  await page.getByLabel('Governance Demo state').selectOption('Queued'); await page.getByRole('button', {name: 'Thực thi đề xuất (execute)', exact: true}).click();
  await expect(page.getByRole('region', {name: 'Governance preview'})).toContainText('Action: execute');
  await page.goto('/governance'); await page.getByLabel('Governor mode').selectOption('0x7777777777777777777777777777777777777777');
  await expect(page.getByLabel('Governance Demo state').locator('option')).toHaveText(['Pending', 'Active', 'Succeeded', 'Defeated']);
  expect(await page.evaluate(() => (window as any).publicationWallet.calls)).toEqual([]); expect(observed.rpc).toEqual([]); expect(observed.writes).toEqual([]);
});
test('Credential handles invalid input, RPC failure and edit invalidation without showing a verified result', async ({context, page, baseURL}) => {
  await fixture(context, baseURL!, true); await page.goto('/credentials');
  await page.getByLabel('Credential project ID').fill('0x1234'); await page.getByRole('button', {name: 'Xác minh credential', exact: true}).click();
  await expect(page.getByRole('alert')).toContainText('bytes32');
  await page.getByRole('button', {name: 'Dùng dự án D2 đã hoàn tất'}).click(); await page.getByRole('button', {name: 'Xác minh credential', exact: true}).click();
  await expect(page.getByRole('alert')).toContainText('Không xác minh được credential'); await expect(page.getByTestId('credential-issued')).toHaveCount(0);
  await page.getByLabel('Credential project ID').fill('0x' + '1'.repeat(64)); await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('region', {name: 'Kết quả xác minh credential'})).toHaveCount(0);
});
test('wallet connection is explicit; wrong chain, rejected access and account/network changes remain read-only', async ({context, page, baseURL}) => {
  const observed = await fixture(context, baseURL!, true); await page.goto('/sepolia/dashboard');
  await expect(page.getByRole('heading', {name: 'Kết nối ví để xem dự án của bạn'})).toBeVisible();
  expect(await page.evaluate(() => (window as any).publicationWallet.calls)).toEqual([]);
  await page.evaluate(() => (window as any).publicationWallet.setReject(true));
  await page.locator('.topbar-wallet').click(); await page.getByLabel('Trạng thái ví').click(); await expect(page.locator('.wallet-status-content')).toContainText(/từ chối|rejected/i);
  await page.evaluate(() => {(window as any).publicationWallet.setReject(false); (window as any).publicationWallet.emit('chainChanged', '0x2105');});
  await page.locator('.topbar-wallet').click(); await expect(page.locator('.wallet-network-warning')).toContainText('Base');
  await page.evaluate(() => {(window as any).publicationWallet.emit('accountsChanged', '0x2222222222222222222222222222222222222222'); (window as any).publicationWallet.emit('chainChanged', '0xaa36a7');});
  await expect(page.locator('.topbar-wallet')).toContainText('0x2222');
  const methods = await page.evaluate(() => (window as any).publicationWallet.calls as string[]);
  expect(methods).toContain('eth_requestAccounts'); expect(methods.every(m => ['eth_chainId', 'eth_accounts', 'eth_requestAccounts'].includes(m))).toBe(true);
  expect(observed.writes).toEqual([]);
});
test('published evidence viewer refuses automatic fetch of arbitrary/internal HTTPS sources', async ({context, page, baseURL}) => {
  const observed = await fixture(context, baseURL!, true);
  await page.goto('/sepolia/evidence?uri=' + encodeURIComponent('https://localhost/private') + '&hash=0x00');
  await expect(page.getByRole('alert')).toContainText('chỉ tải IPFS'); expect(observed.forbidden).toEqual([]);
});
