// Read-only final-state viewport/reload audit, against disposable local Anvil.
const fs = require('node:fs');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const assert = (value, message) => {if (!value) throw new Error(message);};
const f5 = JSON.parse(fs.readFileSync('/tmp/trustlaunch-step5-anvil.json'));
const f4 = JSON.parse(fs.readFileSync('/tmp/trustlaunch-step2-anvil.json'));
const output = process.env.FINAL_EVIDENCE_DIR || '../docs/evidence/phase3-frontend-final-review';
fs.mkdirSync(output, {recursive: true});
(async () => {
  const browser = await chromium.launch({headless:true, executablePath:process.env.CHROMIUM_EXECUTABLE});
  const results = [], errors = [];
  try {
    for (const scenario of [
      {name:'completed-refund',fixture:f5,origin:process.env.FINAL_SUCCESS_ORIGIN || 'http://127.0.0.1:4314',project:0,text:'Ngân sách đã chốt'},
      {name:'approved-review',fixture:f5,origin:process.env.FINAL_SUCCESS_ORIGIN || 'http://127.0.0.1:4314',project:1,text:'Đã chấp nhận milestone'},
      {name:'timeout-awaiting-retry',fixture:f5,origin:process.env.FINAL_SUCCESS_ORIGIN || 'http://127.0.0.1:4314',project:2,text:'Đang chờ bằng chứng mới'},
      {name:'retry-exhausted-refunded',fixture:f4,origin:process.env.FINAL_RETRY_ORIGIN || 'http://127.0.0.1:4315',project:0,text:'Đã hết lượt đánh giá lại'},
    ]) {
      const context = await browser.newContext({locale: 'vi-VN'}); const page = await context.newPage();
      page.on('pageerror',e=>errors.push(String(e)));
      await page.route('https://example.test/**',r=>r.fulfill({status:503,body:'Local fixture: unavailable metadata'}));
      // Public mode deliberately has no injected wallet.
      const url = `${scenario.origin}/sepolia/projects/${scenario.fixture.projects[scenario.project].projectId}#review`;
      await page.goto(url);
      await page.locator('#review').getByText(scenario.text,{exact:false}).first().waitFor();
      assert(await page.locator('#review').getByRole('button',{name:'Duyệt milestone',exact:true}).count()===0,'public decision CTA');
      assert(await page.locator('#review').getByRole('button',{name:'Nhận lại ngân sách reviewer',exact:true}).count()===0,'public refund CTA');
      for (const width of [320,375,768,1280]) {
        await page.setViewportSize({width,height:950});
        await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
        const dimensions=await page.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,
          clippedControls:[...document.querySelectorAll('#review button')].filter(n=>{const r=n.getBoundingClientRect();return r.left<0||r.right>innerWidth;}).map(n=>n.textContent)}));
        assert(dimensions.scrollWidth<=width,`${scenario.name} overflow ${width}`);
        assert(!dimensions.clippedControls.length,'clipped action');
        results.push({scenario:scenario.name,viewport:width,publicWalletFree:true,...dimensions,status:'PASS'});
        if(width===320) await page.locator('#review').screenshot({path:`/tmp/final-review-${scenario.name}-320.png`});
      }
      await page.reload();await page.locator('#review').getByText(scenario.text,{exact:false}).first().waitFor();
      results.push({scenario:scenario.name,reloadAuthoritativeReadback:'PASS',url});
      await context.close();
    }
    assert(!errors.length,errors.join('\n'));
    const result={scope:'ANVIL / LOCAL ONLY — NOT SEPOLIA ACCEPTANCE',status:'PASS',results,errors,
      limitation:'Read-only final states. Invitation/active-review/modal viewport assertions live in the signed flow scripts; no screen-reader certification.'};
    fs.writeFileSync(`${output}/viewport-final-states.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
