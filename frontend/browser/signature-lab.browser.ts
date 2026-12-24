import {test as base, expect, type Page} from '@playwright/test';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const DIGEST = '0xbe609aee343fb3c4b28e1df9e632fca64fcfaede20f02e86244efddf30957bd2';
const SIGNER = '0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826';
const OTHER = '0x1111111111111111111111111111111111111111';
const action = (page: Page, name: string) => page.getByRole('button', {name, exact: true});
const crypto = (page: Page) => page.getByTestId('sig-crypto-result').locator(':scope > strong');
const policy = (page: Page) => page.getByTestId('sig-policy-result');
async function run(page: Page, expected = 'VALID') {
  await action(page, 'Phân tích và xác minh').click(); await expect(crypto(page)).toHaveText(expected);
}
const test = base.extend<{localOnly: void}>({localOnly: [async ({context, page}, use) => {
  const network: string[] = [], wallet: string[] = [], errors: string[] = [], logs: string[] = [];
  await context.exposeBinding('__recordSignatureWallet', (_, method: string) => wallet.push(method));
  await context.addInitScript(() => {
    localStorage.setItem('trustlaunch.onboarding', 'seen');
    Object.defineProperty(window, 'ethereum', {configurable: true, value: {isMetaMask: true, on() {}, removeListener() {},
      request: async ({method}: {method: string}) => {
        await (window as unknown as {__recordSignatureWallet: (method: string) => Promise<void>}).__recordSignatureWallet(method);
        throw Error('No wallet in the learning lab');
      }}});
  });
  await context.route('**/*', route => {
    const r = route.request(), u = new URL(r.url());
    if (u.origin === 'http://127.0.0.1:4322' && ['GET', 'HEAD'].includes(r.method()) && !['fetch', 'xhr'].includes(r.resourceType()) && !u.pathname.startsWith('/api/')) return route.continue();
    network.push(r.method() + ' ' + r.url()); return route.abort('blockedbyclient');
  });
  page.on('pageerror', error => errors.push(error.message)); page.on('console', msg => logs.push(msg.text()));
  await use();
  expect(wallet).toEqual([]); expect(network, 'No RPC, fetch, XHR, analytics or external service').toEqual([]); expect(errors).toEqual([]);
  expect(logs.join('\n')).not.toContain('PRIVATE-SIGNATURE-INPUT');
  await expect(page.getByRole('button', {name: /kết nối ví|connect wallet/i})).toHaveCount(0);
}, {auto: true}]});

test('published fixture hashes/recovery/copy and signature error classifications', async ({context, page}) => {
  const workers: string[] = []; page.on('worker', w => workers.push(w.url()));
  await context.grantPermissions(['clipboard-read', 'clipboard-write']); await page.goto('/lab?tool=signature');
  await expect(page.getByRole('heading', {level: 1})).toHaveText('Signature / EIP-712 Lab'); await expect(crypto(page)).toHaveCount(0);
  await run(page); await expect(page.getByTestId('sig-digest')).toHaveText(DIGEST);
  await expect(page.getByTestId('sig-domain-hash')).toHaveText('0xf2cee375fa42b42143804025fc449deafd50cc031ca257e0b194a650a912090f');
  await expect(page.getByTestId('sig-message-hash')).toHaveText('0xc52c0ee5d84264471806290a3f2c4cecfc5490626bf912d01f240d7a274b371e');
  await expect(page.getByTestId('sig-recovered')).toHaveText(SIGNER);
  await action(page, 'Sao chép Signing digest').click(); expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(DIGEST);
  await page.getByText('Chữ ký fixture gốc được giữ nguyên', {exact: true}).click();
  await action(page, 'Sao chép Signature fixture gốc').click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(await page.getByLabel('Signature · 65 byte', {exact: true}).inputValue());
  await action(page, 'Chữ ký không hợp lệ').click(); await run(page, 'INVALID SIGNATURE');
  await page.getByLabel('Signature · 65 byte', {exact: true}).fill('0x12'); await action(page, 'Phân tích và xác minh').click();
  await expect(page.getByTestId('sig-input-error')).toContainText('INPUT ERROR'); await expect(crypto(page)).toHaveCount(0);
  expect(workers.length).toBeGreaterThan(2); expect(workers.every(w => /signatureLab\.worker-.*\.js$/.test(w))).toBe(true);
});

