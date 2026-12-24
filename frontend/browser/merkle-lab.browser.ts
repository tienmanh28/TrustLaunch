import {test as base, expect, type BrowserContext, type Page} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const ROOT = '0xb22c0efd0d3e042bd140fbbad6f313b2cedbcc1b3b30abab7b96cddefb4b806d';
const EMPTY_LEAF_ROOT = '0xbc36789e7a1e281436464229828f817d6612f7b477d66591ff96a9e064bcc98a';
const leaf = (page: Page, index: number) => page.getByLabel('Leaf #' + index, {exact: true});
const action = (page: Page, name: string) => page.getByRole('button', {name, exact: true});
const pinned = (page: Page) => page.getByTestId('merkle-committed-root');
const result = (page: Page) => page.getByTestId('merkle-result').locator('strong');
async function build(page: Page) {await action(page, 'Tạo cây và proof').click(); await expect(pinned(page)).toBeVisible();}
async function verify(page: Page, expected: 'VALID' | 'INVALID') {
  await action(page, 'Xác minh proof').click(); await expect(result(page)).toHaveText(expected);
}

async function isolate(context: BrowserContext, page: Page) {
  const network: string[] = [], errors: string[] = [], logs: string[] = [];
  await context.addInitScript(() => {
    const methods: string[] = [];
    Object.assign(window, {merkleWalletRequests: methods});
    localStorage.setItem('trustlaunch.onboarding', 'seen');
    // A present provider must remain completely unused, including account discovery.
    Object.defineProperty(window, 'ethereum', {configurable: true, value: {
      isMetaMask: true, on() {}, removeListener() {},
      request: async ({method}: {method: string}) => {methods.push(method); throw Error('Wallet disabled in this lab');},
    }});
  });
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin === 'http://127.0.0.1:4322' && ['GET', 'HEAD'].includes(request.method())
      && !['fetch', 'xhr'].includes(request.resourceType()) && !url.pathname.startsWith('/api/')) return route.continue();
    network.push(request.method() + ' ' + request.url());
    return route.abort('blockedbyclient'); // Never forward a request to a real RPC/service.
  });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => logs.push(message.text()));
  return async () => {
    expect(network, 'No fetch, XHR, RPC, analytics or external requests').toEqual([]);
    expect(errors, 'No browser/Worker runtime errors').toEqual([]);
    expect(logs.join('\n')).not.toContain('PRIVATE-MERKLE-INPUT');
    expect(await page.evaluate(() => (window as unknown as {merkleWalletRequests: string[]}).merkleWalletRequests)).toEqual([]);
    await expect(page.getByRole('button', {name: /kết nối ví|connect wallet/i})).toHaveCount(0);
  };
}

// All workflow tests use a built local application and real module Web Workers.
const test = base.extend<{localOnly: void}>({
  localOnly: [async ({context, page}, use) => {
    const check = await isolate(context, page); await use(); await check();
  }, {auto: true}],
});

