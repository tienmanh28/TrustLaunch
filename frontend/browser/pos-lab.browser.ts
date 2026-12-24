import {test as base, expect, type Page} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {POS_VECTORS as REF} from '../src/features/lab/posModel.fixtures';
const action = (page: Page, name: string) => page.getByRole('button', {name, exact: true});
const state = (page: Page) => page.getByTestId('pos-state');
const live = (page: Page) => page.workers().filter(w => /posLab\.worker-.*\.js$/.test(w.url())).length;
const single = async (page: Page) => {await action(page, 'Chọn proposer · 1 round').click(); await expect(state(page)).toHaveText('COMPLETED');};
const startControls = async (page: Page) => {await action(page, 'Mẫu 1.024 rounds').click(); await action(page, 'Start mô phỏng').click();};
const test = base.extend<{localOnly: void}>({localOnly: [async ({context, page}, use) => {
  const requests: string[] = [], wallets: string[] = [], errors: string[] = [], logs: string[] = [];
  await context.exposeBinding('__recordPosWallet', (_, method: string) => wallets.push(method));
  await context.addInitScript(() => {
    localStorage.setItem('trustlaunch.onboarding', 'seen');
    Object.defineProperty(window, 'ethereum', {configurable: true, value: {isMetaMask: true, on() {}, removeListener() {}, request: async ({method}: {method: string}) => {
      await (window as unknown as {__recordPosWallet: (method: string) => Promise<void>}).__recordPosWallet(method); throw Error('No wallet in the offline PoS lab');
    }}});
  });
  await context.route('**/*', route => {
    const r = route.request(), url = new URL(r.url());
    if (url.origin === 'http://127.0.0.1:4322' && ['GET', 'HEAD'].includes(r.method()) && !['fetch', 'xhr'].includes(r.resourceType()) && !url.pathname.startsWith('/api/')) return route.continue();
    requests.push(r.method() + ' ' + r.url()); return route.abort('blockedbyclient');
  });
  page.on('pageerror', e => errors.push(e.message)); page.on('console', m => logs.push(m.text()));
  await use();
  expect(wallets, 'No provider calls').toEqual([]); expect(requests, 'No RPC/fetch/API/analytics/external requests').toEqual([]); expect(errors).toEqual([]);
  expect(logs.join('\n')).not.toContain('PRIVATE-POS-INPUT'); await expect(page.getByRole('button', {name: /kết nối ví|connect wallet/i})).toHaveCount(0);
}, {auto: true}]});

test('exact snapshot, actual module Worker, lossless bigint and deterministic single proposer', async ({context, page}) => {
  // Observe native messages only; retain the real Worker/model, no fake results.
  await context.addInitScript(() => {
    const NativeWorker = Worker;
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options); this.addEventListener('message', ({data}) => {
          const p = data?.progress, r = p?.results?.[0]; if (r?.proposer) (window as unknown as {__posTypes: string[]}).__posTypes = [typeof p.startRound, typeof r.proposer.stake, typeof r.proposer.theoreticalShare.numerator];
        });
      }
    };
  });
  const workers: string[] = []; page.on('worker', w => workers.push(w.url())); await page.goto('/lab?tool=pos');
  await expect(page.getByRole('heading', {level: 1})).toHaveText('Proof of Stake Lab'); await expect(state(page)).toHaveText('IDLE'); expect(live(page)).toBe(0);
  await expect(page.getByTestId('pos-total-stake')).toHaveText('100'); await expect(page.getByTestId('pos-snapshot-hash')).toHaveText(REF.main.snapshot.hash);
  await expect(page.getByTestId('pos-interval-0')).toHaveText('[0, 10)'); await expect(page.getByTestId('pos-interval-1')).toHaveText('[10, 40)'); await expect(page.getByTestId('pos-interval-2')).toHaveText('[40, 100)');
  await single(page); const r = REF.main.rounds[0]; await expect(page.getByTestId('pos-proposer')).toHaveText(r.proposerId);
  await expect(page.getByTestId('pos-ticket')).toHaveText(r.ticket); await expect(page.getByTestId('pos-current-hash')).toHaveText(r.hash);
  await expect(page.getByTestId('pos-verification')).toContainText('VALID'); await expect.poll(() => live(page)).toBe(0);
  expect(workers).toHaveLength(1); expect(workers[0]).toMatch(/posLab\.worker-.*\.js$/);
  expect(await page.evaluate(() => (window as unknown as {__posTypes: string[]}).__posTypes)).toEqual(['bigint', 'bigint', 'bigint']);
});

