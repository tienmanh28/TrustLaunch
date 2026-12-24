import {test, expect} from '@playwright/test';
import axe from 'axe-core';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {resolve} from 'node:path';
import {directoryFixture, guidedDisplayHints, offlineRoute} from './rpc-fixture';

const run = promisify(execFile);
const origin = 'http://127.0.0.1:4312';
const routes = ['/', '/about', '/bat-dau/tao-du-an', '/bat-dau/gop-von', '/bat-dau/tham-dinh', '/research', '/research/openai', '/research/golden-gate', '/research/vinhomes', '/explore', '/projects/opentrace', '/create', '/dashboard', '/founder/projects/opentrace', '/demo/journey', '/activity', '/sepolia', '/sepolia/projects', '/sepolia/projects/0xb99ca97d29de9f6bcff8096d4022536d88f58c47b9e503f5c1bd862e28977435?registry=legacy', '/sepolia/reviewer', '/sepolia/dashboard', '/sepolia/create', '/sepolia/evidence', '/404'];

for (const [name, script, outputKey] of [
  ['storage and lazy import recovery', 'r1-recovery-browser.cjs', 'R1_EVIDENCE_DIR'],
  ['native history, scroll, focus and nested Project B evidence', 'demo-navigation-browser.cjs', 'NAV_EVIDENCE_DIR'],
  ['three editorial cases and responsive modal', 'evidence-hub-browser.cjs', 'HUB_EVIDENCE_DIR'],
  ['mock labels, reviewer limitations and readonly dialogs', 'r2-content-browser.cjs', 'R2_EVIDENCE_DIR'],
]) {
  test(name, async ({}, testInfo) => {
    const {stdout} = await run(process.execPath, [resolve('scripts', script)], {
      env: {...process.env, SMOKE_ORIGIN: origin, [outputKey]: testInfo.outputPath('evidence')}, timeout: 230_000,
    });
    expect(stdout).toContain('PASS');
  });
}

for (const theme of ['light', 'dark']) {
  test(`${theme}: 24 routes, accessibility and landmarks`, async ({browser}) => {
    const context = await browser.newContext({viewport: {width: 390, height: 844}});
    await context.route('**/*', offlineRoute);
    await context.addInitScript(theme => {localStorage.setItem('trustlaunch-theme', theme); localStorage.setItem('trustlaunch.onboarding', 'seen');}, theme);
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(e.message));
    for (const route of routes) {
      await page.goto(origin + route);
      await page.locator('.workspace').waitFor();
      await expect(page.locator('main')).toHaveCount(1);
      await page.addScriptTag({content: axe.source});
      const violations = await page.evaluate(async () => (await (window as any).axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']}})).violations.map((v: any) => ({id: v.id, targets: v.nodes.map((n: any) => n.target)})));
      expect(violations, theme + route).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route).toBe(true);
    }
    expect(errors).toEqual([]);
    await context.close();
  });
  for (const total of [0, 1, 20, 21, 41]) {
    test(`${theme}: built RPC pagination ${total}`, async ({context, page}) => {
      const methods = await directoryFixture(context, total);
      await context.addInitScript(theme => {localStorage.setItem('trustlaunch-theme', theme);localStorage.setItem('trustlaunch.onboarding', 'seen');}, theme);
      await page.goto(origin + '/sepolia/projects');
      await expect(page.getByRole('button', {name: 'Cập nhật danh sách', exact: true})).toBeEnabled();
      await expect(page.locator('.registry-card-grid > li')).toHaveCount(Math.min(total, 20));
      const pager = page.getByRole('navigation', {name: 'Phân trang dự án'});
      await expect(pager).toHaveCount(total > 20 ? 1 : 0);
      if (total > 20) {
        await page.getByRole('button', {name: 'Trang sau', exact: true}).click();
        await expect(page.getByText(`Trang 2 / ${Math.ceil(total / 20)}`, {exact: true})).toBeVisible();
        await expect(page.getByRole('button', {name: 'Cập nhật danh sách', exact: true})).toBeEnabled();
        await expect(page.locator('.registry-card-grid > li')).toHaveCount(Math.min(total - 20, 20));
        const y = await page.evaluate(() => {scrollTo(0, 1000); return scrollY;});
        await page.locator('.registry-card a').first().click();
        await page.locator('.live-project-workspace').waitFor();
        await page.goBack();
        await expect(page.getByText(`Trang 2 / ${Math.ceil(total / 20)}`, {exact: true})).toBeVisible();
        await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThanOrEqual(y - 3);
        await page.getByRole('button', {name: 'Trang trước', exact: true}).click();
        await expect(page.getByText(`Trang 1 / ${Math.ceil(total / 20)}`, {exact: true})).toBeVisible();
      }
      expect(methods).toContain('eth_chainId');
      expect(methods.some(m => /send|sign/i.test(m))).toBe(false);
    });
  }
}

