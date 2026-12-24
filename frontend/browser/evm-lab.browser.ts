import {test as base, expect, type Page} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const HASH = '0x01b0e3fe2e1749cc2db8e6cfe285d994dbda085eb8101c643a31017ae9045c43';
const MAX = '115792089237316195423570985008687907853269984665640564039457584007913129639935';
const action = (page: Page, name: string) => page.getByRole('button', {name, exact: true});
const run = async (page: Page, name: string, result: string) => {await action(page, name).click(); await expect(page.getByTestId(result)).toBeVisible();};
const test = base.extend<{localOnly: void}>({localOnly: [async ({context, page}, use) => {
  const requests: string[] = [], wallets: string[] = [], errors: string[] = [], logs: string[] = [];
  await context.exposeBinding('__recordEvmWallet', (_, method: string) => wallets.push(method));
  await context.addInitScript(() => {
    localStorage.setItem('trustlaunch.onboarding', 'seen');
    Object.defineProperty(window, 'ethereum', {configurable: true, value: {isMetaMask: true, on() {}, removeListener() {}, request: async ({method}: {method: string}) => {
      await (window as unknown as {__recordEvmWallet: (method: string) => Promise<void>}).__recordEvmWallet(method); throw Error('No wallet in this offline lab');
    }}});
  });
  await context.route('**/*', route => {
    const r = route.request(), u = new URL(r.url());
    if (u.origin === 'http://127.0.0.1:4322' && ['GET', 'HEAD'].includes(r.method()) && !['fetch', 'xhr'].includes(r.resourceType()) && !u.pathname.startsWith('/api/')) return route.continue();
    requests.push(r.method() + ' ' + r.url()); return route.abort('blockedbyclient');
  });
  page.on('pageerror', error => errors.push(error.message)); page.on('console', message => logs.push(message.text()));
  await use();
  expect(wallets, 'No provider calls, even with an authorized-looking wallet').toEqual([]);
  expect(requests, 'No RPC/fetch/XHR/analytics/external requests').toEqual([]); expect(errors).toEqual([]);
  expect(logs.join('\n')).not.toContain('PRIVATE-EVM-INPUT');
  await expect(page.getByRole('button', {name: /kết nối ví|connect wallet/i})).toHaveCount(0);
}, {auto: true}]});

test('transaction fixture, verified hash/copy, tampering, unsigned data and invalid fields', async ({context, page}) => {
  const workers: string[] = []; page.on('worker', worker => workers.push(worker.url()));
  await context.grantPermissions(['clipboard-read', 'clipboard-write']); await page.goto('/lab?tool=evm');
  await expect(page.getByRole('heading', {level: 1})).toHaveText('EVM Transaction Lab'); await expect(page.getByTestId('evm-current-hash')).toHaveCount(0);
  await run(page, 'Phân tích transaction', 'evm-current-hash'); await expect(page.getByTestId('evm-current-hash')).toHaveText(HASH);
  await expect(page.getByTestId('evm-transaction-result')).toContainText('11155111'); await expect(page.getByTestId('evm-transaction-result')).toContainText('69808');
  await action(page, 'Sao chép Transaction hash đã đối chiếu').click(); expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(HASH);
  const original = await page.getByLabel('Transaction JSON', {exact: true}).inputValue(), changed = {...JSON.parse(original), nonce: '9'};
  await page.getByLabel('Transaction JSON', {exact: true}).fill(JSON.stringify(changed)); await expect(page.getByTestId('evm-current-hash')).toHaveCount(0);
  await run(page, 'Phân tích transaction', 'evm-no-current-hash'); await expect(page.getByTestId('evm-current-hash')).toHaveCount(0);
  await page.getByLabel('Mẫu transaction', {exact: true}).selectOption('unsigned'); await run(page, 'Phân tích transaction', 'evm-no-current-hash');
  await expect(page.getByTestId('evm-transaction-result')).toContainText('không tự tạo sender');
  for (const preset of ['Thử Chain ID = 0', 'Thử nonce âm', 'Thử address sai']) {
    await action(page, preset).click(); await run(page, 'Phân tích transaction', 'evm-error-transaction');
    await expect(page.getByTestId('evm-error-transaction')).toContainText('INVALID TRANSACTION DATA'); await expect(page.getByTestId('evm-transaction-result')).toHaveCount(0);
  }
  await action(page, 'Khôi phục transaction').click(); await run(page, 'Phân tích transaction', 'evm-current-hash');
  expect(workers.length).toBeGreaterThan(5); expect(workers.every(url => /evmTransactionLab\.worker-.*\.js$/.test(url))).toBe(true);
});

