import {expect, test, type Page} from '@playwright/test';
import {keccak256, toBytes, type Address, type Hex} from 'viem';
import {ADDRESSES, DAY, HOUR, M, person, startV2Chain, visit, type V2Chain} from './v2-chain';
import {beginner} from './beginner';

/** The beginner screens of the Full DApp against the real v2 contracts on a local chain. */
let chain: V2Chain;
const evidence = 'Đã dạy đủ 8 buổi.\n', evidenceHash = keccak256(toBytes(evidence)), evidenceUri = 'https://files.example/bang-chung.md';
const promise = 'Dạy đủ 8 buổi.', info = JSON.stringify({version: 1, title: 'Lớp học vẽ', description: 'Lớp vẽ miễn phí.', milestones: [{criteria: promise}]}), infoUri = 'https://files.example/thong-tin.json';
/** Well under the 5 seconds each answer takes in the slow test; scrolling to the control is part of it. */
const AT_ONCE = {timeout: 2_000};
test.describe.configure({mode: 'parallel'});
test.use({actionTimeout: 15_000}); test.setTimeout(process.env.V2_FORK === '1' ? 480_000 : 150_000);
test.beforeAll(async () => {chain = await startV2Chain();});
test.afterAll(() => chain?.stop());
test.afterEach(async ({context}, info) => {
  if (info.status === info.expectedStatus) return;
  for (const page of context.pages()) console.log(`--- ${info.title}\n${await page.locator('main').innerText().catch(() => 'closed')}`);
});
async function decide(page: Page, answer: RegExp, reason: string) {
  await page.getByRole('radio', {name: answer}).check(); await page.getByRole('textbox', {name: /lý do/i}).fill(reason);
  for (const box of await page.locator('.bf-center input[type=checkbox]').all()) await box.check();
}
/** A project in review, for tests that start there. */
async function inReview(slug: string, names: {creator: Address; contributor: Address; reviewer: Address}) {
  const project = await chain.createProject(names.creator, slug, {goal: 50n, metadataURI: infoUri, metadataHash: keccak256(toBytes(info)), criteriaHash: keccak256(toBytes(promise))});
  await chain.enroll(project); await chain.fund(project, names.contributor); await chain.send(names.creator, project.escrow, 'activateProject');
  await chain.stake(names.reviewer); await chain.submit(project, 0n, evidenceHash, evidenceUri);
  return project;
}

