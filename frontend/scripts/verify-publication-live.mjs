import {chromium} from '@playwright/test';
import {writeFile, mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const origin = process.argv[2] ?? 'http://127.0.0.1:4328', evidence = resolve(process.argv[3] ?? '../.verification/publication-live');
const parsed = new URL(origin);
if (!(parsed.origin === 'http://127.0.0.1:4328' || parsed.protocol === 'https:' && /^(?:[a-z0-9-]+\.)?trustlaunch\.pages\.dev$/.test(parsed.hostname))) throw new Error('Unexpected verification origin');
await mkdir(evidence, {recursive: true});
const browser = await chromium.launch({headless: true}), page = await browser.newPage({locale: 'vi-VN', viewport: {width: 1440, height: 1000}});
const reads = new Set(['eth_chainId', 'eth_blockNumber', 'eth_call', 'eth_getCode', 'eth_getBlockByNumber', 'eth_getBalance', 'eth_getLogs']);
const errors = [], writes = [], rpc = [];
page.on('pageerror', error => errors.push(error.message));
page.on('request', request => {
  if (request.method() !== 'POST') return;
  try {const data = request.postDataJSON(); for (const item of Array.isArray(data) ? data : [data]) {
    if (!reads.has(item.method)) writes.push(item.method ?? 'unknown'); else rpc.push(item.method);
  }} catch {writes.push('non-JSON POST');}
});
await page.addInitScript(() => {const methods = []; Object.assign(window, {liveWalletRequests: methods}); Object.defineProperty(window, 'ethereum',
  {value: {isMetaMask: true, request: async ({method}) => {methods.push(method); throw new Error('Wallet must not be used by live read verification');}}, configurable: true});});
try {
  await page.goto(origin + '/credentials');
  await page.getByRole('button', {name: 'Xác minh credential', exact: true}).click();
  await page.getByTestId('credential-issued').waitFor({timeout: 90_000});
  const result = page.getByRole('region', {name: 'Verified credential result'}), text = await result.innerText();
  if (!text.includes('73002107174169453473529278073254802841711812705507562918153895292408102874636')
    || !text.includes('TrustLaunch Project Completion') || !text.includes('Snapshot finalized #')) throw new Error('D2 credential/metadata/finality not rendered');
  const walletRequests = await page.evaluate(() => window.liveWalletRequests);
  if (errors.length || writes.length || walletRequests.length) throw new Error('Read-only browser invariant failed');
  await page.screenshot({path: resolve(evidence, 'credential-live.png'), fullPage: true});
  await writeFile(resolve(evidence, 'credential-live.json'), JSON.stringify({status: 'PASS', recordedAt: new Date().toISOString(), origin,
    route: '/credentials', onchainRead: true, renderedSnapshot: text, rpcReads: rpc, pageErrors: errors, writes, walletRequests}, null, 2) + '\n');
  console.log('PASS: real finalized D2 CredentialNFT, issuer/bytecode checks and inline metadata rendered; zero wallet/signing requests.');
} catch (error) {
  await writeFile(resolve(evidence, 'credential-live-failure.json'), JSON.stringify({status: 'FAIL', recordedAt: new Date().toISOString(), origin,
    error: String(error), body: await page.locator('main').innerText(), pageErrors: errors, writes}, null, 2) + '\n');
  throw error;
} finally {await browser.close();}