test('ABI encode/decode, selector, exact uint256, malformed calldata and reset', async ({context, page}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']); await page.goto('/lab?tool=evm');
  await run(page, 'Encode calldata', 'evm-selector'); await expect(page.getByTestId('evm-selector')).toHaveText('0xa9059cbb');
  await expect(page.getByTestId('evm-decoded-args')).toContainText('1000000000000000000');
  await page.getByLabel('Số token · uint256 base units', {exact: true}).fill(MAX); await run(page, 'Encode calldata', 'evm-selector');
  await expect(page.getByTestId('evm-decoded-args')).toContainText(MAX); await run(page, 'Decode calldata', 'evm-selector');
  await expect(page.getByTestId('evm-decoded-args')).toContainText(MAX);
  await action(page, 'Sao chép Calldata đã phân tích').click(); expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await page.getByLabel('Calldata', {exact: true}).inputValue());
  await page.getByLabel('Số token · uint256 base units', {exact: true}).fill((BigInt(MAX) + 1n).toString()); await run(page, 'Encode calldata', 'evm-error-abi');
  await expect(page.getByTestId('evm-error-abi')).toContainText('INPUT ERROR'); await expect(page.getByTestId('evm-abi-result')).toHaveCount(0);
  for (const preset of ['Calldata malformed', 'Selector không khớp']) {
    await action(page, 'Khôi phục ABI').click(); await action(page, preset).click(); await run(page, 'Decode calldata', 'evm-error-abi');
    await expect(page.getByTestId('evm-error-abi')).toContainText('ABI DECODE ERROR');
  }
  await page.getByLabel('Ví dụ ABI', {exact: true}).selectOption('approval'); await run(page, 'Decode calldata', 'evm-selector');
  await expect(page.getByTestId('evm-selector')).toHaveText('0x095ea7b3'); await expect(page.locator('.evm-lab')).toContainText('không giả định token có 18 decimals');
});

test('fee budget versus actual usage, units, zero tip and ineligible/invalid inputs', async ({page}) => {
  await page.goto('/lab?tool=evm'); await run(page, 'Tính phí mô phỏng', 'evm-fees-result');
  for (const [id, value] of [['evm-max-budget', '5000000000000000'], ['evm-actual-fee', '1344000000000000'], ['evm-base-burn', '1260000000000000'],
    ['evm-priority-paid', '84000000000000'], ['evm-unused-gas', '58000 units'], ['evm-budget-difference', '3656000000000000']]) await expect(page.getByTestId(id)).toHaveText(value);
  await expect(page.getByTestId('evm-fees-result')).toContainText('0.001344 ETH');
  await action(page, 'Priority = 0').click(); await run(page, 'Tính phí mô phỏng', 'evm-effective-tip'); await expect(page.getByTestId('evm-effective-tip')).toHaveText('0');
  await page.getByLabel('Gas used · units', {exact: true}).fill(''); await run(page, 'Tính phí mô phỏng', 'evm-unknown-fee'); await expect(page.getByTestId('evm-actual-fee')).toHaveCount(0);
  await action(page, 'Mẫu max fee thấp hơn base').click(); await run(page, 'Tính phí mô phỏng', 'evm-fees-state');
  await expect(page.getByTestId('evm-fees-state')).toContainText('FEE CONFIGURATION INVALID'); await expect(page.getByTestId('evm-actual-fee')).toHaveCount(0);
  await action(page, 'Khôi phục phí').click(); await page.getByLabel('Gas used · units', {exact: true}).fill('100001'); await run(page, 'Tính phí mô phỏng', 'evm-error-fees');
  await expect(page.getByTestId('evm-error-fees')).toContainText('FEE CONFIGURATION INVALID'); await expect(page.getByTestId('evm-fees-result')).toHaveCount(0);
});