test('three people take one project from an idea to a badge', async ({context}) => {
  const creator = person('life creator'), contributor = person('life contributor'), reviewer = person('life reviewer');
  const visitor = await visit(context, chain, {account: creator}), {page} = visitor, b = beginner(visitor);

  // The first screen asks one question; nothing asks the wallet for permission.
  await page.goto('/'); await expect(page.getByRole('heading', {name: 'Hôm nay bạn muốn làm gì?'})).toBeVisible();
  await page.getByRole('link', {name: /^Tạo dự án/}).first().click(); await b.at('Kể về dự án của bạn'); expect(visitor.wallet).not.toContain('eth_requestAccounts');
  await page.getByLabel('Tên dự án').fill('Lớp học vẽ cuối tuần'); await page.getByLabel('Dự án làm gì?').fill('Mở lớp vẽ miễn phí cho trẻ em trong xóm.');
  await page.getByLabel('Số vốn cần').fill('60'); await page.getByLabel('Thế nào là làm xong?').fill('Dạy đủ 8 buổi, có ảnh và danh sách học sinh.');
  await b.press('Xem lại và tiếp tục');
  // The information file must be public and identical before anything can be signed.
  await b.press('Kiểm tra file'); await expect(page.getByRole('alert')).toContainText('Chưa thấy file'); expect(visitor.hashes).toHaveLength(0);
  await b.publish(text => `${text} `); await b.press('Kiểm tra file'); await expect(page.getByRole('alert')).toContainText('khác với file của bạn'); expect(visitor.hashes).toHaveLength(0);
  const published = await b.publish(); await b.press('Kiểm tra file'); await expect(page.getByText('nội dung khớp hoàn toàn')).toBeVisible();
  await b.press('Kết nối ví');
  await b.sign(/Tạo/, 'Két của dự án đã sẵn sàng!');
  const id = new URL(page.url()).searchParams.get('du-an') as Hex, project = await chain.read(ADDRESSES.registry, 'getProject', [id]);
  expect(JSON.stringify(project, (_, value) => typeof value === 'bigint' ? String(value) : value)).toContain(keccak256(toBytes(published.text)).slice(2));
  await b.press('Đi tiếp');

  await b.at('Lấy token thử trước đã'); await b.press(/Nhận/);
  await b.at('Để sẵn tiền công thẩm định'); await expect(b.main).toContainText('Lần 1 trên 2'); await b.press();
  await expect(b.main).toContainText('Lần 2 trên 2', {timeout: 30_000});
  visitor.rejectNext(); await b.press(); await expect(b.error).toContainText('Lần ký trước vẫn có hiệu lực');
  await page.reload(); await expect(b.main).toContainText('Lần 2 trên 2', {timeout: 30_000}); // signing again continues from the second one
  await b.signAndGoOn(/./, 'Dự án đã mở nhận vốn!', 'Chờ mọi người góp vốn');

  await b.as(contributor); await b.open('gop-von', id); await b.at('Nhận token thử'); await b.signAndGoOn(/Nhận/, 'Ví bạn đã có token thử!', 'Góp vốn cho dự án');
  await page.getByLabel(/Bạn muốn góp/).fill('60'); await expect(b.main).toContainText('Lần 1 trên 2'); await b.press();
  await expect(b.main).toContainText('Lần 2 trên 2', {timeout: 30_000}); await b.signAndGoOn(/./, 'Cảm ơn bạn!', 'Theo dõi dự án');
  await expect(b.money('Két dự án')).toContainText('60');

  await b.as(reviewer); await b.open('tham-dinh'); await b.at('Nhận token thử'); await b.signAndGoOn(/Nhận/, 'Ví bạn đã có token thử!', 'Đặt cọc 100 mUSDC');
  await b.press(); await expect(b.main).toContainText('Lần 2 trên 2', {timeout: 30_000}); await b.signAndGoOn(/./, 'Bạn đã sẵn sàng nhận việc!', 'Chờ lời mời');

  // Another device, another wallet: the page finds the right step from the chain and says which wallet it needs.
  await b.open('tao-du-an', id); await b.at(/^Bước này cần ví chủ dự án 0x/); await b.as(creator); await b.at('Khởi động dự án');
  await b.signAndGoOn('Khởi động', 'Dự án đã bắt đầu!', /Nộp bằng chứng/);
  await page.locator('.bf-center input[type=file]').setInputFiles({name: 'bang-chung.md', mimeType: 'text/markdown', buffer: Buffer.from(evidence)});
  await b.press('Tiếp tục'); expect((await b.publish()).text).toBe(evidence); await b.press('Kiểm tra file');
  await b.signAndGoOn(/Nộp/, 'Đã khoá bằng chứng!', 'Mời người thẩm định');
  await page.getByLabel(/ví người thẩm định/).fill(reviewer); await b.signAndGoOn('Gửi lời mời', 'Đã gửi lời mời!', 'Chờ kết quả thẩm định');

  await b.as(reviewer); await b.open('tham-dinh'); await b.at('Nhận lời mời'); await b.signAndGoOn('Nhận việc', 'Bạn đã nhận việc!', 'Xem bằng chứng và quyết định');
  await decide(page, /^Đạt/, 'Đủ 8 buổi, có ảnh.');
  await b.signAndGoOn('Gửi quyết định', 'Đã ghi quyết định: đạt!', 'Nhận tiền công'); await b.sign('Nhận 10 mUSDC', '10 mUSDC đã về ví!');

  await b.as(creator); await b.open('tao-du-an', id); await b.at('Nhận tiền về ví'); await b.press('Chốt cột mốc'); await b.signAndGoOn('Nhận 60 mUSDC', '60 mUSDC đã về ví!', 'Nhận huy hiệu hoàn thành');
  await b.sign('Nhận huy hiệu', 'Huy hiệu đã về ví bạn!'); await b.press(); await b.at('Lấy lại tiền công chưa dùng'); await b.press(); await expect(b.main).toContainText('Lần 2 trên 2', {timeout: 30_000});
  await b.sign(/./, 'Tiền đã về ví!'); await b.press('Hoàn thành'); await b.at('Dự án đã hoàn tất trọn vẹn!');

  expect(await chain.read<bigint>(ADDRESSES.usdc, 'balanceOf', [creator])).toBe(1_050n * M);
  expect(await chain.read<bigint>(ADDRESSES.usdc, 'balanceOf', [reviewer])).toBe(910n * M);
  expect(await chain.read<bigint>(ADDRESSES.nft, 'balanceOf', [creator])).toBe(1n);
  expect(visitor.errors).toEqual([]);
});

