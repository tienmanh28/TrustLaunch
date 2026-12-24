import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createPublicClient, createTestClient, createWalletClient, http, parseAbi, type Address, type Hash} from 'viem';
import {foundry} from 'viem/chains';
import {test, expect, type Page} from '@playwright/test';

// Owned local Anvil fixture written by scripts/serve-credential-fixture.ts (via setup-credential-anvil.ts).
type Project = {projectId: Hash; escrow: Address};
type Fixture = {rpc: string; credentialNFT: Address; creator: Address; contributor: Address; caller: Address;
  projects: {completed: Project; refundable: Project}};
type Controller = {methods: string[]; account: string; chain: string};
declare global {interface Window {credentialTest: Controller}}
const issueAbi = parseAbi(['function issue(bytes32 projectId) returns (uint256 tokenId)']);
let f: Fixture, testClient: ReturnType<typeof createTestClient>, checkpoint: Hash | undefined;
test.beforeAll(() => {
  f = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../.verification/p6-credential/browser-fixture.json'), 'utf8'));
  const u = new URL(f.rpc); if (u.protocol !== 'http:' || u.hostname !== '127.0.0.1') throw new Error('Only the owned loopback Anvil fixture is allowed');
  testClient = createTestClient({chain: foundry, mode: 'anvil', transport: http(f.rpc)});
});
test.beforeEach(async () => {if (checkpoint) await testClient.revert({id: checkpoint}); checkpoint = await testClient.snapshot();});

/** Read-only injected wallet: account/chain only; any signing or permission request fails the test. */
async function wallet(page: Page, account: Address, chain = '0x7a69') {
  const requests: string[] = [];
  page.on('request', r => {const u = new URL(r.url()); if (!['127.0.0.1'].includes(u.hostname)) requests.push(r.url());});
  await page.addInitScript(({account, chain}) => {
    localStorage.setItem('trustlaunch.onboarding', 'seen');
    const control = {methods: [] as string[], account, chain}; window.credentialTest = control;
    Object.defineProperty(window, 'ethereum', {configurable: true, value: {isMetaMask: true, isConnected: () => true, on() {}, removeListener() {},
      request: async ({method}: {method: string}) => {
        control.methods.push(method);
        if (method === 'eth_chainId') return control.chain;
        if (method === 'eth_accounts') return [control.account];
        throw new Error('Credential dashboard fixture blocked wallet method ' + method);
      }}});
  }, {account, chain});
  return requests;
}
const item = (page: Page, project: Project) => page.locator('li', {has: page.locator(`a[href^="/sepolia/projects/${project.projectId}"]`)});
async function readOnly(page: Page, requests: string[]) {
  const methods = await page.evaluate(() => window.credentialTest.methods);
  expect(methods.filter(m => !['eth_chainId', 'eth_accounts'].includes(m)), 'only identity reads from the wallet').toEqual([]);
  expect(requests, 'no request leaves loopback').toEqual([]);
}

test('creator sees eligible-not-minted and a Refundable reason, read-only (block pinning is unit-tested)', async ({page}) => {
  const requests = await wallet(page, f.creator);
  await page.goto('/sepolia/dashboard');
  const own = page.getByRole('heading', {name: /Dự án của bạn \(2\)/});
  await expect(own).toBeVisible({timeout: 30_000});
  await expect(item(page, f.projects.completed).getByTestId('creator-credential-eligible')).toContainText('Đủ điều kiện, chưa mint');
  await expect(item(page, f.projects.completed).getByRole('link', {name: 'Mở dự án để mint'})).toHaveAttribute('href', `/sepolia/projects/${f.projects.completed.projectId}?from=portfolio`);
  await expect(item(page, f.projects.refundable).getByTestId('creator-credential-ineligible')).toContainText('Dự án đã kết thúc ở trạng thái hoàn tiền. Trạng thái này không thể chuyển sang hoàn tất, nên dự án không bao giờ đủ điều kiện.');
  await expect(page.getByText('✓ Credential đã cấp')).toHaveCount(0);
  await readOnly(page, requests);
});

test('after a permissionless issue() by another account, refresh shows the issued badge with on-chain scale', async ({page}, info) => {
  const requests = await wallet(page, f.creator);
  await page.goto('/sepolia/dashboard');
  await expect(item(page, f.projects.completed).getByTestId('creator-credential-eligible')).toBeVisible({timeout: 30_000});
  const signer = createWalletClient({chain: foundry, transport: http(f.rpc)});
  const hash = await signer.writeContract({account: f.caller, address: f.credentialNFT, abi: issueAbi, functionName: 'issue', args: [f.projects.completed.projectId]});
  const receipt = await createPublicClient({chain: foundry, transport: http(f.rpc)}).waitForTransactionReceipt({hash});
  expect(receipt.status).toBe('success');
  await page.getByRole('button', {name: 'Cập nhật dự án của tôi'}).click();
  const badge = item(page, f.projects.completed).getByTestId('creator-credential-issued');
  await expect(badge).toContainText('✓ Credential đã cấp', {timeout: 30_000});
  await expect(badge).toContainText(`cấp tại block ${receipt.blockNumber}`);
  await expect(badge).toContainText('milestone');
  await expect(badge).toContainText('không chứng minh chất lượng');
  await expect(item(page, f.projects.refundable).getByTestId('creator-credential-ineligible')).toBeVisible();
  await page.screenshot({path: info.outputPath('credential-dashboard-issued-390.png'), fullPage: true});
  await readOnly(page, requests);
});

test('a non-creator account gets no credential badge for projects it only backed', async ({page}) => {
  const requests = await wallet(page, f.contributor);
  await page.goto('/sepolia/dashboard');
  await expect(page.getByRole('heading', {name: /Dự án của bạn \(0\)/})).toBeVisible({timeout: 30_000});
  await expect(page.locator('[aria-label="Credential hoàn tất dự án"]')).toHaveCount(0);
  await expect(page.getByTestId('creator-credential-eligible')).toHaveCount(0);
  await readOnly(page, requests);
});

test('a wallet on another chain sees no portfolio and no credential state', async ({page}) => {
  const requests = await wallet(page, f.creator, '0x1');
  await page.goto('/sepolia/dashboard');
  await expect(page.getByRole('alert').filter({hasText: 'Ví đang ở mạng khác'})).toBeVisible({timeout: 30_000}); // header has its own network alert too
  await expect(page.getByRole('heading', {name: /Dự án của bạn/})).toHaveCount(0);
  await expect(page.locator('[aria-label="Credential hoàn tất dự án"]')).toHaveCount(0);
  await readOnly(page, requests);
});