test('historical SUCCESS, hypothetical REVERTED, gas cost and receipt mismatch stay separate from fees', async ({page}) => {
  await page.goto('/lab?tool=evm'); await run(page, 'Đối chiếu receipt', 'evm-receipt-result');
  await expect(page.getByTestId('evm-receipt-status')).toHaveText('SUCCESS'); await expect(page.getByTestId('evm-receipt-fee')).toHaveText('113008369603247');
  await expect(page.getByTestId('evm-receipt-origin')).toContainText('lịch sử');
  await page.getByLabel('Base fee · Wei/gas', {exact: true}).fill('-1'); await run(page, 'Tính phí mô phỏng', 'evm-error-fees');
  await expect(page.getByTestId('evm-receipt-fee')).toHaveText('113008369603247');
  await action(page, 'REVERTED minh họa').click(); await run(page, 'Đối chiếu receipt', 'evm-receipt-result');
  await expect(page.getByTestId('evm-receipt-status')).toHaveText('REVERTED'); await expect(page.getByTestId('evm-receipt-fee')).toHaveText('113008369603247');
  await expect(page.getByTestId('evm-receipt-origin')).toContainText('minh họa');
  await action(page, 'Receipt mismatch').click(); await run(page, 'Đối chiếu receipt', 'evm-error-receipt');
  await expect(page.getByTestId('evm-error-receipt')).toContainText('RECEIPT MISMATCH'); await expect(page.getByTestId('evm-receipt-result')).toHaveCount(0);
  await action(page, 'Khôi phục receipt').click(); await page.getByLabel('Receipt JSON', {exact: true}).fill('{'); await run(page, 'Đối chiếu receipt', 'evm-error-receipt');
  await expect(page.getByTestId('evm-error-receipt')).toContainText('INPUT ERROR');
});

test('rapid edits, reset, JSON/XSS errors and reload never restore obsolete results', async ({page}) => {
  await page.goto('/lab?tool=evm'); await action(page, 'Encode calldata').click(); await page.getByLabel('Số token · uint256 base units', {exact: true}).fill('9007199254740993');
  await run(page, 'Encode calldata', 'evm-decoded-args'); await expect(page.getByTestId('evm-decoded-args')).toContainText('9007199254740993');
  await action(page, 'Phân tích transaction').click(); await action(page, 'Khôi phục toàn bộ').click(); await expect(page.getByTestId('evm-current-hash')).toHaveCount(0);
  await page.getByLabel('Transaction JSON', {exact: true}).fill('<img src=x onerror=alert(1)> PRIVATE-EVM-INPUT'); await run(page, 'Phân tích transaction', 'evm-error-transaction');
  await expect(page.getByTestId('evm-error-transaction')).toContainText('INPUT ERROR'); await expect(page.locator('.evm-lab img')).toHaveCount(0);
  await page.reload(); await expect(page.getByTestId('evm-error-transaction')).toHaveCount(0); await expect(page.getByTestId('evm-current-hash')).toHaveCount(0);
});

