// Read-only QA against a locally served production build. No provider or blockchain writes.
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const origin = process.env.SMOKE_ORIGIN || 'http://127.0.0.1:4312';
const out = process.env.R1_EVIDENCE_DIR || '/tmp/trustlaunch-r1-browser';
const keys = ['trustlaunch_projects', 'trustlaunch_votes', 'trustlaunch_refunds', 'trustlaunch_activities', 'trustlaunch_wallet'];
const walletFixture = {isConnected: true, address: '0x19D4e2b82C317187c3e5C0b784E07b87e24820A7',
  network: 'Sepolia', isCorrectNetwork: true, balanceUSDC: 5000, balanceETH: 0.45};
fs.mkdirSync(out, {recursive: true});
(async () => {
  const browser = await chromium.launch(process.env.QA_CHROMIUM_EXECUTABLE ? {executablePath: process.env.QA_CHROMIUM_EXECUTABLE} : {}), results = [], unexpected = [], sends = [];
  try {
    // Seed only before fault injection, through captured native methods; never clear a user profile.
    async function context(fixture = {}) {
      const c = await browser.newContext({locale: 'vi-VN', viewport: {width: 390, height: 844}, hasTouch: true});
      await c.route('**/*', r => {
        let method = ''; try {method = JSON.parse(r.request().postData() || '{}').method || '';} catch {}
        if (/^(eth_send|wallet_send)/.test(method)) sends.push(method);
        return new URL(r.request().url()).origin === origin ? r.continue() : r.abort();
      });
      await c.addInitScript(({fixture, keys}) => {
        const store = window.localStorage, get = Storage.prototype.getItem, set = Storage.prototype.setItem;
        if (fixture.key && fixture.raw !== undefined && get.call(store, fixture.key) === null) set.call(store, fixture.key, fixture.raw);
        set.call(store, 'trustlaunch-theme', fixture.theme || 'light');
        window.__r1 = {writes: [], deletes: [], clears: 0};
        window.__r1Raw = key => get.call(store, key);
        window.__r1Seed = (key, raw) => set.call(store, key, raw);
        const remove = Storage.prototype.removeItem, clear = Storage.prototype.clear;
        Storage.prototype.setItem = function(key, value) {
          if (this === store && keys.includes(key)) {
            window.__r1.writes.push(key);
            if (window.__r1Quota === key) throw new DOMException('Audit quota fixture', 'QuotaExceededError');
          }
          return set.call(this, key, value);
        };
        Storage.prototype.removeItem = function(key) {
          if (this === store) window.__r1.deletes.push(key);
          return remove.call(this, key);
        };
        Storage.prototype.clear = function() {
          if (this === store) window.__r1.clears++;
          return clear.call(this);
        };
        if (fixture.denied === 'getter') Object.defineProperty(window, 'localStorage', {
          get() {throw new DOMException('Audit storage fixture', 'SecurityError');}, configurable: true,
        });
        if (fixture.denied === 'read') Storage.prototype.getItem = function(key) {
          if (this === store) throw new DOMException('Audit storage fixture', 'SecurityError');
          return get.call(this, key);
        };
      }, {fixture, keys});
      return c;
    }
    function observe(p) {p.on('pageerror', e => unexpected.push(e.message));}
    async function availability(p) {
      for (const [route, title] of [['/', 'Hôm nay bạn muốn làm gì?'], ['/about', 'Gọi vốn từng bước.'], ['/research', 'Nghiên cứu kinh doanh'], ['/sepolia/projects', 'Khám phá dự án']]) {
        await p.goto(origin + route); await p.getByRole('heading', {level: 1}).filter({hasText: title}).waitFor();
        assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        assert.equal(await p.getByText('Unexpected Application Error!', {exact: true}).count(), 0);
        const activity = await p.evaluate(() => window.__r1);
        assert.equal(activity.clears, 0); assert.deepEqual(activity.deletes, []);
      }
    }
    for (const denied of ['getter', 'read']) {
      const c = await context({denied}), p = await c.newPage(); observe(p); await availability(p);
      assert(await p.getByRole('status', {name: 'Lưu dữ liệu mô phỏng'}).isVisible());
      assert.deepEqual(await p.evaluate(() => window.__r1.writes), []);
      results.push({scenario: denied,homeResearchSepolia: true, writes: 0}); await c.close();
    }
    for (const key of keys) for (const raw of ['null', '{']) {
      const c = await context({key, raw}), p = await c.newPage(); observe(p); await availability(p);
      assert.equal(await p.evaluate(k => window.__r1Raw(k), key), raw);
      assert.equal(await p.evaluate(k => window.__r1.writes.filter(v => v === k).length, key), 0);
      await p.reload(); await p.getByRole('heading', {name: 'Khám phá dự án', exact: true}).waitFor();
      assert.equal(await p.evaluate(k => window.__r1Raw(k), key), raw);
      assert.equal(await p.evaluate(k => window.__r1.writes.filter(v => v === k).length, key), 0);
      results.push({scenario: 'invalid-raw', key, rawPreserved: true, writes: 0, reload: true}); await c.close();
    }
    // Capture a valid application-generated project dataset, then corrupt a nested entry in a fresh context.
    let c = await context(), p = await c.newPage(); observe(p); await p.goto(origin + '/about'); await p.getByRole('heading', {level: 1}).waitFor();
    const nested = await p.evaluate(() => {const v = JSON.parse(window.__r1Raw('trustlaunch_projects')); v[0].milestones[0].proof.deliverables = [null]; return JSON.stringify(v);});
    await c.close();
    for (const raw of [nested, JSON.stringify({...walletFixture, schemaVersion: 2})]) {
      const key = raw === nested ? 'trustlaunch_projects' : 'trustlaunch_wallet';
      c = await context({key, raw}); p = await c.newPage(); observe(p); await availability(p);
      assert.equal(await p.evaluate(k => window.__r1Raw(k), key), raw);
      assert.equal(await p.evaluate(k => window.__r1.writes.filter(v => v === k).length, key), 0);
      await p.screenshot({path: path.join(out, key + '-preserved-390.png')});
      results.push({scenario: raw === nested ? 'nested-invalid' : 'unknown-schema', rawPreserved: true}); await c.close();
    }
    async function faucet(p) {
      if (!await p.getByRole('region', {name: 'Thông tin ví demo'}).count()) await p.locator('button.topbar-wallet').click();
      await p.getByRole('button', {name: 'Nhận 1.000 Mock USDC (Faucet)', exact: true}).click();
    }
    c = await context(); p = await c.newPage(); observe(p); await p.goto(origin + '/about'); await p.getByRole('heading', {level: 1}).waitFor();
    const beforeQuota = await p.evaluate(() => window.__r1Raw('trustlaunch_wallet'));
    await p.evaluate(() => {window.__r1.writes = []; window.__r1Quota = 'trustlaunch_wallet';});
    await faucet(p); await faucet(p);
    assert((await p.getByRole('region', {name: 'Thông tin ví demo'}).innerText()).includes('7.000'));
    assert.equal(await p.evaluate(() => window.__r1.writes.filter(k => k === 'trustlaunch_wallet').length), 1);
    assert.equal(await p.evaluate(() => window.__r1Raw('trustlaunch_wallet')), beforeQuota);
    await p.keyboard.press('Escape'); await p.locator('a[href="/research"]').last().click();
    await p.getByRole('heading', {name: 'Nghiên cứu kinh doanh', exact: true}).waitFor();
    await faucet(p); assert((await p.getByRole('region', {name: 'Thông tin ví demo'}).innerText()).includes('8.000'));
    assert.equal(await p.evaluate(() => window.__r1.writes.filter(k => k === 'trustlaunch_wallet').length), 1);
    results.push({scenario: 'quota', attempts: 1, memoryValue: 8000, navigationPreservedMemory: true, rawPreserved: true}); await c.close();

    c = await context(); p = await c.newPage(); observe(p); await p.goto(origin + '/about'); await p.getByRole('heading', {level: 1}).waitFor();
    const other = await c.newPage(); await other.goto(origin + '/404'); await other.getByRole('heading', {level: 1}).waitFor();
    const external = JSON.stringify({...walletFixture, futureVersion: 2});
    await other.evaluate(raw => window.__r1Seed('trustlaunch_wallet', raw), external);
    await p.evaluate(() => window.__r1.writes = []); await faucet(p); await faucet(p);
    assert.equal(await p.evaluate(() => window.__r1Raw('trustlaunch_wallet')), external);
    assert.equal(await p.evaluate(() => window.__r1.writes.filter(k => k === 'trustlaunch_wallet').length), 0);
    assert((await p.getByRole('status', {name: 'Lưu dữ liệu mô phỏng'}).innerText()).includes('tab khác'));
    results.push({scenario: 'external-tab', rawPreserved: true, writes: 0}); await c.close();

    // Real lazy chunk rejection on the built SPA, including browser Back and explicit recovery reload.
    c = await context(); p = await c.newPage(); observe(p); let attempts = 0, documents = 0;
    p.on('request', r => {if (r.isNavigationRequest()) documents++;});
    await p.route('**/ResearchPages-*.js', r => {attempts++; return r.abort();});
    await p.goto(origin + '/about'); await p.getByRole('heading', {level: 1}).waitFor(); await faucet(p); await p.keyboard.press('Escape');
    const beforeChunk = await p.evaluate(() => window.__r1Raw('trustlaunch_wallet'));
    await p.locator('a[href="/research"]').last().click();
    await p.getByRole('heading', {name: 'Không thể mở nội dung này', exact: true}).waitFor();
    // A failed modulepreload and the import can each request the same chunk.
    // Verify stability after recovery, not an assumed one-request transport implementation.
    const requestsAtFailure = attempts; assert(requestsAtFailure > 0);
    await p.waitForTimeout(350); assert.equal(attempts, requestsAtFailure); assert.equal(documents, 1);
    assert.equal(await p.locator('header').count(), 1);
    await p.getByRole('navigation', {name: 'Đường phục hồi'}).getByRole('link', {name: 'Trang chủ', exact: true}).click();
    await p.getByRole('heading', {level: 1}).filter({hasText: 'Hôm nay bạn muốn làm gì?'}).waitFor();
    assert.equal(await p.evaluate(() => window.__r1Raw('trustlaunch_wallet')), beforeChunk);
    await p.goBack(); await p.getByRole('heading', {name: 'Không thể mở nội dung này', exact: true}).waitFor(); assert.equal(attempts, requestsAtFailure);
    await p.unroute('**/ResearchPages-*.js');
    await p.getByRole('button', {name: 'Tải lại trang', exact: true}).click();
    await p.getByRole('heading', {name: 'Nghiên cứu kinh doanh', exact: true}).waitFor();
    assert.equal(documents, 2); assert.equal(await p.evaluate(() => window.__r1Raw('trustlaunch_wallet')), beforeChunk);
    results.push({scenario: 'lazy-rejection', attemptsBeforeManualReload: requestsAtFailure, noAutomaticReload: true, scopedShell: true, manualReloadRecovered: true, rawPreserved: true}); await c.close();

    // Re-run native history/reading journeys in both healthy and memory-only modes, light/dark.
    for (const theme of ['light', 'dark']) for (const invalid of [false, true]) {
      c = await context({theme, ...(invalid ? {key: 'trustlaunch_projects', raw: 'null'} : {})}); p = await c.newPage(); observe(p);
      await p.goto(origin + '/about#smart-contract-escrow');
      const link = p.getByRole('link', {name: 'Xem hoạt động demo', exact: true}); await link.scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
      const homeY = await p.evaluate(() => scrollY); await link.click(); await p.locator('.journey-timeline').waitFor();
      await p.locator('.journey-timeline summary').nth(4).click(); await p.evaluate(() => scrollTo({top: 1000, behavior: 'instant'})); await p.waitForTimeout(150);
      const journeyY = await p.evaluate(() => scrollY);
      // Navigate without Playwright's automatic scroll-to-link changing the measured exit position.
      await p.locator('.journey-links a[href="/activity"]').evaluate(e => e.click()); await p.getByLabel('Tìm hoạt động', {exact: true}).fill('OpenTrace');
      await p.getByRole('link', {name: 'OpenTrace', exact: true}).first().click(); await p.locator('.detail-workspace').waitFor();
      await p.locator('a[href="/founder/projects/opentrace"]').first().click(); await p.locator('.founder-workspace').waitFor();
      async function back(suffix) {await p.getByRole('button', {name: '← Quay lại trang trước', exact: true}).click(); await p.waitForURL(u => u.pathname + u.search + u.hash === suffix);}
      await back('/projects/opentrace'); await back('/activity?q=OpenTrace'); assert.equal(await p.getByLabel('Tìm hoạt động', {exact: true}).inputValue(), 'OpenTrace');
      await back('/demo/journey'); await p.waitForTimeout(300); assert(Math.abs(await p.evaluate(() => scrollY) - journeyY) < 3, JSON.stringify({theme, invalid, expected: journeyY, actual: await p.evaluate(() => scrollY)}));
      assert(await p.locator('.journey-timeline details').nth(4).evaluate(e => e.open));
      await back('/about#smart-contract-escrow'); await p.waitForTimeout(300); assert(Math.abs(await p.evaluate(() => scrollY) - homeY) < 3);
      await p.goForward(); await p.locator('.journey-timeline').waitFor(); await p.waitForTimeout(200);
      const y = await p.evaluate(() => scrollY); await p.reload(); await p.locator('.journey-timeline').waitFor(); await p.waitForTimeout(300);
      assert(Math.abs(await p.evaluate(() => scrollY) - y) < 3); assert(await p.locator('.journey-timeline details').nth(4).evaluate(e => e.open));
      await p.getByRole('link', {name: 'Xem dự án Sepolia · chỉ đọc', exact: true}).click();
      await p.getByRole('heading', {name: 'Dự án lịch sử · chỉ đọc', exact: true}).waitFor();
      const projectPath = new URL(p.url()).pathname + new URL(p.url()).search;
      await p.getByRole('link', {name: 'Xem bằng chứng', exact: true}).click();
      await p.getByRole('heading', {name: 'Báo cáo Project B · cột mốc 1', exact: true}).waitFor();
      await back(projectPath); await back('/demo/journey');
      if (invalid) assert.equal(await p.evaluate(() => window.__r1Raw('trustlaunch_projects')), 'null');
      assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await p.screenshot({path: path.join(out, `reading-${theme}-${invalid ? 'memory' : 'healthy'}.png`)});
      results.push({scenario: 'navigation-scroll', theme, mode: invalid ? 'memory' : 'healthy',backForwardReload: true,filtersDetailsScroll: true,projectBEvidence: true}); await c.close();
    }
    assert.deepEqual(sends, []); assert.deepEqual(unexpected, []);
    fs.writeFileSync(path.join(out, 'browser.json'), JSON.stringify({status: 'PASS', engine: 'Chromium', results,
      unexpected, sends, limitations: ['WebKit/iPhone not available', 'External RPC/IPFS blocked; no live financial writes',
        'React StrictMode replay verified by integration tests; production build has no development replay']}, null, 2));
    console.log(`PASS ${results.length} browser scenarios: preservation, quota, external-tab, lazy recovery, native reading navigation`);
  } finally {await browser.close();}
})().catch(error => {console.error(error); process.exitCode = 1;});
