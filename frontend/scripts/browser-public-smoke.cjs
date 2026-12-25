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
      const context = await browser.newContext({locale: 'vi-VN'}); const page = await context.newPage();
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
      await page.goto(`${origin}/sepolia/projects?registry=v1`, {waitUntil: 'domcontentloaded'});
      await page.getByRole('button', {name: 'Cập nhật dự án'}).waitFor();
      await page.waitForFunction(() => !Array.from(document.querySelectorAll('button')).find(b => b.textContent === 'Cập nhật dự án')?.disabled, {timeout: 30_000});
      const listText = await page.locator('main').last().innerText();
      assert(listText.includes(mode === 'offline' ? 'Chưa đọc trực tiếp được Sepolia' : 'Đọc trực tiếp từ Sepolia'), `${mode}: list source wrong`);
      assert(await page.getByRole('link', {name:id, exact:true}).count() === 1, `${mode}: project B missing`);
      assert(!requests.some(r => r.method === 'eth_getLogs'), `${mode}: eager logs on list`);
      const listCalls = requests.length; const listMs = Date.now() - began;
      if (mode === 'live') {
        await page.getByRole('button', {name:'Cập nhật dự án'}).click();
        await page.waitForFunction(() => !Array.from(document.querySelectorAll('button')).find(b => b.textContent === 'Cập nhật dự án')?.disabled);
        assert(requests.length > listCalls, 'manual refresh did not re-read live Registry');
      }
      const detailBegan = Date.now(); const beforeDetailCalls = requests.length;
      await page.getByRole('link', {name:id, exact:true}).click();
      await page.getByRole('heading', {name:`Bản lưu lịch sử đến block ${snapshot.throughBlock.__bigint}`}).waitFor();
      let detailMs; let detailCalls; let historyMs; let historyCalls = 0; let reloadMs; let reloadCalls;
      if (mode !== 'offline') {
        await page.waitForFunction(() => Array.from(document.querySelectorAll('p')).some(p => /Đọc trực tiếp từ Sepolia · block/.test(p.textContent)), {timeout: 30_000});
        await page.getByText('Đọc trực tiếp từ Sepolia · đã xác minh trong Registry', {exact:true}).waitFor();
        detailMs = Date.now() - detailBegan; detailCalls = requests.length - beforeDetailCalls;
        assert(!requests.some(r => r.method === 'eth_getLogs'), `${mode}: eager logs on detail`);
        if (mode === 'live') {
          const historyBegan = Date.now(); const beforeHistoryCalls = requests.length;
          await page.getByRole('button', {name:'Tải sự kiện Sepolia gần đây'}).click();
          await page.waitForFunction(() => document.body.textContent.includes('Đã đọc block'), {timeout: 30_000});
          historyMs = Date.now() - historyBegan; historyCalls = requests.length - beforeHistoryCalls;
          const logCalls = requests.filter(r => r.method === 'eth_getLogs');
          assert(logCalls.length === 1, 'history should request one page');
          const filter = logCalls[0].params[0];
          assert(BigInt(filter.toBlock) - BigInt(filter.fromBlock) < 2000n, 'unbounded log range');
        }
      } else {
        await page.getByRole('alert').filter({hasText:'Không đọc được dữ liệu từ máy chủ RPC'}).waitFor();
        const financial = ['Nhận 1.000 mUSDC thử','1. Cấp quyền token','Kích hoạt dự án','Mở hoàn tiền gọi vốn','Nhận hoàn tiền','Reviewer duyệt','Reviewer từ chối','Xử lý quá hạn','Chốt milestone'];
        for (const name of financial) {
          const button = page.getByRole('button', {name, exact:true});
          if (await button.count()) assert(await button.isDisabled(), `${name}: enabled offline`);
        }
        assert((await page.locator('body').innerText()).includes('Creator đã rút: 1.000 mUSDC'), 'historical state did not load offline');
        detailMs = Date.now() - detailBegan; detailCalls = requests.length - beforeDetailCalls;
      }
      // Return to list must perform a new live discovery attempt, without a redeploy.
      if (mode === 'live') {
        const reloadBegan = Date.now(); const beforeReloadCalls = requests.length;
        const beforeReloadLogs = requests.filter(r => r.method === 'eth_getLogs').length;
        await page.reload({waitUntil:'domcontentloaded'});
        await page.getByText('Đọc trực tiếp từ Sepolia · đã xác minh trong Registry', {exact:true}).waitFor();
        await page.waitForFunction(() => Array.from(document.querySelectorAll('p')).some(p => /Đọc trực tiếp từ Sepolia · block/.test(p.textContent)), {timeout:30_000});
        reloadMs = Date.now() - reloadBegan; reloadCalls = requests.length - beforeReloadCalls;
        assert(requests.filter(r => r.method === 'eth_getLogs').length === beforeReloadLogs, 'eager history after reload');
        assert((await page.locator('body').innerText()).toLowerCase().includes(snapshot.projects[1].record.escrow.toLowerCase()), 'wrong escrow after direct-link reload');
        const before = requests.length;
        await page.getByRole('link', {name:/← Dự án/}).click();
        await page.waitForURL(`${origin}/sepolia/projects`);
        await page.getByRole('heading', {name:'Dự án Sepolia từ Registry', exact:true}).waitFor();
        await page.getByRole('button', {name:'Cập nhật dự án'}).waitFor();
        await page.waitForFunction(() => {
          const button = Array.from(document.querySelectorAll('button')).find(b => b.textContent === 'Cập nhật dự án');
          return button && !button.disabled;
        });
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
      results.push({mode, status:'PASS', listMs, listCalls, detailMs, detailCalls, historyMs, historyCalls, reloadMs, reloadCalls, totalRpcCalls:requests.length, requests, pageErrors:errors,
        localApiRequests: violations, transactionRequests:0});
      await context.close();
    }
  } finally { await browser.close(); }
  const result = {checkedAt: new Date().toISOString(), origin, artifact:'production dist on plain static server',
    chainId:11155111, snapshotBlock:snapshot.throughBlock.__bigint, results};
  fs.mkdirSync(path.join(root, 'docs/evidence/public-foundation'), {recursive:true});
  const evidencePath = process.env.SMOKE_EVIDENCE_PATH || path.join(root, `docs/evidence/public-foundation/browser-read-only-${result.checkedAt.slice(0,10)}.json`);
  fs.writeFileSync(evidencePath, JSON.stringify(result,null,2));
  console.log(JSON.stringify({...result, results:results.map(({requests,...r})=>r)},null,2));
})().catch(error => {console.error(error);process.exitCode=1;});
