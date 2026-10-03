// Test production assets on a plain static SPA server. RPC reads only; no wallet.
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const snapshot = JSON.parse(fs.readFileSync(path.join(root, 'frontend/public/historical/sepolia-v1.json')));
const id = snapshot.projects[1].record.projectId;
const primary = 'https://ethereum-sepolia-rpc.publicnode.com';
const secondary = 'https://sepolia.gateway.tenderly.co';
const origin = process.env.SMOKE_ORIGIN || 'http://127.0.0.1:4300';
const assert = (value, message) => { if (!value) throw new Error(message); };
(async () => {
  const browser = await chromium.launch({headless: true, executablePath: process.env.CHROMIUM_EXECUTABLE});
  const results = [];
  try {
    for (const mode of ['live', 'primary429', 'primaryTimeout', 'offline']) {
      const context = await browser.newContext(); const page = await context.newPage();
      const requests = []; const errors = []; const violations = [];
      page.on('pageerror', error => errors.push(String(error)));
      await page.route('**/*', async route => {
        const request = route.request(); const url = request.url();
        if (/\/api\//.test(url)) { violations.push(url); return route.abort(); }
        if (url.startsWith(primary) || url.startsWith(secondary)) {
          let body;
          try {body = request.postDataJSON();} catch {}
          if (body?.method) {
            requests.push({url, method: body.method, params: body.params});
            if (!/^(eth_(chainId|blockNumber|call|estimateGas|get\w+|feeHistory|maxPriorityFeePerGas|gasPrice)|net_version|web3_clientVersion)$/.test(body.method)) {
              violations.push(body.method); return route.abort();
            }
          }
          if (mode === 'offline') return route.abort('failed');
          if (url.startsWith(primary) && mode === 'primary429') return route.fulfill({status: 429,
            headers: {'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json'}, body: '{}'});
          if (url.startsWith(primary) && mode === 'primaryTimeout') {
            await new Promise(resolve => setTimeout(resolve, 6_000));
            return route.abort('timedout').catch(() => {});
          }
        }
        return route.continue();
      });
      const began = Date.now();
      await page.goto(`${origin}/sepolia/projects`, {waitUntil: 'domcontentloaded'});
      await page.getByRole('button', {name: 'Refresh live Registry'}).waitFor();
      await page.waitForFunction(() => !Array.from(document.querySelectorAll('button')).find(b => b.textContent === 'Refresh live Registry')?.disabled, {timeout: 30_000});
      const listText = await page.locator('main').last().innerText();
      assert(listText.includes(mode === 'offline' ? 'Live Sepolia unavailable' : 'Live from Sepolia'), `${mode}: list source wrong`);
      assert(await page.getByRole('link', {name:id, exact:true}).count() === 1, `${mode}: project B missing`);
      assert(!requests.some(r => r.method === 'eth_getLogs'), `${mode}: eager logs on list`);
      const listCalls = requests.length; const listMs = Date.now() - began;
      if (mode === 'live') {
        await page.getByRole('button', {name:'Refresh live Registry'}).click();
        await page.waitForFunction(() => !Array.from(document.querySelectorAll('button')).find(b => b.textContent === 'Refresh live Registry')?.disabled);
        assert(requests.length > listCalls, 'manual refresh did not re-read live Registry');
      }
      await page.getByRole('link', {name:id, exact:true}).click();
      await page.getByRole('heading', {name:`Historical indexed snapshot through block ${snapshot.throughBlock.__bigint}`}).waitFor();
      if (mode !== 'offline') {
        await page.waitForFunction(() => Array.from(document.querySelectorAll('p')).some(p => /Live from Sepolia · block/.test(p.textContent)), {timeout: 30_000});
        assert(!requests.some(r => r.method === 'eth_getLogs'), `${mode}: eager logs on detail`);
        if (mode === 'live') {
          await page.getByRole('button', {name:'Load recent Sepolia events'}).click();
          await page.waitForFunction(() => document.body.textContent.includes('Đã đọc block'), {timeout: 30_000});
          const logCalls = requests.filter(r => r.method === 'eth_getLogs');
          assert(logCalls.length === 1, 'history should request one page');
          const filter = logCalls[0].params[0];
          assert(BigInt(filter.toBlock) - BigInt(filter.fromBlock) < 2000n, 'unbounded log range');
        }
      } else {
        await page.getByRole('alert').filter({hasText:'Live Sepolia unavailable'}).waitFor();
        const financial = ['Faucet 1,000','1. Approve','Activate','Trigger funding refund','Claim refund','Reviewer approve','Reviewer reject','Process timeout','Finalize'];
        for (const name of financial) {
          const button = page.getByRole('button', {name, exact:true});
          if (await button.count()) assert(await button.isDisabled(), `${name}: enabled offline`);
        }
        assert((await page.locator('body').innerText()).includes('Creator withdrawn: 1000 mUSDC'), 'historical state did not load offline');
      }
      // Return to list must perform a new live discovery attempt, without a redeploy.
      if (mode === 'live') {
        const before = requests.length;
        await page.getByRole('link', {name:/← Dự án/}).click();
        await page.waitForFunction(() => !Array.from(document.querySelectorAll('button')).find(b => b.textContent === 'Refresh live Registry')?.disabled);
        assert(requests.length > before, 'return to list used stale discovery');
        const idleCalls = requests.length; await page.waitForTimeout(2_000);
        assert(requests.length === idleCalls, 'unexpected automatic polling');
      }
      assert(errors.length === 0, `${mode}: page errors ${errors}`);
      assert(violations.length === 0, `${mode}: unsafe/local API request ${violations}`);
      if (mode.startsWith('primary')) {
        assert(requests.filter(r => r.url.startsWith(primary)).length === 2, 'primary retry budget exceeded');
        assert(requests.some(r => r.url.startsWith(secondary) && r.method === 'eth_chainId'), 'fallback chain not verified');
      }
      results.push({mode, status:'PASS', listMs, listCalls, totalRpcCalls:requests.length, requests, pageErrors:errors,
        localApiRequests: violations, transactionRequests:0});
      await context.close();
    }
  } finally { await browser.close(); }
  const result = {checkedAt: new Date().toISOString(), origin, artifact:'production dist on plain static server',
    chainId:11155111, snapshotBlock:snapshot.throughBlock.__bigint, results};
  fs.mkdirSync(path.join(root, 'docs/evidence/public-foundation'), {recursive:true});
  fs.writeFileSync(path.join(root, 'docs/evidence/public-foundation/browser-read-only-2026-10-03.json'), JSON.stringify(result,null,2));
  console.log(JSON.stringify({...result, results:results.map(({requests,...r})=>r)},null,2));
})().catch(error => {console.error(error);process.exitCode=1;});