test('message/domain/chain/contract/signer tampering never creates a matching new signature', async ({page}) => {
  await page.goto('/lab?tool=signature'); const original = await page.getByLabel('Signature · 65 byte', {exact: true}).inputValue();
  for (const [label, value] of [['Domain name', 'Changed application'], ['Domain version', '2'], ['Chain ID', '2'], ['Verifying contract', OTHER], ['Expected signer', OTHER]]) {
    await page.getByLabel(label, {exact: true}).fill(value); await run(page, 'SIGNER MISMATCH');
    await expect(page.getByLabel('Signature · 65 byte', {exact: true})).toHaveValue(original);
    await action(page, 'Khôi phục fixture').click(); await run(page);
  }
  await action(page, 'Đổi message').click(); await run(page, 'SIGNER MISMATCH');
  await expect(page.getByLabel('Signature · 65 byte', {exact: true})).toHaveValue(original);
});

test('signed-message validity and nonce/deadline acceptance remain independent', async ({page}) => {
  await page.goto('/lab?tool=signature'); await page.getByLabel('Fixture', {exact: true}).selectOption('authorization'); await run(page);
  await expect(policy(page).locator(':scope > strong')).toHaveText('ACCEPTED'); const digest = await page.getByTestId('sig-digest').textContent();
  for (const [nonce, state] of [['8', 'NONCE USED'], ['6', 'UNEXPECTED NONCE']]) {
    await page.getByLabel('Expected nonce', {exact: true}).fill(nonce); await run(page);
    await expect(policy(page)).toContainText(state); await expect(policy(page).locator(':scope > strong')).toHaveText('REJECTED');
    await expect(page.getByTestId('sig-application-policy')).toHaveText(state);
    await expect(page.getByTestId('sig-digest')).toHaveText(digest!);
  }
  await page.getByLabel('Expected nonce', {exact: true}).fill('7'); await page.getByLabel('Now · Unix seconds', {exact: true}).fill('2000000001'); await run(page);
  await expect(policy(page)).toContainText('DEADLINE EXPIRED'); await expect(policy(page)).toContainText('Chữ ký vẫn đúng về mật mã');
  await page.getByLabel('Now · Unix seconds', {exact: true}).fill('2000000000'); await run(page); await expect(policy(page).locator(':scope > strong')).toHaveText('ACCEPTED');
  await page.getByLabel('Message deadline · đã ký', {exact: true}).fill('2000000002'); await run(page, 'SIGNER MISMATCH');
  await expect(policy(page).locator(':scope > strong')).toHaveText('REJECTED');
  await expect(page.getByTestId('sig-application-policy')).toHaveText('ACCEPTED');
  await action(page, 'Khôi phục fixture').click(); await page.getByLabel('Now · Unix seconds', {exact: true}).fill('bad'); await run(page);
  await expect(page.getByTestId('sig-input-error')).toContainText('INPUT ERROR'); await expect(policy(page)).toHaveCount(0);
  await action(page, 'Khôi phục fixture').click(); await action(page, 'Chữ ký không hợp lệ').click(); await run(page, 'INVALID SIGNATURE');
  await expect(policy(page).locator(':scope > strong')).toHaveText('REJECTED');
});

test('large uint256, malformed JSON, rapid edits/reset and reload discard obsolete results', async ({page}) => {
  await page.goto('/lab?tool=signature'); await page.getByLabel('Fixture', {exact: true}).selectOption('authorization');
  await page.getByLabel('Message nonce · đã ký', {exact: true}).fill('9007199254740993');
  await expect(page.getByLabel('Message JSON', {exact: true})).toHaveValue(/"9007199254740993"/); await run(page, 'SIGNER MISMATCH');
  await expect(page.getByTestId('sig-digest')).toHaveText('0x0488e4551e653b7331a77ce0408a69277a3ca78999709d5ca9b28831d9685004');
  const maximum = ((1n << 256n) - 1n).toString();
  await page.getByLabel('Message nonce · đã ký', {exact: true}).fill(maximum);
  await page.getByLabel('Expected nonce', {exact: true}).fill(maximum); await run(page, 'SIGNER MISMATCH');
  await expect(page.getByLabel('Message nonce · đã ký', {exact: true})).toHaveValue(maximum);
  await expect(page.getByTestId('sig-application-policy')).toHaveText('ACCEPTED');
  await page.getByLabel('Message JSON', {exact: true}).fill('{"action":"Học chữ ký 🚀","nonce":9007199254740993,"deadline":"2000000000"}');
  await expect(page.getByLabel('Message nonce · đã ký', {exact: true})).toHaveValue('');
  await action(page, 'Phân tích và xác minh').click(); await expect(page.getByTestId('sig-input-error')).toContainText('INPUT ERROR');
  await page.getByLabel('Message JSON', {exact: true}).fill('{'); await action(page, 'Phân tích và xác minh').click();
  await expect(page.getByTestId('sig-input-error')).toContainText('JSON hợp lệ'); await expect(page.getByTestId('sig-digest')).toHaveCount(0);
  await action(page, 'Khôi phục fixture').click(); await page.getByLabel('Domain name', {exact: true}).fill('PRIVATE-SIGNATURE-INPUT');
  await action(page, 'Phân tích và xác minh').click(); await page.getByLabel('Fixture', {exact: true}).selectOption('mail');
  await expect(crypto(page)).toHaveCount(0); await run(page); await expect(page.getByTestId('sig-digest')).toHaveText(DIGEST);
  await page.reload(); await expect(crypto(page)).toHaveCount(0); await expect(page.getByLabel('Fixture', {exact: true})).toHaveValue('mail');
});

