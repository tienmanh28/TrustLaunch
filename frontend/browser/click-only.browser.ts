import {test, expect, type Page} from '@playwright/test';

/**
 * A visitor with one hand on the mouse: from the start page to the end of a simulated project without typing a letter.
 * Runs against the packaged website, or against a hosted preview or production when TRUSTLAUNCH_PUBLICATION_URL is set.
 */
const EXAMPLE = 'Điền sẵn ví dụ';
async function visitor(page: Page) {
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  page.on('console', message => {if (message.type() === 'error') problems.push(message.text());});
  await page.addInitScript(() => {
    const seen = {keys: 0, wallet: 0}; Object.assign(window, {clickOnly: seen});
    window.addEventListener('keydown', () => {seen.keys++;}, true);
    // A wallet is installed, and this whole journey must leave it alone.
    Object.defineProperty(window, 'ethereum', {configurable: true, value: {isMetaMask: true, on() {}, removeListener() {}, request: async () => {seen.wallet++; throw new Error('The simulation must not call a wallet');}}});
  });
  const center = page.locator('.bf-center'), title = center.locator('h2').first(), main = center.locator('.bf-main').first(), wallet = page.getByRole('dialog', {name: 'Ví mô phỏng'});
  const self = {
    title, center,
    at: async (text: string | RegExp) => {
      await expect(title).toHaveText(text);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `no horizontal overflow at "${text}"`).toBe(true);
    },
    async press(label: string | RegExp) {await expect(main).toContainText(label); await expect(main).toBeEnabled(); await main.click();},
    async confirm() {await wallet.getByRole('button', {name: 'Xác nhận'}).click(); await expect(wallet).toHaveCount(0);},
    async sign(label: string | RegExp, done: string | RegExp) {await self.press(label); await self.confirm(); await self.at(done);},
    async signTwice(done: string | RegExp) {await self.press('Lần 1 trên 2'); await self.confirm(); await self.press('Lần 2 trên 2'); await self.confirm(); await self.at(done);},
    async onward(next: string | RegExp) {await self.press('Đi tiếp'); await self.at(next);},
    async role(name: string, next: string | RegExp) {await page.getByRole('navigation', {name: 'Đổi vai trong cùng dự án'}).getByRole('link', {name}).click(); await self.at(next);},
    async example() {await center.getByRole('button', {name: EXAMPLE}).click(); await expect(center.getByText('Đã điền. Bạn sửa chữ nào cũng được.')).toBeVisible();},
    async upload() {await self.press('Đưa file lên và kiểm tra'); await expect(center.getByText('nội dung khớp hoàn toàn')).toBeVisible();},
    async token(next: string | RegExp) {await self.sign('Nhận 1.000 mUSDC', 'Ví bạn đã có token thử!'); await self.onward(next);},
    /** From the start page to a project that has started, with money from the visitor's own second role. */
    async startProject() {
      await page.goto('/'); await page.getByRole('link', {name: /^Tạo dự án/}).first().click(); await self.at('Kể về dự án của bạn');
      await self.example(); await self.press('Xem lại và tiếp tục'); await self.upload(); await self.sign('Tạo dự án', 'Két của dự án đã sẵn sàng!');
      await self.onward('Lấy token thử trước đã'); await self.sign('Nhận 1.000 mUSDC', 'Để sẵn tiền công thẩm định'); await self.signTwice('Dự án đã mở nhận vốn!'); await self.onward('Chờ mọi người góp vốn');
      await self.role('Người góp vốn', 'Nhận token thử'); await self.token('Góp vốn cho dự án');
      await center.getByRole('button', {name: 'Nhiều nhất có thể'}).click(); await self.signTwice('Cảm ơn bạn!'); await self.onward('Theo dõi dự án');
      await self.role('Người thẩm định', 'Nhận token thử'); await self.token('Đặt cọc 100 mUSDC'); await self.signTwice('Bạn đã sẵn sàng nhận việc!');
      await self.role('Chủ dự án', 'Khởi động dự án'); await self.sign('Khởi động', 'Dự án đã bắt đầu!'); await self.onward(/^Nộp bằng chứng/);
    },
    async handIn() {
      await self.example(); await self.press('Tiếp tục'); await self.upload(); await self.sign('Nộp', 'Đã khoá bằng chứng!'); await self.onward('Mời người thẩm định');
      await self.example(); await self.sign('Gửi lời mời', 'Đã gửi lời mời!'); await self.onward('Chờ kết quả thẩm định');
    },
    /** Reads the evidence, decides, and lets the example explain the decision. */
    async review(answer: RegExp, reason: RegExp, done: string | RegExp) {
      await self.role('Người thẩm định', 'Nhận lời mời'); await self.sign('Nhận việc', 'Bạn đã nhận việc!'); await self.onward('Xem bằng chứng và quyết định');
      await expect(center.getByText('Nội dung đúng với bản đã khoá')).toBeVisible();
      await self.example(); await center.getByText(answer).click(); await expect(center.getByRole('textbox', {name: 'Lý do của bạn'})).toHaveValue(reason);
      await center.getByText('Mình đã xem bằng chứng và so với lời hứa.').click(); await self.sign('Gửi quyết định', done);
    },
    async finish() {
      expect(await page.evaluate(() => (window as unknown as {clickOnly: object}).clickOnly), 'no key pressed, no wallet asked').toEqual({keys: 0, wallet: 0});
      expect(problems).toEqual([]);
    },
  };
  return self;
}