test('a rejected milestone can be handed in once more, and is lost when it fails again', async ({context}) => {
  const names = {creator: person('retry creator'), contributor: person('retry contributor'), reviewer: person('retry reviewer')};
  const project = await inReview('retry', names); await chain.propose(project, names.reviewer);
  const visitor = await visit(context, chain, {account: names.reviewer}), {page} = visitor, b = beginner(visitor); visitor.files.set(evidenceUri, evidence);
  await b.open('tham-dinh'); await b.press('Kết nối ví'); await b.at('Nhận lời mời'); await b.signAndGoOn('Nhận việc', 'Bạn đã nhận việc!', 'Xem bằng chứng và quyết định');
  await decide(page, /^Chưa đạt/, 'Thiếu ảnh.'); await b.signAndGoOn('Gửi quyết định', 'Đã ghi quyết định: chưa đạt', 'Nhận tiền công');

  await b.as(names.creator); await b.open('tao-du-an', project.id); await b.at(/^Nộp (lại )?bằng chứng/); await expect(page.locator('main')).toContainText('lần');
  await page.getByRole('textbox', {name: /Bằng chứng/}).fill('Đã bổ sung ảnh của 8 buổi học.'); await b.press('Tiếp tục'); await b.publish(); await b.press('Kiểm tra file');
  visitor.rejectNext(); await b.press(/Nộp/); await expect(b.error).toBeVisible(); expect(await chain.read<any>(project.escrow, 'currentMilestoneId')).toBe(0n); // nothing was sent
  await b.signAndGoOn(/Nộp/, 'Đã khoá bằng chứng!', 'Mời người thẩm định');
  await chain.send(names.reviewer, ADDRESSES.coordinator, 'acceptReview', [await chain.propose(project, names.reviewer)]);
  await b.as(names.reviewer); await b.open('tham-dinh', project.id); await b.at('Xem bằng chứng và quyết định'); await decide(page, /^Chưa đạt/, 'Vẫn thiếu ảnh.'); await b.sign('Gửi quyết định', 'Đã ghi quyết định: chưa đạt');

  await b.as(names.contributor); await b.open('gop-von', project.id); await b.at('Nhận lại tiền'); const before = await chain.read<bigint>(ADDRESSES.usdc, 'balanceOf', [names.contributor]);
  await b.sign('Nhận lại tiền', '50 mUSDC đã về ví!'); expect(await chain.read<bigint>(ADDRESSES.usdc, 'balanceOf', [names.contributor]) - before).toBe(50n * M);
  expect(visitor.errors).toEqual([]);
});

test('money comes back when the goal is missed, and nobody can pay into a project that is not open', async ({context}) => {
  const creator = person('short creator'), contributor = person('short contributor'), project = await chain.createProject(creator, 'short', {goal: 80n, fundingDays: 3});
  await chain.tokens(contributor);
  const visitor = await visit(context, chain, {account: contributor}), {page} = visitor, b = beginner(visitor);
  await b.open('gop-von', project.id); await b.press('Kết nối ví'); await b.at('Dự án chưa mở nhận vốn'); await expect(b.main).toHaveCount(0);
  await chain.enroll(project); await page.reload(); await b.at('Góp vốn cho dự án');
  await page.getByLabel(/Bạn muốn góp/).fill('30'); await b.press(); await expect(b.main).toContainText('Lần 2 trên 2', {timeout: 15_000}); await b.signAndGoOn(/./, 'Cảm ơn bạn!', 'Theo dõi dự án');
  await chain.warp(3 * DAY + HOUR); await page.reload(); await b.at('Mở hoàn tiền cho mọi người');
  await b.press(); await expect(b.title).toHaveText(/Dự án không hoàn thành|Nhận lại tiền/, {timeout: 15_000}); if (await b.title.innerText() !== 'Nhận lại tiền') await b.press('Đi tiếp');
  await b.sign('Nhận lại tiền', '30 mUSDC đã về ví!'); await b.press('Hoàn thành'); await b.at('Bạn đã nhận lại tiền');
  expect(await chain.read<bigint>(ADDRESSES.usdc, 'balanceOf', [contributor])).toBe(1_000n * M); expect(visitor.errors).toEqual([]);
});

