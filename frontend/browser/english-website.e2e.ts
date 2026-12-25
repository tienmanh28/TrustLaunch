import {test, expect, type BrowserContext} from '@playwright/test';
import {PORTFOLIO_LEGACY_PATH} from '../src/app/portfolioPolicy';
import {discoveryFeatures} from '../src/features/publication/featureCatalog';
import {journeyEvidence} from '../src/pages/DemoJourneyPage/journey';
import {expectEnglish, openEverything, walkRole} from './english';

/** The public website for a visitor who reads only English: no Vietnamese on any page, in any state that can be reached offline. */
const origin = 'http://127.0.0.1:4322';
test.use({locale: 'en-US'});
async function offline(context: BrowserContext, advanced: boolean) {
  await context.addInitScript(advanced => {localStorage.setItem('trustlaunch.presentation', advanced ? 'advanced' : 'guided');}, advanced);
  await context.route(url => url.origin !== origin && url.protocol.startsWith('http'), route => route.abort());
}
const routes = [...new Set(['/', '/features', '/about', '/docs', '/demo/journey', '/dung-thu', '/lab', '/404', '/sepolia/create', '/vesting', '/governance', '/governance/proposals', '/challenges', '/phase5', '/credentials',
  '/research', '/research/openai', '/research/golden-gate', '/research/vinhomes', '/bat-dau/tao-du-an', '/bat-dau/gop-von', '/bat-dau/tham-dinh', '/projects/opentrace', '/projects/opentrace?tab=economics', PORTFOLIO_LEGACY_PATH,
  '/sepolia', '/sepolia/projects', '/sepolia/dashboard', '/sepolia/reviewer', '/sepolia/evidence', `/sepolia/evidence?${new URLSearchParams({uri: journeyEvidence.uri, hash: journeyEvidence.hash})}`,
  '/governance/proposals/0x0000000000000000000000000000000000000001/1', ...discoveryFeatures.map(feature => feature.href)])];

for (const advanced of [false, true]) for (const part of [0, 1, 2]) {
  test(`no Vietnamese on an English page, ${advanced ? 'expert' : 'beginner'} view, part ${part + 1} of 3`, async ({context, page}) => {
    test.setTimeout(240_000); await offline(context, advanced); const left: string[] = [];
    for (const path of routes.filter((_, index) => index % 3 === part)) {
      await page.goto(path); await expect(page.locator('main h1').first(), path).toBeVisible();
      await openEverything(page, async () => {try {await expectEnglish(page, path);} catch (error) {left.push(String((error as Error).message));}});
    }
    expect([...new Set(left)].join('\n')).toBe('');
  });
}

for (const [ending, decisions] of [['a badge after one rejection', [false, true]], ['a refund after two rejections', [false, false]]] as const) {
  test(`the simulated project in English, from an idea to ${ending}`, async ({context, page}) => {
    test.setTimeout(180_000); await offline(context, false); const problems: string[] = [], seen: string[] = []; let review = 0;
    page.on('pageerror', error => problems.push(error.message));
    await page.goto('/'); await page.locator('main a[href="/bat-dau/tao-du-an"]').first().click();
    for (let round = 0; round < 4; round++) for (const role of ['creator', 'contributor', 'reviewer']) {
      await page.locator(`nav a[data-role=${role}]`).click(); await expect(page.locator(`nav a[data-role=${role}]`)).toHaveAttribute('aria-current', 'page');
      seen.push(...await walkRole(page, {approve: () => decisions[review++] ?? true, scan: where => expectEnglish(page, `${role}: ${where}`)}));
    }
    console.log(seen.join(' > ')); expect(review).toBe(2); expect(problems).toEqual([]);
    expect(seen.join(' ')).toMatch(ending.startsWith('a badge') ? /badge/i : /refund|money back/i);
  });
}