test('gate detectors reject deliberately broken DOM fixtures', async ({page}) => {
  await page.route('**/*', offlineRoute);
  await page.goto(origin + '/about'); await page.locator('.home-workspace').waitFor();
  await page.evaluate(() => document.querySelector('main')!.appendChild(document.createElement('main')));
  expect(await page.locator('main').count()).toBeGreaterThan(1);
  await page.addScriptTag({content: axe.source});
  await page.evaluate(() => {const button = document.createElement('button');document.querySelector('main')!.appendChild(button);});
  expect(await page.evaluate(async () => (await (window as any).axe.run(document)).violations.some((v: any) => v.id === 'button-name'))).toBe(true);
});

for (const theme of ['light', 'dark']) {
  test(`${theme}: header menus at seven widths, keyboard focus and short viewport`, async ({browser}) => {
    const context = await browser.newContext({viewport: {width: 390, height: 844}, hasTouch: true});
    await context.route('**/*', offlineRoute);
    await context.addInitScript(theme => {localStorage.setItem('trustlaunch-theme', theme);localStorage.setItem('trustlaunch.onboarding', 'seen');}, theme);
    const page = await context.newPage();
    for (const width of [320, 375, 390, 430, 768, 1024, 1440]) {
      await page.setViewportSize({width, height: 844});
      await page.goto(origin + '/about'); await page.locator('.home-workspace').waitFor();
      const wallet = page.locator('button.topbar-wallet');
      await wallet.click();
      const panel = page.getByRole('region', {name: 'Thông tin ví demo', exact: true});
      await expect(panel).toBeVisible();
      await expect.poll(async () => {const b = await panel.boundingBox();return !!b && b.x >= 15 && b.x + b.width <= width - 15 && b.y + b.height <= 829;}).toBe(true);
      await page.keyboard.press('Escape'); await expect(panel).toHaveCount(0); await expect(wallet).toBeFocused();
      await page.keyboard.press('Enter'); await expect(panel).toBeVisible(); await page.keyboard.press('Tab');
      expect(await panel.evaluate(e => e.contains(document.activeElement))).toBe(true);
      await page.keyboard.press('Escape');
      const tools = page.getByLabel('Công cụ testnet', {exact: true}); await tools.click();
      const toolsPanel = page.locator('.testnet-tools-menu'); await expect(toolsPanel).toBeVisible();
      await expect.poll(async () => {const b = await toolsPanel.boundingBox();return !!b && b.x >= 15 && b.x + b.width <= width - 15;}).toBe(true);
      await page.keyboard.press('Escape'); await expect(tools).toBeFocused();
      await page.goto(origin + '/sepolia/projects');
      const status = page.getByLabel('Trạng thái ví', {exact: true}); await status.click();
      const statusPanel = page.locator('.wallet-status-content');await expect(statusPanel).toBeVisible();
      await expect.poll(async () => {const b = await statusPanel.boundingBox();return !!b && b.x >= 15 && b.x + b.width <= width - 15;}).toBe(true);
      await page.keyboard.press('Escape'); await expect(status).toBeFocused();
    }
    await page.goto(origin + '/about'); await page.locator('.home-workspace').waitFor();await page.locator('button.topbar-wallet').click();
    await page.setViewportSize({width: 320, height: 300});
    await expect.poll(async () => {const b = await page.getByRole('region', {name: 'Thông tin ví demo'}).boundingBox();return !!b && b.x >= 15 && b.x + b.width <= 305 && b.y + b.height <= 285;}).toBe(true);
    await context.close();
  });
}

for (const theme of ['light', 'dark']) {
  test(`${theme}: guided status contrast from unverified readonly display hints`, async ({context, page}) => {
    await context.route('**/*', offlineRoute);
    await context.addInitScript(theme => {localStorage.setItem('trustlaunch-theme', theme);localStorage.setItem('trustlaunch.onboarding', 'seen');}, theme);
    for (const route of await guidedDisplayHints(context)) {
      await page.goto(route);
      await expect(page.locator('.task-observed-progress small')).toHaveCount(3);
      await expect(page.locator('main')).toHaveCount(1);
      await page.addScriptTag({content: axe.source});
      expect(await page.evaluate(async () => (await (window as any).axe.run('.task-observed-progress', {runOnly: ['color-contrast']})).violations.map((v: any) => v.id))).toEqual([]);
    }
  });
}