test('build, copy, verify, all four tamper controls and malformed input', async ({context, page}) => {
  const workers: string[] = []; page.on('worker', worker => workers.push(worker.url()));
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/lab?tool=merkle'); await expect(page.getByRole('heading', {name: 'Merkle Tree Lab', exact: true})).toBeVisible();
  await expect(pinned(page)).toHaveCount(0); await build(page); await expect(pinned(page)).toHaveText(ROOT);
  await expect(page.getByTestId('merkle-proof-path').locator('li')).toHaveCount(2);
  await action(page, 'Sao chép root').click(); await expect(action(page, 'Đã sao chép')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(ROOT);
  await verify(page, 'VALID');
  for (const control of ['Sửa leaf mẫu', 'Sửa sibling mẫu', 'Dùng root khác', 'Dùng index khác']) {
    await action(page, control).click(); await expect(result(page)).toHaveCount(0);
    await verify(page, 'INVALID'); await expect(pinned(page)).toHaveText(ROOT);
    await action(page, 'Khôi phục proof gốc').click(); await verify(page, 'VALID');
  }
  for (const label of ['Expected root', 'Sibling tầng 0', 'Index dùng để xác minh']) {
    await page.getByLabel(label, {exact: true}).fill('bad');
    await action(page, 'Xác minh proof').click(); await expect(result(page)).toContainText('INPUT ERROR');
    await expect(page.getByLabel(label, {exact: true})).toHaveAttribute('aria-invalid', 'true');
    await expect(pinned(page)).toHaveText(ROOT); await action(page, 'Khôi phục proof gốc').click();
  }
  await verify(page, 'VALID'); expect(workers.length).toBeGreaterThan(10);
  expect(workers.every(url => /merkleLab\.worker-.*\.js$/.test(url))).toBe(true);
});

test('empty list, singleton empty text, Unicode, odd leaves and duplicate indexes', async ({page}) => {
  await page.goto('/lab?tool=merkle');
  for (let i = 0; i < 3; i++) await action(page, 'Xóa leaf #0').click();
  await expect(action(page, 'Tạo cây và proof')).toBeDisabled(); await expect(page.getByRole('alert')).toContainText('Cần ít nhất một leaf');
  await action(page, 'Thêm leaf').click(); await build(page); await expect(pinned(page)).toHaveText(EMPTY_LEAF_ROOT);
  await expect(action(page, 'Sửa sibling mẫu')).toBeDisabled(); await verify(page, 'VALID');
  await leaf(page, 0).fill('Tiếng Việt 🚀'); await build(page); await verify(page, 'VALID');
  await action(page, 'Đặt lại mẫu').click(); await page.getByLabel('Leaf được chọn', {exact: false}).selectOption('2');
  await build(page); await expect(pinned(page)).toHaveText(ROOT);
  await expect(page.locator('.mk-duplicate')).toHaveCount(1); await verify(page, 'VALID');
  await action(page, 'Thêm leaf').click(); await leaf(page, 3).fill('c');
  await page.getByLabel('Leaf được chọn', {exact: false}).selectOption('3'); await build(page);
  await expect(pinned(page)).toHaveText(ROOT); await expect(page.locator('.mk-root-box')).toContainText('leaf #3');
  await expect(page.locator('.mk-duplicate')).toHaveCount(0); await verify(page, 'VALID');
});

test('byte validation, source changes, repeated edits and reset reject stale results', async ({page}) => {
  await page.goto('/lab?tool=merkle'); await leaf(page, 0).fill('🚀'.repeat(257));
  await expect(page.getByText('Vượt 1.024 byte UTF-8.', {exact: true})).toBeVisible();
  await expect(action(page, 'Tạo cây và proof')).toBeDisabled();
  await leaf(page, 0).fill('PRIVATE-MERKLE-INPUT'); await build(page); const changedRoot = await pinned(page).textContent();
  expect(changedRoot).not.toBe(ROOT); await verify(page, 'VALID');
  await leaf(page, 0).fill('second'); await expect(pinned(page)).toHaveCount(0);
  await action(page, 'Tạo cây và proof').click(); await action(page, 'Đặt lại mẫu').click();
  await expect(pinned(page)).toHaveCount(0); await expect(leaf(page, 0)).toHaveValue('a');
  await build(page); await expect(pinned(page)).toHaveText(ROOT); await verify(page, 'VALID');
  await page.reload(); await expect(leaf(page, 0)).toHaveValue('a'); await expect(pinned(page)).toHaveCount(0);
});

test('Hash Lab stays the default and navigation/back/refresh remain local', async ({page}) => {
  await page.goto('/lab'); await expect(page.getByRole('heading', {level: 1})).toContainText('Hash Lab');
  const nav = page.getByRole('navigation', {name: 'Chọn phòng thí nghiệm'});
  await nav.getByRole('link', {name: 'Merkle Tree', exact: true}).click(); await build(page); await verify(page, 'VALID');
  await page.reload(); await expect(page.getByRole('heading', {level: 1})).toHaveText('Merkle Tree Lab');
  await expect(pinned(page)).toHaveCount(0); await page.goBack();
  await expect(page.getByRole('heading', {level: 1})).toContainText('Hash Lab');
  await page.goForward(); await expect(page.getByRole('heading', {level: 1})).toHaveText('Merkle Tree Lab');
  await nav.getByRole('link', {name: 'Hash Commitment', exact: true}).click();
  await expect(page.getByRole('heading', {level: 1})).toContainText('Hash Lab');
});

for (const [width, theme] of [[360, 'light'], [390, 'dark'], [768, 'light'], [1440, 'dark']] as const) {
  test(`responsive keyboard workflow at ${width}px / ${theme}`, async ({context, page}, testInfo) => {
    await context.addInitScript(theme => localStorage.setItem('trustlaunch-theme', theme), theme);
    await page.setViewportSize({width, height: 900}); await page.goto('/lab?tool=merkle');
    const merkleLink = page.getByRole('navigation', {name: 'Chọn phòng thí nghiệm'}).getByRole('link', {name: 'Merkle Tree', exact: true});
    await merkleLink.focus(); await page.keyboard.press('Tab'); await expect(action(page, 'Xóa leaf #0')).toBeFocused();
    await page.keyboard.press('Tab'); await expect(leaf(page, 0)).toBeFocused();
    expect(await leaf(page, 0).evaluate(el => getComputedStyle(el).outlineStyle)).not.toBe('none');
    await leaf(page, 0).press('ControlOrMeta+A'); await page.keyboard.type('Keyboard UTF-8');
    await action(page, 'Tạo cây và proof').focus(); await page.keyboard.press('Enter'); await expect(pinned(page)).toBeVisible();
    await action(page, 'Xác minh proof').focus(); await page.keyboard.press('Enter'); await expect(result(page)).toHaveText('VALID');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    const outOfBounds = await page.locator('.merkle-lab button, .merkle-lab input, .merkle-lab textarea, .merkle-lab code').evaluateAll(elements =>
      elements.filter(el => {const r = el.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1);}).map(el => el.tagName));
    expect(outOfBounds).toEqual([]);
    if (width === 390 || width === 1440) {
      await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'}));
      await page.screenshot({path: testInfo.outputPath(`merkle-${width}.png`), fullPage: true});
      await page.evaluate(readFileSync(resolve('node_modules/axe-core/axe.min.js'), 'utf8')); // not a script tag: the site's CSP refuses inline script
      const violations = await page.evaluate(async () => {
        const axe = (window as unknown as {axe: {run: (selector: string) => Promise<{violations: {id: string; nodes: {target: string[]}[]}[]}>}}).axe;
        return (await axe.run('.merkle-lab')).violations.map(v => ({id: v.id, targets: v.nodes.map(n => n.target)}));
      });
      expect(violations).toEqual([]);
    }
  });
}