for (const width of [375, 1440]) test.describe(`by mouse only at ${width}px`, () => {
  test.use({viewport: {width, height: width === 375 ? 812 : 900}});
  test.setTimeout(120_000);
  test('refused once, accepted the second time, paid and with a badge', async ({page}) => {
    const me = await visitor(page); await me.startProject(); await me.handIn();
    await me.review(/^Chưa đạt, cần làm lại/, /8 trên 10 luống rau.*bổ sung ảnh luống 9/, 'Đã ghi quyết định: chưa đạt');
    // The creator reads exactly what the reviewer wrote, and the second example answers it.
    await me.role('Chủ dự án', /^Nộp lại bằng chứng/); await expect(me.center.getByText('Người thẩm định viết:')).toBeVisible(); await expect(me.center).toContainText('ảnh mới thấy 8 trên 10 luống rau');
    await me.handIn(); await me.review(/^Đạt, trả tiền/, /đủ 10 luống rau/, 'Đã ghi quyết định: đạt!');
    await me.onward('Nhận tiền công'); await me.sign(/Nhận 20 mUSDC/, /20 mUSDC đã về ví!/);
    await me.role('Chủ dự án', 'Nhận tiền về ví'); await me.press('Chốt cột mốc'); await me.confirm(); await me.sign('Nhận 300 mUSDC', '300 mUSDC đã về ví!');
    await me.onward('Nhận huy hiệu hoàn thành'); await me.sign('Nhận huy hiệu', 'Huy hiệu đã về ví bạn!');
    await me.finish();
  });
  test('refused twice: the project stops and the backer takes the money back', async ({page}) => {
    const me = await visitor(page); await me.startProject(); await me.handIn();
    await me.review(/^Chưa đạt, cần làm lại/, /8 trên 10 luống rau/, 'Đã ghi quyết định: chưa đạt');
    await me.role('Chủ dự án', /^Nộp lại bằng chứng/); await me.handIn();
    await me.review(/^Chưa đạt, dự án dừng và mở hoàn tiền/, /vẫn thiếu luống 10/, /Đã ghi quyết định: chưa đạt/);
    await me.role('Người góp vốn', 'Nhận lại tiền'); await me.sign('Nhận lại tiền', '300 mUSDC đã về ví!'); await me.press('Hoàn thành'); await me.at('Bạn đã nhận lại tiền');
    await me.finish();
  });
});
