import {test, expect} from '@playwright/test';
import {offlineRoute} from './rpc-fixture';

for (const theme of ['light', 'dark']) {
  test(`${theme}: header actions stay open when reopened after lazy navigation`, async ({browser}) => {
    // Cold route imports and slower rendering expose delayed navigation cleanup.
    // Use real clicks without sleeps, retries or forced actions; all balances are mock.
    for (const menu of ['wallet', 'tools']) {
      for (let attempt = 0; attempt < 4; attempt++) {
        const context = await browser.newContext({viewport: {width: 390, height: 844}, hasTouch: true});
        try {
          await context.route('**/*', offlineRoute);
          await context.addInitScript(theme => {
            localStorage.setItem('trustlaunch-theme', theme);
            localStorage.setItem('trustlaunch.onboarding', 'seen');
          }, theme);
          const page = await context.newPage();
          const errors: string[] = [];
          page.on('pageerror', error => errors.push(error.message));
          const session = await context.newCDPSession(page);
          await session.send('Emulation.setCPUThrottlingRate', {rate: 4});
          await page.goto('http://127.0.0.1:4312/about');
          await page.getByRole('heading', {level: 1}).waitFor();
          await page.locator('a[href="/research"]').last().click();
          await page.getByRole('heading', {name: 'Nghiên cứu kinh doanh', exact: true}).waitFor();
          if (menu === 'wallet') {
            await page.locator('button.topbar-wallet').click();
            await page.getByRole('button', {name: 'Nhận 1.000 Mock USDC (Faucet)', exact: true}).click({timeout: 10_000});
            await expect(page.getByRole('region', {name: 'Thông tin ví demo'})).toContainText('6.000');
          } else {
            await page.getByLabel('Công cụ testnet', {exact: true}).click();
            await page.getByRole('button', {name: 'Faucet +1.000 Mock USDC', exact: true}).click({timeout: 10_000});
            await expect(page.locator('.testnet-tools-menu')).toBeVisible();
            await page.keyboard.press('Escape');
            await page.locator('button.topbar-wallet').click();
            await expect(page.getByRole('region', {name: 'Thông tin ví demo'})).toContainText('6.000');
          }
          await page.keyboard.press('Escape');
          await expect(page.getByRole('region', {name: 'Thông tin ví demo'})).toHaveCount(0);
          expect(errors).toEqual([]);
        } finally {
          await context.close();
        }
      }
    }
  });
}
