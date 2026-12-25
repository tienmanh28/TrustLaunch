import {expect, test, type Page} from '@playwright/test';
import {keccak256, toBytes, type Hex} from 'viem';
import {beginner} from './beginner';
import {expectEnglish} from './english';
import {ADDRESSES, DAY, HOUR, M, person, startV2Chain, visit, type V2Chain} from './v2-chain';

/** The three beginner roles in English against the real v2 contracts, on a local chain or (V2_FORK=1) on a private fork of Sepolia. */
let chain: V2Chain;
test.use({locale: 'en-US', actionTimeout: 15_000}); test.setTimeout(process.env.V2_FORK === '1' ? 600_000 : 180_000);
test.describe.configure({mode: 'parallel'});
test.beforeAll(async () => {chain = await startV2Chain();});
test.afterAll(() => chain?.stop());
test.afterEach(async ({context}, info) => {
  if (info.status === info.expectedStatus) return;
  for (const page of context.pages()) console.log(`--- ${info.title}\n${await page.locator('main').innerText().catch(() => 'closed')}`);
});
const balance = (account: Hex) => chain.read<bigint>(ADDRESSES.usdc, 'balanceOf', [account]);
async function decide(page: Page, answer: RegExp, reason: string) {
  await page.getByRole('radio', {name: answer}).check(); await page.getByRole('textbox', {name: 'Your reason'}).fill(reason);
  for (const box of await page.locator('.bf-center input[type=checkbox]').all()) await box.check();
}

