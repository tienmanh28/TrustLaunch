import {test as base, expect, type Page} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {POW_VECTORS as REF} from '../src/features/lab/powModel.fixtures';
const action = (page: Page, name: string) => page.getByRole('button', {name, exact: true});
const state = (page: Page) => page.getByTestId('pow-state');
const start = async (page: Page) => {await action(page, 'Start tìm nonce').click();};
const controls = async (page: Page) => {await action(page, 'Mẫu Pause / Cancel').click(); await start(page); await expect(action(page, 'Pause')).toBeEnabled();};
const live = (page: Page) => page.workers().filter(w => /powLab\.worker-.*\.js$/.test(w.url())).length;
const test = base.extend<{localOnly: void}>({localOnly: [async ({context, page}, use) => {
  const requests: string[] = [], wallets: string[] = [], errors: string[] = [], logs: string[] = [];
  await context.exposeBinding('__recordPowWallet', (_, method: string) => wallets.push(method));
  await context.addInitScript(() => {
    localStorage.setItem('trustlaunch.onboarding', 'seen');
    Object.defineProperty(window, 'ethereum', {configurable: true, value: {isMetaMask: true, on() {}, removeListener() {}, request: async ({method}: {method: string}) => {
      await (window as unknown as {__recordPowWallet: (method: string) => Promise<void>}).__recordPowWallet(method); throw Error('No wallet in this offline lab');
    }}});
  });
  await context.route('**/*', route => {
    const request = route.request(), url = new URL(request.url());
    if (url.origin === 'http://127.0.0.1:4322' && ['GET', 'HEAD'].includes(request.method()) && !['fetch', 'xhr'].includes(request.resourceType()) && !url.pathname.startsWith('/api/')) return route.continue();
    requests.push(request.method() + ' ' + request.url()); return route.abort('blockedbyclient');
  });
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => logs.push(m.text()));
  await use();
  expect(wallets, 'No provider calls').toEqual([]); expect(requests, 'No RPC/fetch/API/analytics/external requests').toEqual([]); expect(errors).toEqual([]);
  expect(logs.join('\n')).not.toContain('PRIVATE-POW-INPUT');
  await expect(page.getByRole('button', {name: /kết nối ví|connect wallet/i})).toHaveCount(0);
}, {auto: true}]});

test('approved header, real module Worker, deterministic solution, copy and verifier', async ({context, page}) => {
  const workers: string[] = []; page.on('worker', worker => workers.push(worker.url()));
  await context.grantPermissions(['clipboard-read', 'clipboard-write']); await page.goto('/lab?tool=pow');
  await expect(page.getByRole('heading', {level: 1})).toHaveText('Proof of Work Lab'); await expect(state(page)).toHaveText('IDLE'); expect(live(page)).toBe(0);
  await expect(page.getByTestId('pow-header-bytes')).toHaveText(REF.main.first.headerHex); await expect(page.getByTestId('pow-target')).toHaveText(REF.difficulty[7].targetHex);
  await expect(page.getByTestId('pow-probability')).toContainText('1 / 256'); await start(page); await expect(state(page)).toHaveText('FOUND');
  await expect(page.getByTestId('pow-solution-nonce')).toHaveText('376'); await expect(page.getByTestId('pow-attempts')).toHaveText('377');
  await expect(page.getByTestId('pow-solution-hash')).toHaveText(REF.main.solution.hash); await expect.poll(() => live(page)).toBe(0);
  expect(workers).toHaveLength(1); expect(workers[0]).toMatch(/powLab\.worker-.*\.js$/);
  for (const [label, value] of [['Solution nonce', '376'], ['Solution hash', REF.main.solution.hash], ['Target · uint256 hex', REF.difficulty[7].targetHex]]) {
    await action(page, 'Sao chép ' + label).click(); expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(value);
  }
  await action(page, 'Xác minh lại nghiệm gốc').click(); await expect(page.getByTestId('pow-reverified')).toContainText('VALID');
});