test('validator CRUD, exact large stake, eligibility, duplicate IDs and negative input errors', async ({page}) => {
  await page.goto('/lab?tool=pos'); await action(page, 'Thêm validator').click(); await page.getByLabel('Validator 6 · ID', {exact: true}).fill('Alice');
  await page.getByLabel('Validator 6 · Stake', {exact: true}).fill('9007199254740993'); await expect(page.getByTestId('pos-total-stake')).toHaveText('9007199254741093');
  await page.getByLabel('Validator 6 · Eligible', {exact: true}).uncheck(); await expect(page.getByTestId('pos-total-stake')).toHaveText('100');
  await expect(page.getByTestId('pos-weight-5')).toContainText('0 / 100'); await action(page, 'Xóa validator 6').click(); await expect(page.getByTestId('pos-validator-count')).toHaveText('5 / 128 validators');
  await page.getByLabel('Validator 2 · ID', {exact: true}).fill('A'); await expect(page.getByTestId('pos-input-error')).toContainText('bị trùng'); await expect(action(page, 'Start mô phỏng')).toBeDisabled();
  await page.getByLabel('Validator 2 · ID', {exact: true}).fill('B'); await page.getByLabel('Validator 1 · Stake', {exact: true}).fill('-1');
  await expect(state(page)).toHaveText('INPUT ERROR'); await expect(page.getByLabel('Validator 1 · Stake', {exact: true})).toHaveAttribute('aria-invalid', 'true'); expect(live(page)).toBe(0);
  await action(page, 'Khôi phục validators').click(); await expect(page.getByTestId('pos-snapshot-hash')).toHaveText(REF.main.snapshot.hash);
});

test('zero eligible total blocks selection; a zero/ineligible validator is never selected', async ({page}) => {
  await page.goto('/lab?tool=pos'); for (const i of [1, 2, 3]) await page.getByLabel(`Validator ${i} · Eligible`, {exact: true}).uncheck();
  await expect(page.getByTestId('pos-input-error')).toContainText('lớn hơn 0'); await expect(action(page, 'Chọn proposer · 1 round')).toBeDisabled();
  await page.getByLabel('Validator 5 · Eligible', {exact: true}).check(); await single(page); await expect(page.getByTestId('pos-proposer')).toHaveText('Excluded');
  await expect(page.getByTestId('pos-chosen-probability')).toContainText('1000 / 1000'); for (const i of [0, 1, 2, 3]) await expect(page.getByTestId('pos-frequency-count-' + i)).toHaveText('0');
});

test('the real Add control cannot exceed 128 validators even with batched rapid clicks', async ({page}) => {
  await page.goto('/lab?tool=pos'); await action(page, 'Thêm validator').evaluate(button => {for (let i = 0; i < 130; i++) (button as HTMLButtonElement).click();});
  await expect(page.getByTestId('pos-validator-count')).toHaveText('128 / 128 validators'); await expect(action(page, 'Thêm validator')).toBeDisabled();
  await expect(page.getByTestId('pos-total-stake')).toHaveText('1330'); await action(page, 'Xóa validator 128').click(); await expect(action(page, 'Thêm validator')).toBeEnabled();
  await action(page, 'Thêm validator').click(); await expect(page.getByTestId('pos-validator-count')).toHaveText('128 / 128 validators'); expect(live(page)).toBe(0);
});

test('large bigint and natural rejection sampling match independent Python golden vectors', async ({page}) => {
  await page.goto('/lab?tool=pos'); await action(page, 'Mẫu bigint').click(); await expect(page.getByTestId('pos-total-stake')).toHaveText(REF.large.snapshot.total);
  await single(page); await expect(page.getByTestId('pos-proposer')).toHaveText(REF.large.rounds[0].proposerId);
  await expect(page.getByTestId('pos-proposer-stake')).toHaveText(REF.large.validators[REF.large.rounds[0].proposerIndex].stake);
  await action(page, 'Mẫu rejection sampling').click(); await single(page); await expect(page.getByTestId('pos-current-draws')).toHaveText('5');
  await expect(page.getByTestId('pos-current-hash')).toHaveText(REF.rejection.traceResult.hash); await expect(page.getByTestId('pos-ticket')).toHaveText(REF.rejection.traceResult.ticket);
  await expect(page.getByTestId('pos-verification')).toContainText('VALID'); await expect.poll(() => live(page)).toBe(0);
});

