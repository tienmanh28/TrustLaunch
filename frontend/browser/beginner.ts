import {readFileSync} from 'node:fs';
import {expect} from '@playwright/test';
import type {Address} from 'viem';
import type {Visitor} from './v2-chain';

/** A fork of Sepolia mines once a second and reads the rest over the internet. */
const PATIENCE = process.env.V2_FORK === '1' ? 45_000 : 15_000;
const WORDS = {vi: {goOn: 'Đi tiếp', download: /^Tải .+\.(json|md|txt)$/}, en: {goOn: 'Continue', download: /^Download .+\.(json|md|txt)$/}};
/** Drives the beginner screens the way a person does: read the title, press the one main button. */
export function beginner(visitor: Visitor, language: 'vi' | 'en' = 'vi') {
  const words = WORDS[language];
  const {page} = visitor, card = page.locator('.bf-center > article, .bf-center > section').first();
  const self = {
    page, card, main: page.locator('.bf-center .bf-main').first(), title: page.locator('.bf-center h2').first(), error: page.locator('.bf-error'),
    async open(flow: 'tao-du-an' | 'gop-von' | 'tham-dinh', project?: string) {await page.goto(`/bat-dau/${flow}${project ? `?du-an=${project}` : ''}`); await expect(self.title).toBeVisible();},
    async at(title: string | RegExp) {await expect(self.title).toHaveText(title, {timeout: PATIENCE});},
    async press(label?: string | RegExp) {if (label) await expect(self.main).toContainText(label, {timeout: PATIENCE}); await expect(self.main).toBeEnabled({timeout: PATIENCE}); await self.main.click();},
    /** Presses the main button, signs, and waits for the screen that says what changed. */
    async sign(label: string | RegExp, done: string | RegExp) {await self.press(label); await self.at(done);},
    /** Same, then goes on to the next step. */
    async signAndGoOn(label: string | RegExp, done: string | RegExp, next: string | RegExp) {await self.sign(label, done); await self.press(words.goOn); await self.at(next);},
    async as(who: Address) {await visitor.use(who);},
    /** Does what the page asks: downloads the file and puts it at the address the page worked out. Returns that address. */
    async publish(change?: (text: string) => string) {
      const waiting = page.waitForEvent('download'); await page.getByRole('button', {name: words.download}).click();
      const text = readFileSync(await (await waiting).path(), 'utf8'), uri = (await page.locator('.bf-uri code').innerText()).trim();
      visitor.files.set(uri, change ? change(text) : text); return {uri, text};
    },
    money: (label: string) => page.locator('.bf-money').getByText(label, {exact: true}).locator('xpath=..'),
  };
  return self;
}
export type Beginner = ReturnType<typeof beginner>;