test('low difficulty and tampering preserve the distinction between old claim and recomputed PoW', async ({page}) => {
  let created = 0; page.on('worker', () => created++); await page.goto('/lab?tool=pow'); await page.getByLabel('Difficulty bits', {exact: true}).selectOption('1');
  await start(page); await expect(state(page)).toHaveText('FOUND'); await expect(page.getByTestId('pow-solution-nonce')).toHaveText('3');
  await expect(page.getByTestId('pow-attempts')).toHaveText('4'); await expect(page.getByTestId('pow-solution-hash')).toHaveText(REF.easy.solutions[0].hash);
  for (const preset of ['Đổi nonce', 'Đổi previous hash', 'Đổi payload hash', 'Target uint256 tối đa']) {
    await action(page, 'Khôi phục proof gốc').click(); await action(page, preset).click(); await action(page, 'Xác minh dữ liệu đã sửa').click();
    await expect(page.getByTestId('pow-original-match')).toContainText('ORIGINAL PROOF MISMATCH');
  }
  await expect(page.getByTestId('pow-recomputed-valid')).toContainText('RECOMPUTED POW VALID'); expect(created).toBe(1);
  await page.getByLabel('Target thử sửa', {exact: true}).fill('0'); await expect(page.getByTestId('pow-tamper-result')).toHaveCount(0);
  await action(page, 'Xác minh dữ liệu đã sửa').click(); await expect(page.getByTestId('pow-tamper-error')).toContainText('INPUT ERROR');
  await expect(page.getByLabel('Target thử sửa', {exact: true})).toHaveAttribute('aria-invalid', 'true');
  await action(page, 'Khôi phục proof gốc').click(); await page.getByLabel('Nonce thử sửa', {exact: true}).fill('-1');
  await action(page, 'Xác minh dữ liệu đã sửa').click(); await expect(page.getByLabel('Nonce thử sửa', {exact: true})).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByTestId('pow-attempts')).toHaveText('4');
});

test('finite exhaustion and explicit next-nonce search use exact attempt counts', async ({page}) => {
  await page.goto('/lab?tool=pow'); await action(page, 'Mẫu EXHAUSTED').click(); await start(page); await expect(state(page)).toHaveText('EXHAUSTED');
  await expect(page.getByTestId('pow-attempts')).toHaveText('376'); await expect(page.getByTestId('pow-current-nonce')).toHaveText('375');
  await expect(page.getByTestId('pow-next-nonce')).toHaveText('376'); await expect(page.getByTestId('pow-found')).toHaveCount(0);
  await page.getByLabel('Start nonce', {exact: true}).fill('376'); await page.getByLabel('Attempt budget', {exact: true}).fill('1'); await start(page);
  await expect(state(page)).toHaveText('FOUND'); await expect(page.getByTestId('pow-attempts')).toHaveText('1'); await expect(page.getByTestId('pow-solution-nonce')).toHaveText('376');
});

test('Pause/Resume keep one Worker, exact cursor and quiet progress while paused', async ({page}) => {
  let created = 0; page.on('worker', () => created++); await page.goto('/lab?tool=pow'); await controls(page); await action(page, 'Pause').click(); await expect(state(page)).toHaveText('PAUSED');
  const count = Number(await page.getByTestId('pow-attempts').textContent()); await expect(page.getByTestId('pow-next-nonce')).toHaveText(String(count));
  expect(live(page)).toBe(1); await page.waitForTimeout(250); await expect(page.getByTestId('pow-attempts')).toHaveText(String(count));
  await action(page, 'Resume').click(); await expect(state(page)).toHaveText('RUNNING');
  await expect.poll(async () => Number(await page.getByTestId('pow-attempts').textContent())).toBeGreaterThan(count);
  await action(page, 'Pause').click(); await expect(state(page)).toHaveText('PAUSED'); expect(created).toBe(1);
  await action(page, 'Cancel').click(); await expect(state(page)).toHaveText('CANCELLED'); await expect.poll(() => live(page)).toBe(0);
});

test('Cancel, restart and Reset never let an old job overwrite the current job', async ({page}) => {
  await page.goto('/lab?tool=pow'); await controls(page); await action(page, 'Cancel').click(); await expect(state(page)).toHaveText('CANCELLED');
  await expect.poll(() => live(page)).toBe(0); await start(page); await expect(state(page)).toHaveText('RUNNING'); await action(page, 'Reset mẫu').click();
  await expect(state(page)).toHaveText('IDLE'); await expect(page.getByTestId('pow-progress')).toHaveCount(0); await expect.poll(() => live(page)).toBe(0);
  await page.getByLabel('Difficulty bits', {exact: true}).selectOption('1'); await start(page); await expect(state(page)).toHaveText('FOUND');
  await expect(page.getByTestId('pow-solution-nonce')).toHaveText('3'); await expect(page.getByTestId('pow-attempts')).toHaveText('4');
});

