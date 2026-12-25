/** Real Cloudflare Pages deep-link check. A local rewrite emulator cannot catch Pages' own 308 canonicalisation. */
import {chromium} from '@playwright/test';
import {mkdir, writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import paths from '../publication.paths.json' with {type: 'json'};
const origin = process.argv[2], evidence = resolve(process.argv[3] ?? '../.verification/deeplinks-live');
if (!origin) throw new Error('Usage: verify-deeplinks-live.mjs <https://*.trustlaunch.pages.dev> [evidenceDir]');
const url = new URL(origin);
if (url.protocol !== 'https:' || !/^(?:[a-z0-9-]+\.)?trustlaunch\.pages\.dev$/.test(url.hostname)) throw new Error('Unexpected verification origin');
const concrete = path => path.replace(':projectId', 'demo-1').replace(':governor', '0x0000000000000000000000000000000000000001').replace(':proposalId', '1').replace(':caseId', 'demo').replace(':flow', 'tao-du-an');
if (paths.routes.some(path => concrete(path).includes(':'))) throw new Error('A route parameter has no sample value here');
// Root routes must stay where they are; legacy /owner/* links must open the same app at the root path.
const roots = paths.routes.map(concrete);
const legacy = ['/owner', '/owner/', ...roots.filter(p => p !== '/').map(p => paths.legacyPrefix + p)];
const targets = [...roots, ...legacy];
// Links of the retired browser-only demo open the beginner flow instead (same table as MOVED in browser/publication.browser.ts).
const moved = {'/bat-dau': '/', '/explore': '/bat-dau/gop-von', '/projects/demo-1': '/bat-dau/gop-von', '/dashboard': '/bat-dau/gop-von', '/create': '/bat-dau/tao-du-an', '/founder/projects/demo-1': '/bat-dau/tao-du-an', '/activity': '/'};
const rootOf = path => path === '/owner' || path === '/owner/' ? '/' : path.startsWith('/owner/') ? path.slice('/owner'.length) : path;
const landing = path => moved[rootOf(path)] ? {pathname: moved[rootOf(path)], search: ''} : {pathname: rootOf(path), search: '?probe=1'};
const failures = [], results = [];
await mkdir(evidence, {recursive: true});
// 1. Raw HTTP: HTML with no redirect, also with a query. The one redirect allowed is Pages dropping a trailing slash from a page that
// has its own HTML file (`/features/` -> `/features`), and only if it keeps the path and the query.
const inParallel = async (list, workers, run) => {const queue = [...list]; await Promise.all(Array.from({length: workers}, async () => {while (queue.length) await run(queue.shift());}));};
await inParallel(targets, 6, async path => {for (const variant of [path, path.length > 1 && !path.endsWith('/') ? path + '/?probe=1' : null, path + '?probe=1'].filter(Boolean)) {
  const response = await fetch(origin + variant, {redirect: 'manual'});
  const location = response.headers.get('location'), target = location === null ? null : new URL(location, origin);
  const slashDropped = response.status === 308 && variant === path + '/?probe=1' && target?.origin === url.origin && target.pathname + target.search === path + '?probe=1';
  const ok = slashDropped || response.status === 200 && (response.headers.get('content-type') ?? '').includes('text/html');
  results.push({variant, status: response.status, location});
  if (!ok) failures.push(`${variant}: HTTP ${response.status} ${location ?? ''}`);
}});
// 2. Browser: the expected pathname, query preserved unless the link moved, shell renders, survives reload.
const browser = await chromium.launch({headless: true});
const views = [{width: 1440, height: 1000}, {width: 390, height: 844}].flatMap(viewport => [0, 1, 2].map(part => ({viewport, part})));
await inParallel(views, views.length, async ({viewport, part}) => {
  const page = await browser.newPage({locale: 'vi-VN', viewport}), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => Object.defineProperty(window, 'ethereum', {value: {request: async () => {throw new Error('wallet must not be used');}}, configurable: true}));
  for (const path of targets.filter((_, i) => i % 3 === part)) {
    for (const step of ['goto', 'reload']) {
      const response = step === 'goto' ? await page.goto(origin + path + '?probe=1') : await page.reload();
      // Read the address only once the page itself is there: a client-side redirect runs after the first paint.
      await page.locator('main h1').first().waitFor({timeout: 5_000}).catch(() => {});
      const now = new URL(page.url()), text = (await page.locator('body').innerText()).trim();
      const header = await page.locator('header.app-topbar').count(), nav = await page.locator('nav[aria-label="Điều hướng TrustLaunch"]').count();
      if (response?.status() !== 200 || now.pathname !== landing(path).pathname || now.search !== landing(path).search || text.length < 20 || header !== 1 || nav !== 1)
        failures.push(`${viewport.width}px ${step} ${path}: status ${response?.status()} landed ${now.pathname}${now.search} text ${text.length} header ${header} nav ${nav}`);
    }
  }
  if (errors.length) failures.push(`${viewport.width}px page errors: ${[...new Set(errors)].join(' | ')}`);
  await page.close();
});
await browser.close();
await writeFile(resolve(evidence, 'deeplinks-live.json'), JSON.stringify({status: failures.length ? 'FAIL' : 'PASS', recordedAt: new Date().toISOString(), origin, targets: targets.length, requests: results.length, failures}, null, 2) + '\n');
if (failures.length) {console.error(failures.join('\n')); process.exit(1);}
console.log(`PASS: ${roots.length} routes + ${legacy.length} legacy /owner links, ${results.length} raw requests, desktop+mobile, reload preserved on ${origin}`);
