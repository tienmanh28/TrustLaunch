import {expect, test} from '@playwright/test';
import {keccak256, toBytes, type Address, type Hex} from 'viem';
import {beginner} from './beginner';
import {expectEnglish, openEverything} from './english';
import {offlineRoute} from './rpc-fixture';
import {ADDRESSES, DAY, HOUR, person, startV2Chain, visit, type V2Chain} from './v2-chain';

/** The Full DApp for somebody who reads only English: every route, and every stage of a v2 project for the wallet that has to act. */
test.use({locale: 'en-US'});
test.describe.configure({mode: 'parallel'});
const routes = ['/', '/about', '/bat-dau', '/bat-dau/tao-du-an', '/bat-dau/gop-von', '/bat-dau/tham-dinh', '/research', '/research/openai', '/research/golden-gate', '/research/vinhomes', '/lab', '/explore', '/projects/opentrace', '/create', '/dashboard',
  '/founder/projects/opentrace', '/demo/journey', '/activity', '/sepolia', '/sepolia/projects', '/sepolia/projects/0xb99ca97d29de9f6bcff8096d4022536d88f58c47b9e503f5c1bd862e28977435?registry=legacy', '/sepolia/reviewer', '/sepolia/dashboard', '/sepolia/create', '/sepolia/evidence', '/404'];
for (const advanced of [false, true]) for (const part of [0, 1]) {
  test(`no Vietnamese on any route, ${advanced ? 'expert' : 'beginner'} view, part ${part + 1} of 2`, async ({context, page}) => {
    await context.route('**/*', offlineRoute); const left: string[] = [];
    await context.addInitScript(advanced => {localStorage.setItem('trustlaunch.presentation', advanced ? 'advanced' : 'guided'); localStorage.setItem('trustlaunch.onboarding', 'seen');}, advanced);
    for (const path of routes.filter((_, index) => index % 2 === part)) {
      await page.goto(path); await expect(page.locator('main h1').first(), path).toBeVisible();
      await openEverything(page, async () => {try {await expectEnglish(page, path);} catch (error) {left.push((error as Error).message);}});
    }
    expect([...new Set(left)].join('\n')).toBe('');
  });
}

test.describe('stages of a project', () => {
  let chain: V2Chain;
  test.beforeAll(async () => {chain = await startV2Chain();});
  test.afterAll(() => chain?.stop());
  const promise = 'Teach all 8 classes.', info = JSON.stringify({version: 1, title: 'Weekend art class', description: 'Free classes for the neighbourhood.', milestones: [{criteria: promise}]});
  const evidence = 'All 8 classes were held.\n', infoUri = 'https://files.example/info.json', evidenceUri = 'https://files.example/evidence.md';
  for (const advanced of [false, true]) test(`no Vietnamese at any stage, ${advanced ? 'expert' : 'beginner'} view`, async ({context}) => {
    const tag = advanced ? 'expert' : 'beginner', creator = person(`${tag} en creator`), backer = person(`${tag} en backer`), reviewer = person(`${tag} en reviewer`), left: string[] = [];
    const visitor = await visit(context, chain, {account: creator, advanced}), {page} = visitor; visitor.files.set(infoUri, info).set(evidenceUri, evidence);
    const project = await chain.createProject(creator, `${tag}-en`, {goal: 50n, metadataURI: infoUri, metadataHash: keccak256(toBytes(info)), criteriaHash: keccak256(toBytes(promise))});
    const hash = keccak256(toBytes(evidence)) as Hex, roles: [string, Address, string][] = [['creator', creator, 'tao-du-an'], ['backer', backer, 'gop-von'], ['reviewer', reviewer, 'tham-dinh']];
    const look = async (stage: string, only = roles) => {
      for (const [role, account, flow] of only) for (const path of advanced ? [`/sepolia/projects/${project.id}`, ...role === 'reviewer' ? ['/sepolia/reviewer'] : ['/sepolia/dashboard']] : [`/bat-dau/${flow}?du-an=${project.id}`]) {
        await visitor.use(account); await page.goto(path); await expect(page.locator('main h1').first()).toBeVisible();
        if (advanced) await page.waitForLoadState('networkidle'); else await expect(page.locator('.bf-center h2').first()).toBeVisible();
        const scan = async () => {try {await expectEnglish(page, `${stage}, ${role}, ${path.split('?')[0].slice(0, 24)}`);} catch (error) {left.push((error as Error).message);}};
        await (advanced ? openEverything(page, scan) : page.evaluate(() => {for (const details of document.querySelectorAll('details')) details.open = true;}).then(scan));
      }
    };
    // Once a wallet has agreed, every later page of this visit reads the account without asking again.
    await page.goto(`/bat-dau/tao-du-an?du-an=${project.id}`); await beginner(visitor).press();
    await look('no review budget yet', roles.slice(0, 2)); await chain.enroll(project);
    await look('open for backing'); await chain.fund(project, backer);
    await look('funded', roles.slice(0, 2)); await chain.send(creator, project.escrow, 'activateProject');
    await look('evidence due', roles.slice(0, 2)); await chain.submit(project, 0n, hash, evidenceUri); await chain.stake(reviewer);
    await look('evidence handed in', roles.slice(0, 1)); const first = await chain.propose(project, reviewer);
    await look('invited'); await chain.send(reviewer, ADDRESSES.coordinator, 'acceptReview', [first]);
    await look('in review'); await chain.warp(2 * DAY + HOUR);
    await look('reviewer missed the deadline');
    expect([...new Set(left)].join('\n')).toBe(''); expect(visitor.errors).toEqual([]);
  });
});