test('four labs, Hash/Merkle/Signature regressions, back/forward and deep-link refresh', async ({page}) => {
  await page.goto('/lab'); const nav = page.getByRole('navigation', {name: 'Chọn phòng thí nghiệm'});
  await expect(page.getByRole('heading', {level: 1})).toContainText('Hash Lab'); await page.getByLabel('Văn bản', {exact: true}).fill('abc');
  await expect(page.getByRole('region', {name: 'Tính hash', exact: true})).toContainText('0x4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45');
  await nav.getByRole('link', {name: 'Merkle Tree', exact: true}).click(); await action(page, 'Tạo cây và proof').click(); await expect(page.getByTestId('merkle-committed-root')).toBeVisible();
  await action(page, 'Xác minh proof').click(); await expect(page.getByTestId('merkle-result').locator('strong')).toHaveText('VALID');
  await nav.getByRole('link', {name: 'Signature / EIP-712', exact: true}).click(); await action(page, 'Phân tích và xác minh').click();
  await expect(page.getByTestId('sig-crypto-result').locator(':scope > strong')).toHaveText('VALID');
  await nav.getByRole('link', {name: 'EVM Transaction', exact: true}).click(); await run(page, 'Phân tích transaction', 'evm-current-hash');
  await page.goBack(); await expect(page.getByRole('heading', {level: 1})).toContainText('Signature / EIP-712');
  await page.goForward(); await page.reload(); await expect(page).toHaveURL(/tool=evm/); await run(page, 'Phân tích transaction', 'evm-current-hash');
  await nav.getByRole('link', {name: 'Hash Commitment', exact: true}).click(); await expect(page.getByRole('heading', {level: 1})).toContainText('Hash Lab');
});

for (const [width, theme] of [[360, 'light'], [390, 'dark'], [768, 'light'], [1440, 'light']] as const) {
  test(`responsive keyboard/accessibility ${width}px ${theme}`, async ({context, page}, info) => {
    await context.addInitScript(theme => localStorage.setItem('trustlaunch-theme', theme), theme); await page.setViewportSize({width, height: 900}); await page.goto('/lab?tool=evm');
    await page.getByLabel('Mẫu transaction', {exact: true}).focus(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
    await expect(page.getByLabel('Mẫu transaction', {exact: true})).toHaveValue('unsigned');
    await action(page, 'Phân tích transaction').focus(); await page.keyboard.press('Enter'); await expect(page.getByTestId('evm-no-current-hash')).toBeVisible();
    await action(page, 'Khôi phục transaction').focus(); await page.keyboard.press('Enter'); await run(page, 'Phân tích transaction', 'evm-current-hash');
    await action(page, 'Encode calldata').focus(); await page.keyboard.press('Enter'); await expect(page.getByTestId('evm-selector')).toHaveText('0xa9059cbb');
    await action(page, 'Tính phí mô phỏng').focus(); await page.keyboard.press('Enter'); await expect(page.getByTestId('evm-actual-fee')).toHaveText('1344000000000000');
    await run(page, 'Đối chiếu receipt', 'evm-receipt-fee');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    expect(await page.locator('.evm-lab input, .evm-lab textarea, .evm-lab pre, .evm-lab code').evaluateAll(elements => elements.filter(el => {
      const r = el.getBoundingClientRect(); return r.width > 0 && (r.left < -1 || r.right > innerWidth + 1);
    }).map(el => el.tagName))).toEqual([]);
    if (width === 390 || width === 1440) {
      await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'})); await page.screenshot({path: info.outputPath(`evm-${width}.png`), fullPage: true});
      await page.evaluate(readFileSync(resolve('node_modules/axe-core/axe.min.js'), 'utf8')); // not a script tag: the site's CSP refuses inline script
      const violations = await page.evaluate(async () => (await (window as unknown as {axe: {run: (selector: string) => Promise<{violations: {id: string; nodes: {target: string[]}[]}[]}>}}).axe.run('.evm-lab'))
        .violations.map(v => ({id: v.id, targets: v.nodes.map(n => n.target)})));
      expect(violations).toEqual([]);
    }
  });
}
