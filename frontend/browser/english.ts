import {expect, type Page} from '@playwright/test';

/**
 * Finds Vietnamese left on an English page: everything that is shown or read aloud, including closed <details>, labels
 * for screen readers and the tab title. Only an element that says it is Vietnamese (lang="vi") is skipped: the language
 * button, text that somebody wrote on chain, and pages marked "Vietnamese only".
 */
export async function vietnameseLeft(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const letters = /[ăâđêôơưĂÂĐÊÔƠƯ\u1ea0-\u1ef9áàãạảéèẽẹẻíìĩỉịóòõọỏúùũụủýỳỹỷỵ]/i;
    // Common Vietnamese words written without any accent, and never an English word on this site.
    const words = /(?<![\w/.-])(xem|theo|trong|khi|xong|nhanh|trang|chung|minh hoa|quay|sang|thanh toan|tham gia|hai|cho|trao|theo dõi)(?![\w/.-])/i;
    // A person's name on a demo project is the same in both languages.
    const people = /Pham Minh Trang/g;
    const found = new Set<string>(), attributes = ['aria-label', 'aria-description', 'aria-roledescription', 'aria-valuetext', 'title', 'placeholder', 'alt'];
    const check = (text: string | null | undefined, where: string) => {const clean = text?.replace(/\s+/g, ' ').replace(people, '').trim(); if (clean && (letters.test(clean.normalize('NFC')) || words.test(clean))) found.add(`${where}: ${clean.slice(0, 160)}`);};
    const vietnamese = (element: Element | null) => element?.closest('[lang]')?.getAttribute('lang') === 'vi';
    if (document.documentElement.lang !== 'en') found.add(`<html lang="${document.documentElement.lang}">`);
    check(document.title, 'title');
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const parent = walker.currentNode.parentElement;
      if (parent && !['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE'].includes(parent.tagName) && !vietnamese(parent)) check(walker.currentNode.textContent, parent.tagName.toLowerCase() + (parent.className && typeof parent.className === 'string' ? `.${parent.className.split(' ')[0]}` : ''));
    }
    for (const element of document.body.querySelectorAll('*')) {
      if (vietnamese(element)) continue;
      for (const name of attributes) check(element.getAttribute(name), `${element.tagName.toLowerCase()}[${name}]`);
      if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) check(element.value, `${element.tagName.toLowerCase()} value`);
    }
    return [...found];
  });
}
export async function expectEnglish(page: Page, where: string) {expect(await vietnameseLeft(page), `Vietnamese left at ${where}`).toEqual([]);}

/** Text that only appears after a click: tabs, disclosure buttons and collapsed sections of the page itself. */
export async function openEverything(page: Page, visit: () => Promise<void>) {
  await page.evaluate(() => {for (const details of document.querySelectorAll('details')) details.open = true;});
  await visit();
  for (const selector of ['main [role=tab]:not([aria-disabled=true]):not([disabled])', 'main button[aria-expanded=false]:not([disabled])']) {
    const count = await page.locator(selector).count();
    for (let index = 0; index < Math.min(count, 24); index++) {
      const control = page.locator(selector).nth(index);
      if (!await control.isVisible().catch(() => false)) continue;
      await control.click({timeout: 3_000}).catch(() => {}); // a control may close or replace the others
      await visit();
    }
  }
}

/**
 * Walks a role as far as it goes by pressing the one main button. Uses no words, so it works in every language.
 * After a decision it takes the reward and leaves, so that the reviewer keeps the stake for the next review.
 */
export async function walkRole(page: Page, {approve, scan}: {approve: () => boolean; scan: (where: string) => Promise<void>}) {
  const center = page.locator('.bf-center'), title = center.locator('h2').first(), main = center.locator('.bf-main').first(), dialog = page.locator('dialog.bf-dialog[open]');
  const state = async () => page.evaluate(() => {
    const at = (selector: string) => document.querySelector(selector)?.textContent ?? '';
    return JSON.stringify([at('.bf-center h2'), at('.bf-center .bf-main'), at('.bf-center .bf-ok'), at('.bf-error'), !!document.querySelector('dialog.bf-dialog[open]')]);
  });
  const titles: string[] = []; let sinceDecision = -1;
  for (let step = 0; step < 40; step++) {
    await expect(title).toBeVisible(); const name = await title.innerText();
    if (titles.at(-1) !== name) titles.push(name);
    await scan(name);
    if (await center.locator('[data-wait]').count() || !await main.count() || await main.evaluate(e => e.tagName) === 'A' || sinceDecision === 3) return titles;
    if (sinceDecision >= 0) sinceDecision++;
    const amount = center.locator('input[inputmode=decimal]'), example = center.locator('button:has(svg.lucide-wand-sparkles)'), radios = center.locator('.bf-decision input[type=radio]');
    if (await example.count()) await example.first().click();
    else if (await amount.count()) await amount.first().fill('300');
    if (await radios.count()) {await radios.nth(approve() ? 0 : 1).check(); sinceDecision = 0;}
    for (const box of await center.locator('input[type=checkbox]').all()) await box.check();
    await expect(main).toBeEnabled(); const before = await state(); await main.click();
    await expect.poll(state, {message: `the main button does something at "${name}"`}).not.toBe(before);
    if (await dialog.count()) {
      await scan(`${name}, wallet window`); const open = await state(); await dialog.locator('.bf-main').first().click();
      await expect.poll(state).not.toBe(open); await expect(dialog).toHaveCount(0);
    }
    // The page shows "sending" for a moment before the result.
    await expect(center.locator('[aria-busy=true]')).toHaveCount(0); await expect(main.or(center.locator('[data-wait]')).first()).toBeVisible();
    if (await main.count()) await expect(main).toBeEnabled();
  }
  throw Error(`This role never ends: ${titles.join(' > ')}`);
}
