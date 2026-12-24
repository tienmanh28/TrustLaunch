import {test, expect} from '@playwright/test';
import axe from 'axe-core';
import {offlineRoute} from './rpc-fixture';
import {primaryReadingSource} from '../src/pages/HomePage/evidenceSources';
import {homepageCases} from '../src/pages/HomePage/homepageCases';

const origin = 'http://127.0.0.1:4312';
for (const theme of ['light', 'dark']) {
  test(`device: ${theme} Home Journey B Evidence and three source modals`, async ({context, page, browser}, info) => {
    await context.route('**/*', offlineRoute);
    await context.addInitScript(theme => {localStorage.setItem('trustlaunch-theme', theme);localStorage.setItem('trustlaunch.onboarding', 'seen');}, theme);
    await page.emulateMedia({reducedMotion: 'reduce'});
    const errors: string[] = [];page.on('pageerror', e => errors.push(e.message));
    await page.goto('/about');await page.locator('.home-workspace').waitFor();
    await page.locator('#how-it-works-details > summary').click();
    const entry = page.getByRole('link', {name: 'Xem hoạt động demo', exact: true});await entry.scrollIntoViewIfNeeded();await page.waitForTimeout(150);
    const homeY = await page.evaluate(() => scrollY);
    await entry.click();await page.locator('.journey-timeline').waitFor();
    await expect(page.locator('.journey-currency')).toContainText('Mock USDC');
    await expect(page.locator('.journey-hero')).toContainText('03/10/2026');
    await page.locator('.journey-timeline summary').nth(4).click();await page.evaluate(() => scrollTo({top: 1000, behavior: 'instant'}));await page.waitForTimeout(150);
    const journeyY = await page.evaluate(() => scrollY);
    await page.getByRole('link', {name: 'Xem dự án Sepolia · chỉ đọc', exact: true}).evaluate(e => (e as HTMLElement).click());
    await page.getByRole('heading', {name: 'Dự án lịch sử · chỉ đọc', exact: true}).waitFor();
    const project = new URL(page.url()).pathname + new URL(page.url()).search;
    await page.getByRole('link', {name: 'Xem bằng chứng', exact: true}).click();
    await page.getByRole('heading', {name: 'Báo cáo Project B · cột mốc 1', exact: true}).waitFor();
    await page.getByRole('button', {name: '← Quay lại trang trước', exact: true}).click();await page.waitForURL(u => u.pathname + u.search === project);
    await page.getByRole('button', {name: '← Quay lại trang trước', exact: true}).click();await page.waitForURL('**/demo/journey');
    await expect.poll(() => page.evaluate(y => Math.abs(scrollY - y), journeyY)).toBeLessThan(3);
    expect(await page.locator('.journey-timeline details').nth(4).evaluate(e => (e as HTMLDetailsElement).open)).toBe(true);
    await page.getByRole('button', {name: '← Quay lại trang trước', exact: true}).click();await page.waitForURL(origin + '/about');
    await expect.poll(() => page.evaluate(y => Math.abs(scrollY - y), homeY)).toBeLessThan(3);
    for (const [index, item] of homepageCases.entries()) {
      const opener = page.locator('.home-case-source button').nth(index);await opener.scrollIntoViewIfNeeded();await opener.focus();const y = await page.evaluate(() => scrollY);await opener.click();
      const dialog = page.getByRole('dialog', {name: `Dẫn chứng: ${item.name}`});await expect(dialog).toBeVisible();
      await expect.poll(() => dialog.evaluate(e => e.contains(document.activeElement))).toBe(true);
      expect(await page.evaluate(() => document.getElementById('root')!.inert)).toBe(true);
      const link = dialog.getByRole('link', {name: 'Đọc bài viết gốc', exact: true});
      await expect(link).toHaveAttribute('href', primaryReadingSource(item.id, item.primarySourceId)!.url);await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      expect(await dialog.locator('.tl-modal-surface').evaluate(e => getComputedStyle(e).animationName)).toBe('none');
      await page.addScriptTag({content: axe.source});
      expect(await page.evaluate(async () => (await (window as any).axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa']}})).violations.map((v: any) => v.id))).toEqual([]);
      await page.keyboard.press('Escape');await expect(dialog).toHaveCount(0);await expect(opener).toBeFocused();
      await expect.poll(() => page.evaluate(old => Math.abs(scrollY - old), y)).toBeLessThanOrEqual(1);
    }
    expect(errors).toEqual([]);
    await info.attach('actual-engine', {body: JSON.stringify({engine: info.project.name, version: await browser.version(),theme,viewport:'390x844',external:'blocked',device:'Linux lab, not iPhone Safari'}),contentType:'application/json'});
    await page.screenshot({path: info.outputPath(`home-${theme}-390.png`)});
  });
  test(`device: ${theme} responsive reflow text-size keyboard and slow font fallback`, async ({context, page}, info) => {
    await context.route('**/*', async r => {
      if (new URL(r.request().url()).origin !== origin) return offlineRoute(r);
      if (/\.woff2$/.test(r.request().url())) {await new Promise(resolve => setTimeout(resolve, 300));return r.abort();}
      return r.continue();
    });
    await context.addInitScript(theme => {localStorage.setItem('trustlaunch-theme', theme);localStorage.setItem('trustlaunch.onboarding', 'seen');}, theme);
    await page.emulateMedia({reducedMotion: 'reduce'});
    for (const width of [320, 375, 390, 430, 768, 1024, 1440]) {
      await page.setViewportSize({width,height:844});await page.goto('/about');await page.locator('.home-workspace').waitFor();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (width === 390) {
        await page.locator('button.topbar-wallet').focus();await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');
        expect(await page.locator('button.topbar-wallet').evaluate(e => e.matches(':focus-visible') && getComputedStyle(e).outlineStyle !== 'none')).toBe(true);
      }
    }
    // CSS text enlargement and 320px reflow are reproducible proxies, not Safari pinch/browser zoom.
    for (const route of ['/', '/about', '/demo/journey', '/research', '/sepolia/projects']) {
      await page.setViewportSize({width:320,height:844});await page.goto(route);await page.getByRole('heading', {level:1}).first().waitFor();
      await page.addStyleTag({content: 'html { font-size: 200% !important; }'});
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route).toBe(true);
      await expect(page.locator('main')).toHaveCount(1);
      await page.screenshot({path: info.outputPath(`text200-${theme}-${route.replaceAll('/','_') || 'home'}.png`)});
    }
  });
  test(`device: ${theme} failed lazy route remains stable until explicit recovery`, async ({context, page}, info) => {
    await context.route('**/*', offlineRoute);
    await context.addInitScript(theme => {localStorage.setItem('trustlaunch-theme', theme);localStorage.setItem('trustlaunch.onboarding', 'seen');}, theme);
    let attempts = 0, documents = 0;page.on('request', r => {if(r.resourceType() === 'document') documents++;});
    await page.route('**/ResearchPages-*.js', r => {attempts++;return r.abort();});
    await page.goto('/about');await page.locator('.home-workspace').waitFor();
    await page.locator('a[href="/research"]').last().evaluate(e => (e as HTMLElement).click());
    await page.getByRole('heading', {name:'Không thể mở nội dung này',exact:true}).waitFor();
    const atFailure = attempts;expect(atFailure).toBeGreaterThan(0);await page.waitForTimeout(500);expect(attempts).toBe(atFailure);expect(documents).toBe(1);
    await page.getByRole('navigation', {name:'Đường phục hồi'}).getByRole('link', {name:'Trang chủ',exact:true}).click();await page.locator('.bf-home').waitFor();
    await page.goBack();await page.getByRole('heading', {name:'Không thể mở nội dung này',exact:true}).waitFor();
    await page.unroute('**/ResearchPages-*.js');await page.getByRole('button', {name:'Tải lại trang',exact:true}).click();
    if (info.project.use.browserName === 'webkit') {
      // WebKit retains a failed module in this page even across reload. Keep the
      // honest retry UI and verify its user-initiated fresh-tab recovery path.
      await page.getByRole('heading', {name:'Không thể mở nội dung này',exact:true}).waitFor();expect(documents).toBe(2);
      const popupPromise = page.waitForEvent('popup');
      await page.getByRole('link', {name:'Mở trang này trong tab mới',exact:true}).click();
      const fresh = await popupPromise;await fresh.getByRole('heading', {name:'Nghiên cứu kinh doanh',exact:true}).waitFor();await fresh.close();
    } else {await page.getByRole('heading', {name:'Nghiên cứu kinh doanh',exact:true}).waitFor();expect(documents).toBe(2);}
  });
}
for (const denied of ['getter', 'read']) {
  test(`device: storage SecurityError ${denied} keeps Home Research Sepolia readable`, async ({context, page}) => {
    await context.route('**/*', offlineRoute);
    await context.addInitScript(mode => {
      if (mode === 'getter') Object.defineProperty(window,'localStorage',{get(){throw new DOMException('QA denied','SecurityError');}});
      else Storage.prototype.getItem = function(){throw new DOMException('QA denied','SecurityError');};
    }, denied);
    const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));
    for (const route of ['/', '/research', '/sepolia/projects']) {await page.goto(route);await page.getByRole('heading',{level:1}).first().waitFor();await expect(page.getByRole('status',{name:'Lưu dữ liệu mô phỏng'})).toBeVisible();}
    expect(errors).toEqual([]);
  });
}