test('1024-round frequencies, exact observed shares, bounded history and replay use real model output', async ({page}) => {
  await page.goto('/lab?tool=pos'); await startControls(page); await expect(state(page)).toHaveText('COMPLETED');
  await expect(page.getByTestId('pos-processed')).toHaveText('1024'); await expect(page.getByTestId('pos-selected')).toHaveText('1024'); await expect(page.getByTestId('pos-exhausted')).toHaveText('0');
  for (const [i, id] of ['A', 'B', 'C', 'Zero', 'Excluded'].entries()) await expect(page.getByTestId('pos-frequency-count-' + i)).toHaveText(String(REF.main.simulation1024.tallies[id as keyof typeof REF.main.simulation1024.tallies]));
  await expect(page.getByTestId('pos-observed-0')).toHaveText('107 / 1024'); await expect(page.getByTestId('pos-history-row')).toHaveCount(10);
  await action(page, 'Trang cuối').click(); await expect(page.getByTestId('pos-history-row')).toHaveCount(4); await expect(page.getByTestId('pos-history-row').last().locator('td').first()).toHaveText('1023');
  await action(page, 'Trang đầu').click(); await expect(page.getByTestId('pos-history-row').first().locator('td').first()).toHaveText('0');
  const hash = await page.getByTestId('pos-current-hash').textContent(); await action(page, 'Replay cùng seed').click(); await expect(state(page)).toHaveText('COMPLETED');
  await expect(page.getByTestId('pos-current-hash')).toHaveText(hash!); await expect(page.getByTestId('pos-frequency-count-0')).toHaveText('107'); await expect.poll(() => live(page)).toBe(0);
});

test('Pause/Resume keep one quiet native Worker and exact round cursor; keyboard remains responsive', async ({page}) => {
  let created = 0; page.on('worker', () => created++); await page.goto('/lab?tool=pos'); await startControls(page);
  // The product enables Pause only after the Worker acknowledges start (pending cleared). Wait for that condition: keyboard Enter on a disabled button is silently ignored and, on a high-latency origin, the run completes first.
  await expect(action(page, 'Pause')).toBeEnabled(); await action(page, 'Pause').focus(); await page.keyboard.press('Enter'); await expect(state(page)).toHaveText('PAUSED');
  const count = await page.getByTestId('pos-processed').textContent(); await expect(page.getByTestId('pos-next-round')).toHaveText(count!); expect(live(page)).toBe(1);
  await page.waitForTimeout(250); await expect(page.getByTestId('pos-processed')).toHaveText(count!);
  await action(page, 'Resume').click(); await expect(state(page)).toHaveText('RUNNING');
  const frames = await page.evaluate(() => new Promise<number>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(2))))); expect(frames).toBe(2);
  await expect.poll(async () => Number(await page.getByTestId('pos-processed').textContent())).toBeGreaterThan(Number(count));
  await action(page, 'Pause').click(); await expect(state(page)).toHaveText('PAUSED'); expect(created).toBe(1);
  await action(page, 'Cancel').click(); await expect(state(page)).toHaveText('CANCELLED'); await expect(page.getByTestId('pos-counter-certainty')).toContainText('được xác nhận'); await expect.poll(() => live(page)).toBe(0);
});

test('Cancel/restart/Reset release the Worker and clear the old statistics', async ({page}) => {
  await page.goto('/lab?tool=pos'); await startControls(page); await expect.poll(async () => Number(await page.getByTestId('pos-processed').textContent())).toBeGreaterThan(0);
  await action(page, 'Cancel').click(); await expect(state(page)).toHaveText('CANCELLED'); await expect.poll(() => live(page)).toBe(0);
  await action(page, 'Start mô phỏng').click(); await expect(state(page)).toHaveText('RUNNING'); await action(page, 'Reset').click(); await expect(state(page)).toHaveText('IDLE');
  await expect(page.getByTestId('pos-progress')).toHaveCount(0); await expect(page.getByTestId('pos-snapshot-hash')).toHaveText(REF.main.snapshot.hash); await expect.poll(() => live(page)).toBe(0);
  await single(page); await expect(page.getByTestId('pos-proposer')).toHaveText(REF.main.rounds[0].proposerId);
});

