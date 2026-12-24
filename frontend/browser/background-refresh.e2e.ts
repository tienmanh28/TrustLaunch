import {expect, test} from '@playwright/test';
import {type Address, type Hex} from 'viem';
import {ADDRESSES, person, startV2Chain, visit, type V2Chain} from './v2-chain';

/**
 * What the Owner hit while signing for real: leaving the page for Notepad or MetaMask and coming back locked the
 * checkbox and the reason box until the chain had been read again. Here every RPC answer takes 5 seconds, so
 * anything that waits for the chain cannot pass the short time limits below.
 */
const SLOW = 5_000, AT_ONCE = {timeout: 700};
const creator = person('creator'), reviewer = person('reviewer'), contributor = person('contributor');
let chain: V2Chain, project: {id: Hex; escrow: Address; goal: bigint; milestones: number; creator: Address};

test.describe('coming back from another window', () => {
  test.use({actionTimeout: 15_000});
  test.setTimeout(90_000);
  test.beforeAll(async () => {
    chain = await startV2Chain();
    project = await chain.createProject(creator, 'background-refresh'); await chain.enroll(project);
    await chain.fund(project, contributor); await chain.send(creator, project.escrow, 'activateProject');
    await chain.stake(reviewer); await chain.submit(project);
    await chain.send(reviewer, ADDRESSES.coordinator, 'acceptReview', [await chain.propose(project, reviewer)]);
  });
  test.afterAll(() => chain?.stop());

  test.afterEach(async ({context}, info) => {
    if (info.status === info.expectedStatus) return;
    for (const page of context.pages()) await info.attach('what the page said', {body: await page.locator('body').innerText().catch(() => 'closed'), contentType: 'text/plain'});
  });

  test('the reviewer keeps ticking and typing at once while the chain is re-read slowly', async ({context}) => {
    const visitor = await visit(context, chain, {account: reviewer}), {page} = visitor;
    await page.goto('/sepolia/reviewer');
    await page.getByRole('button', {name: /^Kết nối (MetaMask|ví)/}).first().click();
    const card = page.getByRole('article', {name: 'Đánh giá milestone'}).first(), reason = card.getByLabel(/^Lý do quyết định/), tick = card.getByRole('checkbox');
    const approve = card.getByRole('button', {name: 'Chấp thuận bằng chứng'});
    await reason.fill('Bằng chứng đúng'); await expect(approve).toBeDisabled();

    // Where the box sits on the page must not change either: a jump puts the pointer on something else.
    const place = () => tick.evaluate(node => Math.round(node.getBoundingClientRect().top + window.scrollY));
    await tick.scrollIntoViewIfNeeded(); const before = await place();
    visitor.state.delay = SLOW;
    await visitor.switchAwayAndBack();
    for (let i = 0; i < 5; i++) {expect(await place()).toBe(before); await page.waitForTimeout(40);}
    await tick.click(AT_ONCE); await expect(tick).toBeChecked(AT_ONCE);
    await reason.pressSequentially(' tiêu chí.', AT_ONCE); await expect(reason).toHaveValue('Bằng chứng đúng tiêu chí.', AT_ONCE);
    await expect(card.getByText('Đang cập nhật, chờ vài giây')).toBeVisible();
    expect(await tick.evaluate(node => getComputedStyle(node).cursor)).not.toBe('not-allowed');

    // The confirmation opened now stays open through another round trip; only its send button waits.
    await approve.click(); const dialog = page.getByRole('dialog', {name: /Duyệt milestone/});
    await expect(dialog).toBeVisible(); await visitor.switchAwayAndBack();
    const confirm = dialog.getByRole('button', {name: 'Duyệt milestone'});
    await expect(confirm).toBeDisabled(); await expect(dialog.getByText('Đang cập nhật, chờ vài giây')).toBeVisible();
    visitor.state.delay = 0;
    await expect(confirm).toBeEnabled({timeout: 40_000}); await expect(dialog).toBeVisible();
    expect(visitor.wallet).not.toContain('eth_sendTransaction');
    await confirm.click(); await expect.poll(() => visitor.hashes.length, {timeout: 40_000}).toBe(1);
    expect((await chain.client.waitForTransactionReceipt({hash: visitor.hashes[0]})).status).toBe('success');
  });

  test('a half-typed contribution survives the same trip', async ({context}) => {
    const open = await chain.createProject(creator, 'background-refresh-fund'); await chain.enroll(open); await chain.tokens(contributor);
    const visitor = await visit(context, chain, {account: contributor}), {page} = visitor;
    await page.goto(`/sepolia/projects/${open.id}`);
    await page.getByRole('button', {name: /^Kết nối (MetaMask|ví)/}).first().click();
    await page.getByRole('button', {name: 'Đóng góp cho dự án'}).first().click();
    const amount = page.getByLabel('Số mUSDC', {exact: true}); await amount.fill('7');
    visitor.state.delay = SLOW; await visitor.switchAwayAndBack();
    await amount.press('End', AT_ONCE); await amount.pressSequentially('.5', AT_ONCE); await expect(amount).toHaveValue('7.5', AT_ONCE);
    visitor.state.delay = 0;
  });
});
