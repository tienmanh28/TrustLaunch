import {test, expect, type Page, type Route} from '@playwright/test';

/**
 * A tab opened before a deploy asks for a lazy chunk the new deploy deleted.
 * Cloudflare Pages answers such a path with index.html (200, text/html), which
 * the browser refuses as a module. The page must recover, never stay blank.
 * The app reloads only after `/` shows a different entry script (a new deploy);
 * `newDeploy` makes the server's `/` answer that way for the app's check.
 */
const origin = 'http://127.0.0.1:4322';
// Desktop: the sidebar link is visible, so navigation is a real client-side click.
test.use({viewport: {width: 1440, height: 900}});
const spaFallback = (route: Route) => route.fulfill({status: 200, contentType: 'text/html', body: '<!doctype html><html><body><div id="root"></div></body></html>'});

async function isolate(page: Page) {
  // No external network: the Lab page needs none.
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.fulfill({status: 503, body: 'offline fixture'}));
  const documents: string[] = [];
  page.on('request', r => { if (r.resourceType() === 'document') documents.push(new URL(r.url()).pathname); });
  return documents;
}

// The app's fetch of `/` sees a new entry script. Navigations keep the served build.
async function newDeploy(page: Page) {
  let checks = 0;
  await page.route(`${origin}/`, async route => {
    if (route.request().resourceType() === 'document') return route.continue();
    checks++;
    const response = await route.fetch();
    const body = (await response.text()).replace(/\/assets\/index-[\w-]+\.js/, '/assets/index-NEWDEPLOY.js');
    return route.fulfill({response, body});
  });
  return () => checks;
}

async function openLabFromHome(page: Page) {
  await page.goto('/');
  await expect(page.locator('header.app-topbar')).toHaveCount(1);
  // Client-side navigation from the already-loaded (old) bundle.
  await page.locator('a[href="/lab"]').first().click();
}

test('a deleted lazy chunk reloads the page once and the route renders', async ({page}) => {
  const documents = await isolate(page);
  const checks = await newDeploy(page);
  // Missing for the old page (any preload or import); present after a reload fetches a fresh index.html.
  const fallbacks: string[] = [];
  await page.route('**/assets/LabPage-*.js', route => {
    if (documents.length > 1) return route.continue();
    fallbacks.push(route.request().url());
    return spaFallback(route);
  });
  await openLabFromHome(page);
  await expect(page).toHaveURL(/\/lab$/);
  await expect(page.locator('main h1').first()).toBeVisible({timeout: 15_000});
  await expect(page.getByRole('region', {name: 'Phục hồi nội dung'})).toHaveCount(0);
  await expect(page.locator('#tl-chunk-reload-notice')).toHaveCount(0);
  expect(documents, 'exactly one automatic reload of /lab').toEqual(['/', '/lab']);
  expect(fallbacks.length, 'the old page really hit the missing chunk').toBeGreaterThan(0);
  expect(checks(), 'the reload followed a check of /').toBeGreaterThan(0);
  expect(await page.evaluate(() => sessionStorage.getItem('trustlaunch:chunk-reload-at'))).toMatch(/^\d+$/);
});

test('a chunk that stays missing shows a Vietnamese notice instead of a reload loop', async ({page}) => {
  const documents = await isolate(page);
  await newDeploy(page);
  await page.route('**/assets/LabPage-*.js', spaFallback);
  await openLabFromHome(page);
  const notice = page.locator('#tl-chunk-reload-notice');
  await expect(notice).toBeVisible({timeout: 15_000});
  await expect(notice).toHaveAttribute('role', 'alert');
  await expect(notice).toContainText('phiên bản mới');
  await expect(notice.getByRole('button', {name: 'Tải lại trang'})).toBeVisible();
  // The route error boundary still renders underneath: the page is not blank.
  await expect(page.getByRole('region', {name: 'Phục hồi nội dung'})).toBeVisible();
  // Give a would-be loop time to show itself.
  await page.waitForTimeout(2_000);
  expect(documents, 'one automatic reload, then no more').toEqual(['/', '/lab']);
  // Manual reload button works.
  await Promise.all([page.waitForEvent('load'), notice.getByRole('button', {name: 'Tải lại trang'}).click()]);
  expect(documents).toEqual(['/', '/lab', '/lab']);
});

for (const [name, chunk] of [
  ['the network drops the chunk', (route: Route) => route.abort()],
  ['the chunk is missing but / still serves the same build', spaFallback],
] as const) {
  test(`no automatic reload when ${name}: the recovery screen stays until the visitor acts`, async ({page}) => {
    const documents = await isolate(page);
    await page.route('**/assets/LabPage-*.js', chunk);
    await openLabFromHome(page);
    await expect(page.getByRole('region', {name: 'Phục hồi nội dung'})).toBeVisible({timeout: 15_000});
    await page.waitForTimeout(2_000);
    expect(documents, 'no reload: offline or same build, reloading would not help').toEqual(['/']);
    await expect(page.locator('#tl-chunk-reload-notice')).toHaveCount(0);
    expect(await page.evaluate(() => sessionStorage.getItem('trustlaunch:chunk-reload-at'))).toBeNull();
  });
}

// A stalled chunk (the server never answers) neither resolves nor rejects the import,
// so no error boundary or vite:preloadError can help. The route fallback must time out.
for (const [name, open] of [
  ['client-side navigation', openLabFromHome],
  ['a direct load of the route', (page: Page) => page.goto('/lab').then(() => undefined)],
] as const) {
  test(`a chunk that never answers ends in a reload notice, not an endless spinner (${name})`, async ({page}) => {
    const documents = await isolate(page);
    let stall = true;
    // Never fulfilled while `stall`: the request stays pending, exactly like a stalled edge response.
    await page.route('**/assets/LabPage-*.js', route => { if (!stall) return route.continue(); });
    await open(page);
    await expect(page.getByRole('status').filter({hasText: 'Đang tải chức năng…'})).toBeVisible();
    const notice = page.getByTestId('route-load-timeout');
    await expect(notice).toBeVisible({timeout: 15_000});
    await expect(notice).toHaveAttribute('role', 'alert');
    await expect(notice).toContainText('tải lâu hơn bình thường');
    await expect(page.getByText('Đang tải chức năng…')).toHaveCount(0);
    // Not the deploy notice (nothing failed) and not the error boundary.
    await expect(page.locator('#tl-chunk-reload-notice')).toHaveCount(0);
    await expect(page.getByRole('region', {name: 'Phục hồi nội dung'})).toHaveCount(0);
    const before = documents.length;
    stall = false;
    await Promise.all([page.waitForEvent('load'), notice.getByRole('button', {name: 'Tải lại'}).click()]);
    await expect(page.locator('main h1').first()).toBeVisible({timeout: 15_000});
    await expect(page.getByTestId('route-load-timeout')).toHaveCount(0);
    expect(documents.length, 'the button reloads exactly once').toBe(before + 1);
    expect(documents.at(-1)).toBe('/lab');
  });
}