test('Hard Cancel closes a native Worker without ACK and clearly marks counters/charts as last reported', async ({context, page}, info) => {
  // This context alone drops CANCEL commands; the native Worker/model remains real.
  await context.addInitScript(() => {
    const original = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function(this: Worker, message: unknown, ...args: unknown[]) {
      if (message && typeof message === 'object' && 'type' in message && message.type === 'CANCEL') return;
      return Reflect.apply(original, this, [message, ...args]);
    };
  });
  let closed = 0; page.on('worker', w => w.on('close', () => closed++)); await page.goto('/lab?tool=pos'); await startControls(page);
  await expect.poll(async () => Number(await page.getByTestId('pos-processed').textContent())).toBeGreaterThan(0); await action(page, 'Cancel').click();
  await expect(state(page)).toHaveText('CANCELLED'); await expect(page.getByTestId('pos-counter-certainty')).toContainText('chưa xác nhận số rounds cuối cùng');
  for (const name of ['Rounds đã xử lý', 'Rounds có proposer', 'Budget còn lại', 'Observed so với theoretical', 'Lịch sử rounds']) await expect(page.getByText(name + ' · báo cáo gần nhất', {exact: false}).first()).toBeVisible();
  await expect(page.getByRole('progressbar', {name: 'Tiến độ rounds · báo cáo gần nhất'})).toHaveAttribute('aria-describedby', 'pos-counter-certainty');
  await expect.poll(() => live(page)).toBe(0); await expect.poll(() => closed).toBe(1);
  const count = await page.getByTestId('pos-processed').textContent(); await page.waitForTimeout(250); await expect(page.getByTestId('pos-processed')).toHaveText(count!); await expect(state(page)).toHaveText('CANCELLED');
  await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'})); await page.screenshot({path: info.outputPath('pos-hard-cancel.png'), fullPage: true});
});

test('rapid seed/stake/ID edits invalidate the old job and never mix snapshot statistics', async ({page}) => {
  await page.goto('/lab?tool=pos'); await startControls(page); await page.getByLabel('Validator 1 · ID', {exact: true}).fill('Alice');
  await page.getByLabel('Validator 2 · Stake', {exact: true}).fill('60'); await page.getByLabel('Validator 3 · Stake', {exact: true}).fill('30'); await page.getByLabel('Validator 1 · ID', {exact: true}).fill('A');
  await action(page, 'Seed mẫu khác').click(); await action(page, 'Reset seed').click(); await expect(state(page)).toHaveText('IDLE');
  await expect(page.getByTestId('pos-progress')).toHaveCount(0); await expect(page.getByTestId('pos-snapshot-hash')).toHaveText(REF.changedStake.snapshot.hash); await expect.poll(() => live(page)).toBe(0);
  await single(page); await expect(page.getByTestId('pos-current-hash')).toHaveText(REF.changedStake.rounds[0].hash); await expect(page.getByTestId('pos-proposer')).toHaveText(REF.changedStake.rounds[0].proposerId);
  await action(page, 'Seed mẫu khác').click(); await single(page); await expect(page.getByTestId('pos-current-hash')).not.toHaveText(REF.changedStake.rounds[0].hash);
});

test('invalid seed/budget, uint64 boundary and text inputs stay safe and recoverable', async ({page}) => {
  await page.goto('/lab?tool=pos'); await page.getByLabel('Số rounds', {exact: true}).fill('1025'); await expect(state(page)).toHaveText('INPUT ERROR'); await expect(action(page, 'Start mô phỏng')).toBeDisabled();
  await action(page, 'Reset').click(); await page.getByLabel('Seed bytes32', {exact: true}).fill('bad'); await expect(page.getByLabel('Seed bytes32', {exact: true})).toHaveAttribute('aria-invalid', 'true');
  await action(page, 'Reset seed').click(); await page.getByLabel('Số rounds', {exact: true}).fill('1'); await page.getByLabel('Start round', {exact: true}).fill('18446744073709551615');
  await single(page); await expect(page.getByTestId('pos-current-round')).toHaveText('18446744073709551615'); await expect(page.getByTestId('pos-next-round')).toHaveText('Hết miền uint64');
  await page.getByLabel('Validator 1 · ID', {exact: true}).fill('<img src=x onerror=alert(1)> PRIVATE-POS-INPUT'); await expect(page.locator('.pos-lab img')).toHaveCount(0);
  await page.reload(); await expect(state(page)).toHaveText('IDLE'); await expect(page.getByTestId('pos-progress')).toHaveCount(0);
});

