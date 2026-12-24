import {expect, test} from '@playwright/test';
// The security headers of public/_headers: sent on every answer, strict enough to stop foreign code, and wide enough for
// the site's own Web Workers. publication.browser.ts opens every route and fails on any policy violation.
const LABS = [['merkle', 'Tạo cây và proof', 'merkleLab'], ['signature', 'Phân tích và xác minh', 'signatureLab'], ['evm', 'Phân tích transaction', 'evmTransactionLab'],
  ['pow', 'Start tìm nonce', 'powLab'], ['pos', 'Chọn proposer · 1 round', 'posLab']] as const;

test('every answer carries the security headers', async ({request}) => {
  const html = await (await request.get('/')).text(), bundle = /src="(\/assets\/[^"]+\.js)"/.exec(html)![1];
  for (const path of ['/', '/features', '/sepolia/projects', '/khong-co-trang-nay', bundle, '/theme-init.js']) {
    const headers = (await request.get(path)).headers();
    expect(headers['content-security-policy'], path).toContain("frame-ancestors 'none'");
    expect(headers['content-security-policy'], path).not.toContain('unsafe-');
    expect(headers['x-content-type-options'], path).toBe('nosniff');
    expect(headers['referrer-policy'], path).toBe('strict-origin-when-cross-origin');
    expect(headers['permissions-policy'], path).toContain('camera=()');
  }
});

test('foreign script, inline script, eval, foreign requests and framing are refused', async ({page, context, baseURL}) => {
  await context.route('https://example.com/**', route => route.fulfill({body: 'window.foreign = true', contentType: 'text/javascript', headers: {'access-control-allow-origin': '*'}}));
  await page.goto('/'); await expect(page.locator('main h1')).toBeVisible();
  const result = await page.evaluate(async () => {
    const add = (fill: (s: HTMLScriptElement) => void) => new Promise<void>(done => {const s = document.createElement('script'); s.onload = s.onerror = () => done(); fill(s); document.head.append(s); setTimeout(done, 1500);});
    await add(s => {s.textContent = 'window.inline = true';}); await add(s => {s.src = 'https://example.com/a.js';});
    let evaluated = true; try {(0, eval)('1');} catch {evaluated = false;}
    const fetched = await fetch('https://example.com/a.js').then(() => true, () => false);
    return {inline: 'inline' in window, foreign: 'foreign' in window, evaluated, fetched};
  });
  expect(result).toEqual({inline: false, foreign: false, evaluated: false, fetched: false});
  // The embedding page sits on the same host: from about:blank Chromium would refuse a local address for a reason of its own.
  await context.route(`${baseURL}/embedding-page`, route => route.fulfill({contentType: 'text/html', body: '<!doctype html><title>Embedding page</title><iframe src="/"></iframe>'}));
  const title = page.frameLocator('iframe').locator('main h1'), refused = page.waitForEvent('console', message => message.text().includes("frame-ancestors 'none'"));
  await page.goto('/embedding-page'); await refused; await expect(title).toHaveCount(0);
  // The same frame does show the site once the header is gone, so the refusal above is the header's work.
  await context.route(`${baseURL}/`, async route => {const response = await route.fetch(), headers = response.headers(); delete headers['content-security-policy']; await route.fulfill({response, headers});});
  await page.goto('/embedding-page'); await expect(title).toBeVisible();
});

test('the five labs that compute in a Web Worker still run', async ({page}) => {
  const problems: string[] = []; page.on('pageerror', error => problems.push(error.message));
  page.on('console', message => {if (message.type() === 'error') problems.push(message.text());});
  for (const [tool, button, worker] of LABS) {
    await page.goto(`/lab?tool=${tool}`);
    const [started] = await Promise.all([page.waitForEvent('worker'), page.getByRole('button', {name: button, exact: true}).click()]);
    expect(started.url(), tool).toContain(`/assets/${worker}.worker-`);
  }
  expect(problems).toEqual([]);
});
