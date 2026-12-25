import {test, expect, type BrowserContext, type Page} from '@playwright/test';
import {fullTitle, PAGE_META, SHARE_IMAGE} from '../src/app/pageMeta';
import {discoveryFeatures} from '../src/features/publication/featureCatalog';
const PROJECT = '0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38';
// Hosted runs load each lazy route chunk from Cloudflare through request interception; allow for network latency there only.
const HOSTED = !!process.env.TRUSTLAUNCH_PUBLICATION_URL, LOAD = {timeout: HOSTED ? 20_000 : 5_000};
const GOV = '0x8888888888888888888888888888888888888888';
const ROUTES = ['/', '/dung-thu', '/features', '/about', '/docs', '/bat-dau/tao-du-an', '/bat-dau/gop-von', '/bat-dau/tham-dinh', '/demo/journey',
  '/sepolia', '/sepolia/projects', `/sepolia/projects/${PROJECT}`, '/sepolia/dashboard', '/sepolia/reviewer', '/sepolia/create',
  '/sepolia/evidence', '/credentials', '/vesting', '/governance', '/governance/proposals', `/governance/proposals/${GOV}/1`, `/governance/proposals/${GOV}/99`,
  '/phase5', '/challenges', '/lab', '/research', '/research/openai', '/research/mo-hinh/opentrace', '/404'];