test('Hash/Merkle/Signature navigation, back and deep-link refresh remain functional', async ({page}) => {
  await page.goto('/lab'); const nav = page.getByRole('navigation', {name: 'Chọn phòng thí nghiệm'});
  await expect(page.getByRole('heading', {level: 1})).toContainText('Hash Lab');
  await nav.getByRole('link', {name: 'Merkle Tree', exact: true}).click(); await action(page, 'Tạo cây và proof').click();
  await expect(page.getByTestId('merkle-committed-root')).toBeVisible(); await action(page, 'Xác minh proof').click();
  await expect(page.getByTestId('merkle-result').locator('strong')).toHaveText('VALID');
  await nav.getByRole('link', {name: 'Signature / EIP-712', exact: true}).click(); await run(page);
  await page.goBack(); await expect(page.getByRole('heading', {level: 1})).toHaveText('Merkle Tree Lab');
  await page.goForward(); await page.reload(); await expect(page).toHaveURL(/tool=signature/); await run(page);
  await nav.getByRole('link', {name: 'Hash Commitment', exact: true}).click(); await expect(page.getByRole('heading', {level: 1})).toContainText('Hash Lab');
  await page.getByLabel('Văn bản', {exact: true}).fill('abc');
  const hashes = page.getByRole('region', {name: 'Tính hash', exact: true});
  await expect(hashes).toContainText('0x4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45');
  await expect(hashes).toContainText('0xba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  await page.getByRole('button', {name: /Đổi 1 bit/}).click();
  await expect(page.getByRole('region', {name: 'Hiệu ứng tuyết lở'})).toContainText(/\d+\/256/);
});

for (const [width, theme] of [[360, 'light'], [390, 'dark'], [768, 'light'], [1440, 'light']] as const) {
  test(`responsive keyboard and accessibility at ${width}px / ${theme}`, async ({context, page}, info) => {
    await context.addInitScript(theme => localStorage.setItem('trustlaunch-theme', theme), theme);
    await page.setViewportSize({width, height: 900}); await page.goto('/lab?tool=signature');
    const nav = page.getByRole('navigation', {name: 'Chọn phòng thí nghiệm'});
    await nav.getByRole('link', {name: 'Signature / EIP-712', exact: true}).focus(); await page.keyboard.press('Tab');
    await expect(nav.getByRole('link', {name: 'Merkle Tree', exact: true})).toBeFocused(); await page.keyboard.press('Tab');
    await expect(page.getByLabel('Fixture', {exact: true})).toBeFocused(); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
    await expect(page.getByLabel('Fixture', {exact: true})).toHaveValue('authorization');
    await action(page, 'Phân tích và xác minh').focus(); await page.keyboard.press('Enter'); await expect(crypto(page)).toHaveText('VALID');
    await expect(policy(page).locator(':scope > strong')).toHaveText('ACCEPTED');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    expect(await page.locator('.signature-lab input, .signature-lab textarea, .signature-lab code').evaluateAll(elements =>
      elements.filter(el => {const r = el.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1);}).map(el => el.tagName))).toEqual([]);
    if (width === 390 || width === 1440) {
      await page.evaluate(() => window.scrollTo({top: 0, behavior: 'instant'})); await page.screenshot({path: info.outputPath(`signature-${width}.png`), fullPage: true});
      await page.evaluate(readFileSync(resolve('node_modules/axe-core/axe.min.js'), 'utf8')); // not a script tag: the site's CSP refuses inline script
      const violations = await page.evaluate(async () => {
        const axe = (window as unknown as {axe: {run: (selector: string) => Promise<{violations: {id: string; nodes: {target: string[]}[]}[]}>}}).axe;
        return (await axe.run('.signature-lab')).violations.map(v => ({id: v.id, targets: v.nodes.map(n => n.target)}));
      }); expect(violations).toEqual([]);
    }
  });
}
