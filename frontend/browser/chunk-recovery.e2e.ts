import {test, expect, type Page, type Route} from '@playwright/test';

/**
 * A tab opened before a deploy asks for a lazy chunk the new deploy deleted.
 * Cloudflare Pages answers such a path with index.html (200, text/html), which
 * the browser refuses as a module. The page must recover, never stay blank.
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

async function openLabFromHome(page: Page) {
  await page.goto('/');
  await expect(page.locator('header.app-topbar')).toHaveCount(1);
  // Client-side navigation from the already-loaded (old) bundle.
  await page.locator('a[href="/lab"]').first().click();
}

test('a deleted lazy chunk reloads the page once and the route renders', async ({page}) => {
  const documents = await isolate(page);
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
  expect(await page.evaluate(() => sessionStorage.getItem('trustlaunch:chunk-reload-at'))).toMatch(/^\d+$/);
});

test('a chunk that stays missing shows a Vietnamese notice instead of a reload loop', async ({page}) => {
  const documents = await isolate(page);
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