test('Hard Cancel terminates the native Worker and labels all counters as last reported without an acknowledgement', async ({context, page}, info) => {
  // Fault injection only in this test context: keep the real Worker/model running,
  // but drop the Cancel command so the UI must use its 500 ms terminate fallback.
  await context.addInitScript(() => {
    const original = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function(this: Worker, message: unknown, ...args: unknown[]) {
      if (message && typeof message === 'object' && 'type' in message && message.type === 'CANCEL') return;
      return Reflect.apply(original, this, [message, ...args]);
    };
  });
  let closed = 0; page.on('worker', worker => worker.on('close', () => closed++));
  await page.goto('/lab?tool=pow'); await controls(page);
  await expect.poll(async () => Number(await page.getByTestId('pow-attempts').textContent())).toBeGreaterThan(0);
  await action(page, 'Cancel').click(); await expect(state(page)).toHaveText('CANCELLED');
  await expect(page.getByTestId('pow-counter-certainty')).toContainText('chưa xác nhận tổng attempts cuối cùng');
  await expect(page.getByText('Attempts báo cáo gần nhất:', {exact: false})).toBeVisible();
  await expect(page.getByText('Budget còn lại theo báo cáo', {exact: true})).toBeVisible();
  await expect(page.getByText('Nonce kế tiếp theo báo cáo', {exact: true})).toBeVisible();
  await expect(page.getByText('Nonce kế tiếp chưa thử', {exact: true})).toHaveCount(0);
  await expect(page.getByRole('progressbar', {name: 'Tiến độ attempts theo báo cáo gần nhất'})).toHaveAttribute('aria-describedby', 'pow-counter-certainty');
  await expect.poll(() => live(page)).toBe(0); await expect.poll(() => closed).toBe(1);
  const reported = await page.getByTestId('pow-attempts').textContent(); await page.waitForTimeout(250);
  await expect(state(page)).toHaveText('CANCELLED'); await expect(page.getByTestId('pow-attempts')).toHaveText(reported!);
  await page.screenshot({path: info.outputPath('hard-cancel.png'), fullPage: true});
});

test('the UI renders/handles keyboard while searching and difficulty changes terminate the old Worker', async ({page}) => {
  await page.goto('/lab?tool=pow'); await controls(page);
  await page.getByText('Serialization · 131 bytes và SHA-256 tại start nonce', {exact: true}).click(); await expect(page.getByTestId('pow-header-bytes')).toBeVisible();
  const frames = await page.evaluate(() => new Promise<number>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(2)))));
  expect(frames).toBe(2); await expect(state(page)).toHaveText('RUNNING'); await action(page, 'Pause').focus(); await page.keyboard.press('Enter'); await expect(state(page)).toHaveText('PAUSED');
  await page.getByLabel('Difficulty bits', {exact: true}).selectOption('1'); await expect(state(page)).toHaveText('IDLE');
  await expect.poll(() => live(page)).toBe(0); await expect(page.getByTestId('pow-current-hash')).toHaveCount(0);
  await start(page); await expect(state(page)).toHaveText('FOUND'); await expect(page.getByTestId('pow-solution-nonce')).toHaveText('3');
});

test('invalid range/budget, exact uint64 boundary and input text remain safe', async ({page}) => {
  await page.goto('/lab?tool=pow'); await page.getByLabel('Attempt budget', {exact: true}).fill('100001'); await expect(state(page)).toHaveText('INPUT ERROR');
  await expect(action(page, 'Start tìm nonce')).toBeDisabled(); expect(live(page)).toBe(0);
  await action(page, 'Reset mẫu').click(); await page.getByLabel('Start nonce', {exact: true}).fill('18446744073709551615'); await expect(state(page)).toHaveText('INPUT ERROR');
  await page.getByLabel('Attempt budget', {exact: true}).fill('1'); await start(page); await expect(state(page)).toHaveText('EXHAUSTED');
  await expect(page.getByTestId('pow-current-nonce')).toHaveText('18446744073709551615'); await expect(page.getByTestId('pow-next-nonce')).toHaveText('Hết miền uint64');
  await action(page, 'Reset mẫu').click(); await page.getByLabel('Payload UTF-8', {exact: true}).fill('<img src=x onerror=alert(1)> PRIVATE-POW-INPUT');
  await expect(page.locator('.pow-lab img')).toHaveCount(0); await page.reload(); await expect(state(page)).toHaveText('IDLE');
});