// Links of the retired browser-only demo, and where each one goes now.
const MOVED = [['/bat-dau', '/'], ['/explore', '/bat-dau/gop-von'], ['/projects/opentrace', '/bat-dau/gop-von'], ['/projects/opentrace?tab=economics', '/research/mo-hinh/opentrace'], ['/dashboard', '/bat-dau/gop-von'],
  ['/create', '/bat-dau/tao-du-an'], ['/founder/projects/opentrace', '/bat-dau/tao-du-an'], ['/activity', '/']];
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
  context.on('console', message => {if (/Content Security Policy|Permissions-Policy/i.test(message.text())) forbidden.push(message.text());});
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
    if (/^(\/owner)?\/(bat-dau.*)?$/.test(path)) await expect(page.locator('main').getByText('MÔ PHỎNG').first(), path).toBeVisible();
    else await expect(page.getByRole('note', {name: 'Chế độ trải nghiệm'}), path).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), path).toBe(true);
  }
  for (const [from, to] of MOVED) for (const prefix of ['', '/owner']) {await page.goto(prefix + from); await expect(page, prefix + from).toHaveURL(baseURL + to); await expect(page.locator('main h1').first()).toBeVisible(LOAD);}
  await page.goto('/credentials'); await page.reload(); await expect(page.getByRole('heading', {name: 'CredentialNFT · xác minh hoàn tất dự án'})).toBeVisible();
  expect(await page.evaluate(() => (window as any).publicationWallet.calls)).toEqual([]);
  expect(errors).toEqual([]); expect(observed.writes).toEqual([]); expect(observed.forbidden).toEqual([]);
});
test('each main page has its own title and description in the first answer, where link previews look', async ({request, page, context, baseURL}) => {
  await Promise.all(Object.entries(PAGE_META).map(async ([path, {title, description}]) => {
    const answer = await request.get(baseURL + path); expect(answer.status(), path).toBe(200); expect(answer.url(), path).toBe(baseURL + path);
    const html = await answer.text(); expect(html, path).toContain(`<title>${fullTitle(title)}</title>`); expect(html.split(`content="${description}"`).length - 1, path).toBe(2);
  }));
  const image = await request.get(baseURL + SHARE_IMAGE); expect(image.status()).toBe(200); expect(image.headers()['content-type']).toBe('image/png');
  await fixture(context, baseURL!); await page.goto('/?lang=en'); await expect(page.locator('html')).toHaveAttribute('lang', 'en'); await expect(page).toHaveTitle(PAGE_META['/'].title);
  await page.goto('/?lang=vi'); await expect(page).toHaveTitle('TrustLaunch — Gọi vốn theo từng cột mốc, minh bạch bằng blockchain');
  await page.goto('/lab?tool=merkle'); await expect(page).toHaveTitle(/Merkle.* \| TrustLaunch$/);
  for (const missing of [`/governance/proposals/${GOV}/99`, '/governance/proposals/0x1/1']) {await page.goto(missing); await expect(page).toHaveTitle('Không tìm thấy đề xuất | TrustLaunch');}
});
test('feature discovery links resolve to the reviewed routes without wallet discovery', async ({context, page, baseURL}) => {
  const observed = await fixture(context, baseURL!, true);
  await page.goto('/'); await expect(page.getByRole('heading', {name: 'Hôm nay bạn muốn làm gì?'})).toBeVisible();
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

/** The simulation, driven the way a visitor does: one main button at a time, and the stand-in wallet window. */
function simulation(page: Page) {
  const main = page.locator('.bf-center .bf-main').first(), title = page.locator('.bf-center h2').first();
  const self = {
    title, main,
    at: (text: string | RegExp) => expect(title).toHaveText(text),
    async press(label?: string | RegExp) {if (label) await expect(main).toContainText(label); await expect(main).toBeEnabled(); await main.click();},
    async confirm() {await page.getByRole('dialog', {name: 'Ví mô phỏng'}).getByRole('button', {name: 'Xác nhận'}).click(); await expect(page.getByRole('dialog', {name: 'Ví mô phỏng'})).toHaveCount(0);},
    async sign(label: string | RegExp, done: string | RegExp) {await self.press(label); await self.confirm(); await self.at(done);},
    /** Two signatures in a row, each one pressed by the visitor. */
    async signTwice(done: string | RegExp) {await self.press('Lần 1 trên 2'); await self.confirm(); await self.press('Lần 2 trên 2'); await self.confirm(); await self.at(done);},
    async onward(next: string | RegExp) {await self.press('Đi tiếp'); await self.at(next);},
    async role(name: string, next?: string | RegExp) {await page.getByRole('navigation', {name: 'Đổi vai trong cùng dự án'}).getByRole('link', {name}).click(); if (next) await self.at(next);},
    async happens(label: string) {
      const more = page.getByText('Mô phỏng: thử tình huống khác'), button = page.getByRole('button', {name: label, exact: true});
      if (await more.count() && !await button.isVisible()) await more.click();
      await button.click();
    },
    async create(goal: string) {
      await page.goto('/'); await page.getByRole('link', {name: /^Tạo dự án/}).first().click(); await self.at('Kể về dự án của bạn');
      await page.getByLabel('Tên dự án').fill('Lớp học vẽ cuối tuần'); await page.getByLabel('Dự án làm gì?').fill('Mở lớp vẽ miễn phí.');
      await page.getByLabel('Số vốn cần').fill(goal); await page.getByLabel('Thế nào là làm xong?').fill('Dạy đủ 8 buổi, có ảnh.');
      await self.press('Xem lại và tiếp tục'); await self.press('Đưa file lên và kiểm tra'); await expect(page.getByText('nội dung khớp hoàn toàn')).toBeVisible();
      await self.sign(/Tạo/, 'Két của dự án đã sẵn sàng!'); await self.press('Đi tiếp');
      if (await title.innerText() === 'Lấy token thử trước đã') {await self.press(/Nhận/); await self.confirm();}
      await self.at('Để sẵn tiền công thẩm định'); await self.signTwice('Dự án đã mở nhận vốn!'); await self.onward('Chờ mọi người góp vốn');
    },
    async contribute(amount: string) {
      await self.role('Người góp vốn', 'Nhận token thử'); await self.sign(/Nhận/, 'Ví bạn đã có token thử!'); await self.onward('Góp vốn cho dự án');
      await page.getByLabel(/Bạn muốn góp/).fill(amount); await self.signTwice('Cảm ơn bạn!'); await self.onward('Theo dõi dự án');
    },
    async handIn(text: string) {
      await page.getByRole('textbox', {name: /Bằng chứng/}).fill(text); await self.press('Tiếp tục'); await self.press('Đưa file lên và kiểm tra');
      await self.sign(/Nộp/, 'Đã khoá bằng chứng!'); await self.onward('Mời người thẩm định'); await page.getByRole('button', {name: 'Điền sẵn ví dụ'}).click(); await self.sign('Gửi lời mời', 'Đã gửi lời mời!'); await self.onward('Chờ kết quả thẩm định');
    },
    async decide(answer: RegExp, reason: string, done: string | RegExp) {
      await page.getByRole('radio', {name: answer}).check(); await page.getByRole('textbox', {name: /lý do/i}).fill(reason);
      for (const box of await page.locator('.bf-center input[type=checkbox]').all()) await box.check();
      await self.sign('Gửi quyết định', done);
    },
  };
  return self;
}
test('one simulated project through all three roles: rejected once, accepted the second time, badge and all', async ({context, page, baseURL}) => {
  test.setTimeout(120_000);
  const observed = await fixture(context, baseURL!, true), sim = simulation(page);
  await sim.create('60'); await sim.contribute('60');
  await sim.role('Người thẩm định', 'Nhận token thử'); await sim.sign(/Nhận/, 'Ví bạn đã có token thử!'); await sim.onward('Đặt cọc 100 mUSDC'); await sim.signTwice('Bạn đã sẵn sàng nhận việc!');
  await sim.role('Chủ dự án', 'Khởi động dự án'); await sim.sign('Khởi động', 'Dự án đã bắt đầu!'); await sim.onward(/Nộp bằng chứng/); await sim.handIn('Dạy đủ 8 buổi.');
  await sim.role('Người thẩm định', 'Nhận lời mời'); await sim.sign('Nhận việc', 'Bạn đã nhận việc!'); await sim.onward('Xem bằng chứng và quyết định');
  await sim.decide(/^Chưa đạt/, 'Thiếu ảnh.', 'Đã ghi quyết định: chưa đạt'); await sim.onward('Nhận tiền công');
  await sim.role('Chủ dự án', /^Nộp (lại )?bằng chứng/); await sim.handIn('Đã bổ sung ảnh của 8 buổi.');
  await sim.role('Người thẩm định', 'Nhận lời mời'); await sim.sign('Nhận việc', 'Bạn đã nhận việc!'); await sim.onward('Xem bằng chứng và quyết định');
  await sim.decide(/^Đạt/, 'Đủ 8 buổi, có ảnh.', 'Đã ghi quyết định: đạt!'); await sim.onward('Nhận tiền công'); await sim.sign(/Nhận 20 mUSDC/, /20 mUSDC đã về ví!/);
  await sim.role('Chủ dự án', 'Nhận tiền về ví'); await sim.press('Chốt cột mốc'); await sim.confirm(); await sim.sign('Nhận 60 mUSDC', '60 mUSDC đã về ví!');
  await sim.onward('Nhận huy hiệu hoàn thành'); await sim.sign('Nhận huy hiệu', 'Huy hiệu đã về ví bạn!');
  await expect(page.locator('main').getByText('MÔ PHỎNG').first()).toBeVisible();
  // Nothing here is a transaction: no Etherscan link, no wallet call, no RPC.
  await expect(page.locator('main a[href*="etherscan"]')).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).publicationWallet.calls)).toEqual([]); expect(observed.rpc).toEqual([]); expect(observed.writes).toEqual([]);
});
test('a simulated project that misses its goal gives the money back; saying no in the wallet window changes nothing', async ({context, page, baseURL}) => {
  test.setTimeout(90_000);
  const observed = await fixture(context, baseURL!, true), sim = simulation(page);
  await sim.create('80'); await sim.contribute('30'); await sim.happens('Hết hạn mà chưa gom đủ tiền');
  await sim.at('Mở hoàn tiền cho mọi người');
  await sim.press(); await page.getByRole('dialog', {name: 'Ví mô phỏng'}).getByRole('button', {name: 'Huỷ, chưa gửi'}).click();
  await expect(page.locator('.bf-error')).toBeVisible(); await sim.at('Mở hoàn tiền cho mọi người');
  await sim.press(); await sim.confirm(); await expect(sim.title).toHaveText(/Dự án không hoàn thành|Nhận lại tiền/);
  if (await sim.title.innerText() !== 'Nhận lại tiền') await sim.press('Đi tiếp');
  await sim.sign('Nhận lại tiền', '30 mUSDC đã về ví!'); await sim.press('Hoàn thành'); await sim.at('Bạn đã nhận lại tiền');
  expect(await page.evaluate(() => (window as any).publicationWallet.calls)).toEqual([]); expect(observed.rpc).toEqual([]); expect(observed.writes).toEqual([]);
});
test('the finished v2 project stays readable from saved data when Sepolia cannot be read', async ({context, page, baseURL}) => {
  const observed = await fixture(context, baseURL!, true);
  await page.goto('/'); await page.getByRole('link', {name: 'Mở dự án thật'}).click();
  await expect(page.getByRole('heading', {name: 'Dự án mẫu TrustLaunch v2'}).first()).toBeVisible();
  const journey = page.getByRole('region', {name: /Đã hoàn thành: 15 giao dịch thật/}); await expect(journey.locator('li')).toHaveCount(15);
  await expect(journey.locator('a[href^="https://sepolia.etherscan.io/tx/0x"]')).toHaveCount(15);
  await expect(page.locator('main')).toContainText(/dữ liệu (đã )?lưu/i, {timeout: 20_000}); await expect(page.locator('main')).toContainText(/Bản lưu lịch sử đến block/, {timeout: 20_000});
  await page.goto('/sepolia/projects'); await expect(page.locator('main')).toContainText('Dự án mẫu TrustLaunch v2', {timeout: 20_000});
  await expect(page.locator('main')).toContainText(/Đây là dữ liệu đã lưu đến block/, {timeout: 20_000});
  expect(observed.writes).toEqual([]);
});
