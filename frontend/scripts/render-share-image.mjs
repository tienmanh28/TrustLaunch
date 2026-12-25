import {writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from '@playwright/test';
// Draws public/assets/trustlaunch-share.png (1200x630, the picture of a shared link, in English like the og tags) from the real public website.
// Usage: bun run build:publication && node scripts/serve-publication.mjs, then: node scripts/render-share-image.mjs
const base = process.env.SHARE_IMAGE_SOURCE ?? 'http://127.0.0.1:4328', out = resolve(import.meta.dirname, '../public/assets/trustlaunch-share.png');
const browser = await chromium.launch();
try {
  const phone = async path => {
    const context = await browser.newContext({locale: 'en-US', viewport: {width: 375, height: 760}, deviceScaleFactor: 2, colorScheme: 'light', reducedMotion: 'reduce'}), page = await context.newPage();
    await page.goto(base + path); await page.locator('main h1').first().waitFor(); await page.evaluate(() => document.fonts.ready);
    const bytes = await page.screenshot(); await context.close();
    return `data:image/png;base64,${bytes.toString('base64')}`;
  };
  const [home, step] = await Promise.all([phone('/'), phone('/bat-dau/tao-du-an')]);
  const page = await browser.newPage({locale: 'en-US', viewport: {width: 1200, height: 630}, colorScheme: 'light', bypassCSP: true});
  // The canvas is a page of the website itself, so that its own font and logo are used. Only this drawing step skips the CSP, which rightly refuses data: images.
  await page.goto(base + '/about'); await page.locator('main h1').first().waitFor(); await page.evaluate(() => document.fonts.ready);
  await page.evaluate(({home, step}) => {
    document.body.innerHTML = `<div id="share"><section><header><img src="/assets/trustlaunch-logo.png" alt=""><b>TrustLaunch</b></header>
      <h1>Funding, one milestone at a time</h1><p>The money sits in a vault and is paid out only when the work is approved.</p>
      <ul><li>Try it in your browser, no wallet</li><li>Sepolia testnet, no real money</li></ul></section>
      <img class="phone" src="${home}" alt=""><img class="phone second" src="${step}" alt=""></div>`;
    const style = document.createElement('style');
    style.textContent = `#share{position:fixed;inset:0;z-index:9999;overflow:hidden;color:#0b1b4a;background:linear-gradient(120deg,#f4faff 0%,#dcefff 55%,#c9ecff 100%);font-family:'Space Grotesk Variable',sans-serif}
      #share section{position:absolute;left:60px;top:72px;width:510px}#share header{display:flex;align-items:center;gap:16px;font-size:34px}#share header img{width:62px;height:62px;border-radius:50%}
      #share h1{margin:46px 0 0;font-size:55px;line-height:1.1;font-weight:700;letter-spacing:-.02em;color:#0b1b4a}#share p{margin:24px 0 0;font-size:28px;line-height:1.35;color:#0b1b4a}
      #share ul{list-style:none;margin:32px 0 0;padding:0;display:grid;gap:12px;justify-items:start}#share li{padding:9px 18px;border-radius:999px;background:#fff;border:2px solid #6b44d6;color:#5a33c7;font-size:21px;font-weight:600}
      #share .phone{position:absolute;left:600px;top:58px;width:264px;border-radius:32px;border:9px solid #0b1b4a;box-shadow:0 26px 60px rgba(20,50,120,.3)}#share .second{left:890px;top:112px}`;
    document.head.append(style);
  }, {home, step});
  await page.evaluate(() => Promise.all([...document.images].map(image => image.decode())));
  await writeFile(out, await page.screenshot()); console.log(out);
} finally {await browser.close();}