test('five labs, their real interactions, Worker cleanup, back/forward and refresh', async ({page}) => {
  await page.goto('/lab?tool=pow'); await controls(page); const nav = page.getByRole('navigation', {name: 'Chọn phòng thí nghiệm'});
  await nav.getByRole('link', {name: 'Hash Commitment', exact: true}).click(); await expect.poll(() => live(page)).toBe(0);
  await page.getByLabel('Văn bản', {exact: true}).fill('abc'); await expect(page.getByRole('region', {name: 'Tính hash', exact: true})).toContainText('0x4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45');
  await nav.getByRole('link', {name: 'Merkle Tree', exact: true}).click(); await action(page, 'Tạo cây và proof').click(); await action(page, 'Xác minh proof').click();
  await expect(page.getByTestId('merkle-result').locator('strong')).toHaveText('VALID');
  await nav.getByRole('link', {name: 'Signature / EIP-712', exact: true}).click(); await action(page, 'Phân tích và xác minh').click();
  await expect(page.getByTestId('sig-crypto-result').locator(':scope > strong')).toHaveText('VALID');
  await nav.getByRole('link', {name: 'EVM Transaction', exact: true}).click(); await action(page, 'Phân tích transaction').click(); await expect(page.getByTestId('evm-current-hash')).toBeVisible();
  await nav.getByRole('link', {name: 'PoW Simulation', exact: true}).click(); await expect(state(page)).toHaveText('IDLE');
  await page.goBack(); await expect(page.getByRole('heading', {level: 1})).toHaveText('EVM Transaction Lab'); await page.goForward(); await page.reload();
  await expect(page).toHaveURL(/tool=pow/); await expect(state(page)).toHaveText('IDLE'); await start(page); await expect(state(page)).toHaveText('FOUND');
});

for (const [width, theme] of [[360, 'light'], [390, 'dark'], [768, 'light'], [1440, 'light']] as const) {
  test(`responsive keyboard/accessibility ${width}px ${theme}`, async ({context, page}, info) => {
    await context.addInitScript(theme => localStorage.setItem('trustlaunch-theme', theme), theme); await page.setViewportSize({width, height: 900}); await page.goto('/lab?tool=pow');
    await page.getByLabel('Difficulty bits', {exact: true}).focus(); await page.keyboard.press('Home'); await page.keyboard.press('Enter');
    await expect(page.getByLabel('Difficulty bits', {exact: true})).toHaveValue('1'); await action(page, 'Start tìm nonce').focus(); await page.keyboard.press('Enter');
    await expect(state(page)).toHaveText('FOUND'); await expect(page.getByTestId('pow-solution-nonce')).toHaveText('3');
    await action(page, 'Xác minh lại nghiệm gốc').focus(); await page.keyboard.press('Enter'); await expect(page.getByTestId('pow-reverified')).toContainText('VALID');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    expect(await page.locator('.pow-lab input, .pow-lab textarea, .pow-lab pre, .pow-lab code').evaluateAll(elements => elements.filter(el => {
      const r = el.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1);
    }).map(el => el.tagName))).toEqual([]);
    if (width === 390 || width === 1440) {
      await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'})); await page.screenshot({path: info.outputPath(`pow-${width}.png`), fullPage: true});
      await page.evaluate(readFileSync(resolve('node_modules/axe-core/axe.min.js'), 'utf8')); // not a script tag: the site's CSP refuses inline script
      const violations = await page.evaluate(async () => (await (window as unknown as {axe: {run: (selector: string) => Promise<{violations: {id: string; nodes: {target: string[]}[]}[]}>}}).axe.run('.pow-lab'))
        .violations.map(v => ({id: v.id, targets: v.nodes.map(n => n.target)})));
      expect(violations).toEqual([]);
    }
  });
}