test('three people take one project from an idea to a badge, in English', async ({context}) => {
  const creator = person('english creator'), backer = person('english backer'), reviewer = person('english reviewer');
  const visitor = await visit(context, chain, {account: creator}), {page} = visitor, b = beginner(visitor, 'en');
  await page.goto('/'); await expect(page.getByRole('heading', {name: 'What would you like to do today?'})).toBeVisible(); await expectEnglish(page, '/');
  await page.getByRole('link', {name: /^Create a project/}).first().click(); await b.at('Tell us about your project');
  await page.getByLabel('Project name').fill('Weekend art class'); await page.getByLabel('What is the project about?').fill('Free art classes for children nearby.');
  const amount = page.getByLabel('Amount you need'); await page.getByLabel('What does “done” look like?').fill('All 8 classes held, with photos and a list of students.');
  // 1,000 is one thousand here and one in Vietnamese. The page asks instead of guessing, and nothing goes on.
  await amount.fill('1,000'); await b.press('Review and continue'); await expect(amount).toHaveAttribute('aria-invalid', 'true'); await expect(page.locator('main')).toContainText('1000');
  await amount.fill('60.5');
  // Switching the language half-way keeps every word and the amount.
  await page.locator('.language-toggle').first().click(); await expect(page.getByLabel('Số vốn cần')).toHaveValue('60.5'); await expect(page.getByLabel('Tên dự án')).toHaveValue('Weekend art class');
  await page.locator('.language-toggle').first().click(); await expect(amount).toHaveValue('60.5');
  await b.press('Review and continue'); const published = await b.publish(); await b.press('Check the file'); await expect(page.getByText('matches yours completely')).toBeVisible();
  await b.press('Connect your wallet'); await b.sign(/Create/, "Your project's vault is ready!");
  const id = new URL(page.url()).searchParams.get('du-an') as Hex, project = await chain.read<any>(ADDRESSES.registry, 'getProject', [id]);
  expect(JSON.stringify(project, (_, value) => typeof value === 'bigint' ? String(value) : value)).toContain(keccak256(toBytes(published.text)).slice(2));
  expect(await chain.read<bigint>(project.escrow, 'fundingGoal')).toBe(60_500_000n);
  await b.press('Continue'); await b.at('Get some test tokens first'); await b.press(/^Get/);
  await b.at('Set aside the review fees'); await expect(b.main).toContainText('Signature 1 of 2'); await b.press(); await expect(b.main).toContainText('Signature 2 of 2', {timeout: 45_000});
  visitor.rejectNext(); await b.press(); await expect(b.error).toContainText('The previous signature still counts');
  await b.signAndGoOn(/./, 'Your project is open to backers!', 'Wait for backers');

  await b.as(backer); await b.open('gop-von', id); await b.at('Get test tokens'); await b.signAndGoOn(/^Get/, 'Your wallet has test tokens!', 'Put money into a project');
  await page.getByLabel(/How much do you want/).fill('60.5'); await b.press(); await expect(b.main).toContainText('Signature 2 of 2', {timeout: 45_000});
  const before = await balance(backer); await b.signAndGoOn(/./, 'Thank you!', 'Follow the project'); expect(before - await balance(backer)).toBe(60_500_000n);
  await expect(b.money('Project vault')).toContainText('60.5');

  await b.as(reviewer); await b.open('tham-dinh'); await b.at('Get test tokens'); await b.signAndGoOn(/^Get/, 'Your wallet has test tokens!', 'Stake 100 mUSDC');
  await b.press(); await expect(b.main).toContainText('Signature 2 of 2', {timeout: 45_000}); await b.signAndGoOn(/./, "You're ready to review!", 'Wait for an invitation');

  await b.as(creator); await b.open('tao-du-an', id); await b.at('Start the project'); await b.signAndGoOn('Start', 'The project has started!', /Submit/);
  await page.getByRole('textbox', {name: 'Your evidence'}).fill('All 8 classes were held.'); await b.press('Continue'); await b.publish(); await b.press('Check the file');
  await b.signAndGoOn(/Submit/, 'Your evidence is locked in!', 'Invite a reviewer');
  await page.getByLabel(/reviewer's wallet address/).fill(reviewer); await b.signAndGoOn('Send invitation', 'Invitation sent!', 'Wait for the review result');

  await b.as(reviewer); await b.open('tham-dinh'); await b.at('Accept an invitation'); await b.signAndGoOn('Accept the review', 'You accepted the review!', 'Check the evidence and decide');
  await decide(page, /^Passed/, 'All 8 classes, with photos.'); await expectEnglish(page, 'decision');
  await b.signAndGoOn('Send decision', 'Decision recorded: passed!', 'Collect your review fee'); await b.sign('Collect 10 mUSDC', '10 mUSDC is in your wallet!');

  await b.as(creator); await b.open('tao-du-an', id); await b.at('Receive the money in your wallet'); await b.press('Finalize the milestone'); await b.signAndGoOn('Collect 60.5 mUSDC', '60.5 mUSDC is in your wallet!', 'Get your completion badge');
  await b.sign('Get the badge', 'The badge is in your wallet!'); await b.press(); await b.at('Take back unused review fees'); await b.press(); await expect(b.main).toContainText('Signature 2 of 2', {timeout: 45_000});
  await b.sign(/./, 'The money is in your wallet!'); await b.press('Finish'); await b.at('Your project is complete!'); await expectEnglish(page, 'complete');
  expect(await balance(creator)).toBe(1_000n * M + 60_500_000n - 10n * M); expect(await balance(reviewer)).toBe(910n * M);
  expect(await chain.read<bigint>(ADDRESSES.nft, 'balanceOf', [creator])).toBe(1n); expect(visitor.errors).toEqual([]);
});

test('two rejections stop the project and the backer gets the money back, in English', async ({context}) => {
  const names = {creator: person('english retry creator'), backer: person('english retry backer'), reviewer: person('english retry reviewer')};
  const promise = 'Teach all 8 classes.', info = JSON.stringify({version: 1, title: 'Weekend art class', description: 'Free classes.', milestones: [{criteria: promise}]});
  const infoUri = 'https://files.example/info-en.json', evidence = 'Six classes were held.\n', evidenceUri = 'https://files.example/evidence-en.md';
  const project = await chain.createProject(names.creator, 'retry-en', {goal: 50n, metadataURI: infoUri, metadataHash: keccak256(toBytes(info)), criteriaHash: keccak256(toBytes(promise))});
  await chain.enroll(project); await chain.fund(project, names.backer); await chain.send(names.creator, project.escrow, 'activateProject'); await chain.stake(names.reviewer);
  await chain.submit(project, 0n, keccak256(toBytes(evidence)), evidenceUri); await chain.propose(project, names.reviewer);
  const visitor = await visit(context, chain, {account: names.reviewer}), {page} = visitor, b = beginner(visitor, 'en'); visitor.files.set(infoUri, info).set(evidenceUri, evidence);
  await b.open('tham-dinh'); await b.press('Connect your wallet'); await b.at('Accept an invitation'); await b.signAndGoOn('Accept the review', 'You accepted the review!', 'Check the evidence and decide');
  await decide(page, /^Not passed, more work needed/, 'Two classes are missing.'); await b.sign('Send decision', 'Decision recorded: not passed');

  await b.as(names.creator); await b.open('tao-du-an', project.id); await b.at('Resubmit your evidence'); await expectEnglish(page, 'resubmit');
  await page.getByRole('textbox', {name: 'Your evidence'}).fill('One more class was held.'); await b.press('Continue'); await b.publish(); await b.press('Check the file'); await b.sign(/Submit/, 'Your evidence is locked in!');
  await chain.send(names.reviewer, ADDRESSES.coordinator, 'acceptReview', [await chain.propose(project, names.reviewer)]);
  await b.as(names.reviewer); await b.open('tham-dinh', project.id); await b.at('Check the evidence and decide');
  await decide(page, /^Not passed, the project stops/, 'One class is still missing.'); await b.sign('Send decision', 'Decision recorded: not passed');

  await b.as(names.backer); await b.open('gop-von', project.id); await b.at('Get your money back'); await expectEnglish(page, 'refund'); const before = await balance(names.backer);
  await b.sign('Get your money back', '50 mUSDC is in your wallet!'); expect(await balance(names.backer) - before).toBe(50n * M); expect(visitor.errors).toEqual([]);
});

test('a goal that is missed opens refunds, in English', async ({context}) => {
  const creator = person('english short creator'), backer = person('english short backer'), project = await chain.createProject(creator, 'short-en', {goal: 80n, fundingDays: 3});
  await chain.enroll(project); await chain.tokens(backer);
  const visitor = await visit(context, chain, {account: backer}), {page} = visitor, b = beginner(visitor, 'en');
  await b.open('gop-von', project.id); await b.press('Connect your wallet'); await b.at('Put money into a project'); await page.getByLabel(/How much do you want/).fill('30'); await b.press();
  await expect(b.main).toContainText('Signature 2 of 2', {timeout: 45_000}); await b.signAndGoOn(/./, 'Thank you!', 'Follow the project');
  await chain.warp(3 * DAY + HOUR); await page.reload(); await b.at('Open refunds for everyone'); await b.press();
  await expect(b.title).toHaveText(/wasn't completed|Get your money back/, {timeout: 45_000}); if (await b.title.innerText() !== 'Get your money back') await b.press('Continue');
  await b.sign('Get your money back', '30 mUSDC is in your wallet!'); expect(await balance(backer)).toBe(1_000n * M); expect(visitor.errors).toEqual([]);
});
