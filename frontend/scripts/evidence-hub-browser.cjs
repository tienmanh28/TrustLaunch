// Local browser QA only. External-source access is audited separately.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const origin=process.env.SMOKE_ORIGIN||'http://localhost:4312';
const evidence=process.env.HUB_EVIDENCE_DIR||path.resolve(__dirname,'../../docs/evidence/evidence-hub-2026-10-12');
const cases=[['evolved-apes','Evolved Apes','decrypt.co'],['baller-ape-club','Baller Ape Club','vnexpress.net'],['anubisdao','AnubisDAO','decrypt.co']];
fs.mkdirSync(evidence,{recursive:true});
(async()=>{
 const browser=await chromium.launch(process.env.QA_CHROMIUM_EXECUTABLE ? {executablePath: process.env.QA_CHROMIUM_EXECUTABLE} : {}),results=[],errors=[];
 try{
  const page=await browser.newPage({locale: 'vi-VN', hasTouch:true});page.on('pageerror',e=>errors.push(String(e)));
  await page.route(/https:\/\//,r=>r.abort());
  for(const theme of ['light','dark']){
   await page.addInitScript(theme=>localStorage.setItem('trustlaunch-theme',theme),theme);
   for(const width of [320,375,390,430,768,1024,1440]){
    await page.setViewportSize({width,height:844});await page.goto(origin+'/about');await page.getByRole('heading',{level:1}).waitFor();
    for(const [index,[id,name,host]]of cases.entries()){
     const opener=page.locator('.home-case-source button').nth(index);await opener.scrollIntoViewIfNeeded();await opener.focus();const oldScroll=await page.evaluate(()=>scrollY);await opener.tap();
     const dialog=page.getByRole('dialog',{name:`Dẫn chứng: ${name}`}),body=dialog.locator('[data-modal-body]');await dialog.waitFor();await page.waitForFunction(()=>document.querySelector('[role=dialog]')?.contains(document.activeElement));
     assert(await page.evaluate(()=>document.getElementById('root').inert&&document.body.style.position==='fixed'));
     const panel=await dialog.locator('.tl-modal-surface').boundingBox();assert(panel.x>=11.5&&panel.x+panel.width<=width-11.5,JSON.stringify(panel));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
     assert(await body.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
     const cta=dialog.getByRole('link',{name:'Đọc bài viết gốc',exact:true});assert.equal(new URL(await cta.getAttribute('href')).hostname,host);assert.equal(await cta.getAttribute('target'),'_blank');assert((await cta.getAttribute('rel')).includes('noopener'));
     const ctaRect=await cta.boundingBox();assert(ctaRect.y>=0&&ctaRect.y+ctaRect.height<=844&&ctaRect.height>=44);
     await page.screenshot({path:path.join(evidence,`${id}-${theme}-${width}-top.png`)});
     await body.evaluate(e=>e.scrollTop=e.scrollHeight);assert(await cta.isVisible());
     assert(await dialog.locator('.evidence-supporting').count());
     for(const link of await dialog.locator('.evidence-source-card a').all()){assert.equal(await link.getAttribute('target'),'_blank');assert((await link.getAttribute('rel')).includes('noreferrer'));}
     const longCard=dialog.locator('.evidence-source-card').last();assert(await longCard.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
     await page.screenshot({path:path.join(evidence,`${id}-${theme}-${width}-sources.png`)});
     await dialog.locator('.evidence-legal').scrollIntoViewIfNeeded();assert(await dialog.locator('.evidence-legal').isVisible());
     // Both ends of the focus loop; body scroll is independent of the page.
     await cta.focus();await page.keyboard.press('Tab');assert(await dialog.getByRole('button',{name:'Đóng cửa sổ'}).evaluate(e=>e===document.activeElement));
     await page.keyboard.press('Shift+Tab');assert(await cta.evaluate(e=>e===document.activeElement));
     const frozen=await page.evaluate(()=>document.body.style.top);await page.mouse.wheel(0,250);assert.equal(await page.evaluate(()=>document.body.style.top),frozen);
     if(index===0)await page.keyboard.press('Escape');else if(index===1)await dialog.getByRole('button',{name:'Đóng cửa sổ'}).tap();else await page.touchscreen.tap(2,2);
     await dialog.waitFor({state:'detached'});assert(await opener.evaluate(e=>e===document.activeElement));assert(await page.evaluate(()=>!document.getElementById('root').inert&&document.body.style.position!== 'fixed'));assert(Math.abs(await page.evaluate(()=>scrollY)-oldScroll)<=1,JSON.stringify({name,theme,width,oldScroll,restored:await page.evaluate(()=>scrollY)}));
     results.push({id,theme,width,primaryHost:host,viewportBounds:true,scrollRestored:true,focusTrap:true,footerVisible:true});
    }
   }
  }
  await page.emulateMedia({reducedMotion:'reduce'});await page.setViewportSize({width:390,height:500});await page.locator('.home-case-source button').first().tap();const dialog=page.getByRole('dialog');await dialog.waitFor();assert(await dialog.locator('.tl-modal-surface').evaluate(e=>getComputedStyle(e).animationName==='none'));
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(evidence,'browser.json'),JSON.stringify({status:'PASS',engine:'Chromium',results,errors,limitations:['WebKit unavailable','iPhone Safari owner check required','External article readability audited separately']},null,2));console.log(`PASS: ${results.length} case/theme/viewport scenarios, modal scroll/focus/dismissal, safe CTA, reduced motion`);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