test('a reviewer who misses the deadline is told what it cost; a creator who misses one loses the project', async ({context}) => {
  const names = {creator: person('late creator'), contributor: person('late contributor'), reviewer: person('late reviewer')};
  const project = await inReview('late', names); await chain.send(names.reviewer, ADDRESSES.coordinator, 'acceptReview', [await chain.propose(project, names.reviewer)]);
  const second = await chain.createProject(names.creator, 'late-evidence', {goal: 40n}); await chain.enroll(second); await chain.fund(second, names.contributor); await chain.send(names.creator, second.escrow, 'activateProject');
  await chain.warp(2 * DAY + HOUR);
  const visitor = await visit(context, chain, {account: names.reviewer}), {page} = visitor, b = beginner(visitor);
  await b.open('tham-dinh', project.id); await b.press('Kết nối ví'); await b.at('Bạn đã trễ hạn trả lời'); await expect(page.locator('main')).toContainText('10 mUSDC');
  await b.sign('Mở khoá tiền cọc', 'Đã ghi nhận trễ hạn'); await expect(b.money('Tiền cọc')).toContainText('90');

  await chain.warp(20 * DAY); await b.as(names.contributor); await b.open('gop-von', second.id); await b.at('Dự án bị quá hạn'); await b.press('Ghi nhận quá hạn');
  await expect(b.title).toHaveText(/Dự án không hoàn thành|Nhận lại tiền/, {timeout: 15_000}); if (await b.title.innerText() !== 'Nhận lại tiền') await b.press('Đi tiếp');
  await b.sign('Nhận lại tiền', '40 mUSDC đã về ví!'); expect(visitor.errors).toEqual([]);
});

test('typing goes on while a slow provider is read again, and an outage never hides the last numbers', async ({context}) => {
  const names = {creator: person('slow creator'), contributor: person('slow contributor'), reviewer: person('slow reviewer')};
  const project = await inReview('slow', names); await chain.send(names.reviewer, ADDRESSES.coordinator, 'acceptReview', [await chain.propose(project, names.reviewer)]);
  const visitor = await visit(context, chain, {account: names.reviewer}), {page} = visitor, b = beginner(visitor); visitor.files.set(evidenceUri, evidence);
  await b.open('tham-dinh', project.id); await b.press('Kết nối ví'); await b.at('Xem bằng chứng và quyết định');
  // Without the promise there is nothing to compare with, and the page says so instead of only greying the choice out.
  await expect(page.locator('main')).toContainText('Bạn chưa thể chọn Đạt'); await expect(page.getByRole('radio', {name: /^Đạt/})).toBeDisabled();
  visitor.files.set(infoUri, info); await page.getByRole('button', {name: 'Tải lại lời hứa'}).click(); await expect(page.locator('main')).toContainText(promise);
  const reason = page.getByRole('textbox', {name: /lý do/i}); await reason.fill('Đủ');
  visitor.state.delay = 5_000; await visitor.switchAwayAndBack();
  await reason.pressSequentially(' tám buổi.', AT_ONCE); await page.getByRole('radio', {name: /^Đạt/}).check(AT_ONCE);
  for (const box of await page.locator('.bf-center input[type=checkbox]').all()) await box.check(AT_ONCE);
  await expect(reason).toHaveValue('Đủ tám buổi.'); await expect(page.locator('#bf-send-note')).toContainText('Đang cập nhật');
  visitor.state.delay = 0; await expect(b.main).toBeEnabled({timeout: 30_000}); visitor.state.down = true; await visitor.switchAwayAndBack();
  await expect(page.locator('.bf-warn')).toContainText('Chưa cập nhật được số liệu mới', {timeout: 30_000}); await expect(reason).toHaveValue('Đủ tám buổi.'); await expect(b.money('Tiền cọc')).toContainText('100');
  expect(visitor.errors).toEqual([]);
});

test('a button that can be pressed does something, even while a slow provider still lists the projects of a wallet that just connected', async ({context}) => {
  const visitor = await visit(context, chain, {account: person('eager creator')}), {page} = visitor, b = beginner(visitor);
  await b.open('tao-du-an'); await page.getByLabel('Tên dự án').fill('Vườn rau trường học'); await page.getByLabel('Dự án làm gì?').fill('Trồng rau sạch cho bếp ăn của trường.');
  await page.getByLabel('Số vốn cần').fill('40'); await page.getByLabel('Thế nào là làm xong?').fill('Có vườn rau và ảnh thu hoạch.');
  await b.press('Xem lại và tiếp tục'); await b.publish(); await b.press('Kiểm tra file'); await expect(page.getByText('nội dung khớp hoàn toàn')).toBeVisible();
  visitor.state.delay = 700; await b.press('Kết nối ví'); await b.press(/Tạo dự án/);
  await expect(b.main).toBeDisabled(AT_ONCE); visitor.state.delay = 0; await b.at('Két của dự án đã sẵn sàng!');
});