test('six labs retain their real workflows, Worker cleanup, back/forward and refresh', async ({page}) => {
  await page.goto('/lab?tool=pos'); await startControls(page); const nav = page.getByRole('navigation', {name: 'Chọn phòng thí nghiệm'});
  await nav.getByRole('link', {name: 'Hash Commitment', exact: true}).click(); await expect.poll(() => live(page)).toBe(0);
  await page.getByLabel('Văn bản', {exact: true}).fill('abc'); await expect(page.getByRole('region', {name: 'Tính hash', exact: true})).toContainText('0x4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45');
  await nav.getByRole('link', {name: 'Merkle Tree', exact: true}).click(); await action(page, 'Tạo cây và proof').click(); await action(page, 'Xác minh proof').click(); await expect(page.getByTestId('merkle-result').locator('strong')).toHaveText('VALID');
  await nav.getByRole('link', {name: 'Signature / EIP-712', exact: true}).click(); await action(page, 'Phân tích và xác minh').click(); await expect(page.getByTestId('sig-crypto-result').locator(':scope > strong')).toHaveText('VALID');
  await nav.getByRole('link', {name: 'EVM Transaction', exact: true}).click(); await action(page, 'Phân tích transaction').click(); await expect(page.getByTestId('evm-current-hash')).toBeVisible();
  await nav.getByRole('link', {name: 'PoW Simulation', exact: true}).click(); await action(page, 'Start tìm nonce').click(); await expect(page.getByTestId('pow-state')).toHaveText('FOUND'); await expect(page.getByTestId('pow-solution-nonce')).toHaveText('376');
  await nav.getByRole('link', {name: 'PoS Simulation', exact: true}).click(); await expect(state(page)).toHaveText('IDLE'); await page.goBack(); await expect(page.getByRole('heading', {level: 1})).toHaveText('Proof of Work Lab');
  await page.goForward(); await page.reload(); await expect(page).toHaveURL(/tool=pos/); await expect(state(page)).toHaveText('IDLE'); expect(live(page)).toBe(0); await single(page);
});

for (const [width, theme] of [[360, 'light'], [390, 'dark'], [768, 'light'], [1440, 'light']] as const) {
  test(`responsive keyboard/accessibility ${width}px ${theme}`, async ({context, page}, info) => {
    await context.addInitScript(theme => localStorage.setItem('trustlaunch-theme', theme), theme); await page.setViewportSize({width, height: 900}); await page.goto('/lab?tool=pos');
    await page.getByLabel('Validator 1 · Eligible', {exact: true}).focus(); await page.keyboard.press('Space'); await expect(page.getByTestId('pos-total-stake')).toHaveText('90');
    await page.keyboard.press('Space'); await expect(page.getByTestId('pos-total-stake')).toHaveText('100');
    await action(page, 'Chọn proposer · 1 round').focus(); await page.keyboard.press('Enter'); await expect(state(page)).toHaveText('COMPLETED'); await expect(page.getByTestId('pos-verification')).toContainText('VALID');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    expect(await page.locator('.pos-lab input, .pos-lab pre, .pos-lab code').evaluateAll(elements => elements.filter(el => {
      const r = el.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1);
    }).map(el => el.tagName))).toEqual([]);
    if (width === 390 || width === 1440) {
      await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'})); await page.screenshot({path: info.outputPath(`pos-${width}.png`), fullPage: true});
      await page.evaluate(readFileSync(resolve('node_modules/axe-core/axe.min.js'), 'utf8')); // not a script tag: the site's CSP refuses inline script
      const violations = await page.evaluate(async () => (await (window as unknown as {axe: {run: (selector: string) => Promise<{violations: {id: string; nodes: {target: string[]}[]}[]}>}}).axe.run('.pos-lab'))
        .violations.map(v => ({id: v.id, targets: v.nodes.map(n => n.target)})));
      expect(violations).toEqual([]);
    }
  });
}
