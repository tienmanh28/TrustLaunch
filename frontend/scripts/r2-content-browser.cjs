// Read-only content QA against a local built app, in isolated browser contexts.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const origin=process.env.SMOKE_ORIGIN||'http://127.0.0.1:4312';
const out=process.env.R2_EVIDENCE_DIR||'/tmp/trustlaunch-r2-browser';
const keys=['trustlaunch_projects','trustlaunch_votes','trustlaunch_refunds','trustlaunch_activities','trustlaunch_wallet'];
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch(process.env.QA_CHROMIUM_EXECUTABLE ? {executablePath: process.env.QA_CHROMIUM_EXECUTABLE} : {}),results=[],errors=[],sends=[];
 try{
  for(const theme of ['light','dark']){
   const c=await browser.newContext({locale: 'vi-VN', viewport:{width:390,height:844},hasTouch:true});
   await c.route('**/*',r=>{let method='';try{method=JSON.parse(r.request().postData()||'{}').method||'';}catch{}if(/^(eth_send|wallet_send)/.test(method))sends.push(method);return new URL(r.request().url()).origin===origin?r.continue():r.abort();});
   await c.addInitScript(t=>{localStorage.setItem('trustlaunch-theme',t);localStorage.setItem('trustlaunch.onboarding','seen');},theme);
   const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));
   const text=()=>p.locator('body').innerText();
   const unchanged=async before=>assert.deepEqual(await raw(),before);
   const raw=()=>p.evaluate(ks=>Object.fromEntries(ks.map(k=>[k,localStorage.getItem(k)])),keys);
   const close=async()=>{await p.keyboard.press('Escape');await p.getByRole('dialog').waitFor({state:'detached'});};
   const fit=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow');
   await p.goto(origin+'/about');await p.getByRole('heading',{level:1}).waitFor();
   const notice=p.getByRole('region',{name:'Giới hạn tin cậy của Reviewer',exact:true});
   await notice.waitFor();assert((await notice.innerText()).includes('Khác địa chỉ ví không chứng minh'));
   await notice.locator('summary').tap();assert((await notice.innerText()).includes('nhiều ví hoặc thông đồng'));
   assert((await notice.innerText()).includes('không bảo đảm nội dung đúng'));
   await p.locator('#how-it-works-details > summary').tap();
   const cta=p.getByRole('link',{name:'Mở trình khám phá Sepolia Etherscan',exact:true});
   assert.equal(await cta.getAttribute('href'),'https://sepolia.etherscan.io');assert.equal(await cta.getAttribute('target'),'_blank');
   assert((await cta.getAttribute('rel')).includes('noopener'));assert((await cta.getAttribute('rel')).includes('noreferrer'));
   await notice.screenshot({path:path.join(out,`reviewer-${theme}-390.png`)});await fit();results.push({theme,scenario:'home-trust-and-explorer',pass:true});
   for(const tab of ['overview','milestones','documents','voting','activity','economics']){
    await p.goto(origin+`/projects/opentrace?tab=${tab}`);await p.locator('.detail-workspace').waitFor();
    const content=await text();assert(content.includes('Dự án mô phỏng'));assert(content.includes('không phải dữ liệu Sepolia đã xác minh'));
    assert(!content.includes('Biểu quyết cột mốc diễn ra trực tiếp on-chain'));assert(!content.includes('Cơ chế Refund tự động'));
    if(tab==='voting')assert(content.includes('protocol Sepolia dùng Reviewer'));if(tab==='activity')assert(content.includes('Nhật ký hoạt động Escrow mô phỏng'));
    await fit();results.push({theme,scenario:'project-'+tab,pass:true});
   }
   await p.getByRole('button',{name:'Góp vốn mô phỏng (Mock USDC)',exact:true}).tap();await p.getByRole('dialog').waitFor();
   const before=await raw();
   for(const label of ['Chưa kết nối','Sai mạng','Thiếu số dư','Chờ ký','Từ chối ký','Pending','Confirmed','Reverted']){
    await p.getByRole('button',{name:label,exact:true}).tap();const d=await p.getByRole('dialog').innerText();
    assert(d.includes('Demo mô phỏng'));assert(!d.includes('MetaMask, Coinbase Wallet'));assert(!d.includes('Giao dịch đang được khai thác on-chain'));
    await unchanged(before);await fit();results.push({theme,scenario:'contribution-'+label,pass:true});
   }
   await p.getByRole('dialog').screenshot({path:path.join(out,`contribution-${theme}-390.png`)});await close();
   await p.goto(origin+'/projects/opentrace?tab=voting');await p.locator('.detail-workspace').waitFor();
   const vote=p.getByRole('button',{name:/Biểu quyết|Bỏ phiếu/}).first();await vote.tap();await p.getByRole('dialog').waitFor();
   assert((await p.getByRole('dialog').innerText()).includes('không thay quyết định Reviewer'));assert(await p.getByRole('button',{name:'Ghi phiếu mô phỏng',exact:true}).isVisible());await unchanged(before);await close();results.push({theme,scenario:'vote-preview',pass:true});
   await p.goto(origin+'/founder/projects/opentrace');await p.locator('.founder-workspace').waitFor();
   for(const label of [/Yêu cầu giải ngân/,/^Chấm dứt chiến dịch$/]){
    const b=p.getByRole('button',{name:label}).first();await b.tap();await p.getByRole('dialog').waitFor();const d=await p.getByRole('dialog').innerText();
    assert(d.includes('Đây là thao tác mô phỏng'));assert(!d.includes('gửi lệnh đến smart contract'));await p.getByRole('dialog').screenshot({path:path.join(out,`founder-${label.source.startsWith('Yêu')?'release':'terminate'}-${theme}-390.png`)});await close();await unchanged(before);
   }
   results.push({theme,scenario:'founder-confirmations',pass:true});
   await p.goto(origin+'/dashboard');await p.getByRole('tab',{name:/Hoàn tiền/}).tap();await p.getByRole('button',{name:'Nhận hoàn tiền mô phỏng',exact:true}).tap();await p.getByRole('dialog').waitFor();
   assert((await p.getByRole('dialog').innerText()).includes('không có giao dịch Sepolia'));await p.getByRole('dialog').screenshot({path:path.join(out,`refund-${theme}-390.png`)});await close();await unchanged(before);await fit();results.push({theme,scenario:'refund-preview',pass:true});
   await p.goto(origin+'/create');await p.getByRole('heading',{name:'Tạo dự án minh họa',exact:true}).waitFor();
   for(let i=0;i<3;i++)await p.getByRole('button',{name:/Tiếp tục/}).tap();
   assert((await text()).includes('dữ liệu mô phỏng của trình duyệt'));assert(!(await text()).includes('chiến dịch này được triển khai trên'));await unchanged(before);await fit();results.push({theme,scenario:'mock-create-terms',pass:true});
   await p.goto(origin+'/sepolia/create');await p.getByLabel('Chuyển bước tạo dự án').selectOption('3');await p.getByRole('region',{name:'Giới hạn tin cậy của Reviewer',exact:true}).waitFor();
   const creation=p.getByRole('region',{name:'Giới hạn tin cậy của Reviewer',exact:true});await creation.locator('summary').tap();assert((await creation.innerText()).includes('100 mUSDC'));assert((await creation.innerText()).includes('không tự phát hiện hoặc phạt mọi quyết định gian dối'));
   await creation.screenshot({path:path.join(out,`create-reviewer-${theme}-390.png`)});await fit();await unchanged(before);results.push({theme,scenario:'sepolia-reviewer-step',pass:true});
   await p.goto(origin+'/sepolia/reviewer?registry=v1');const reviewerNotice=p.getByRole('region',{name:'Giới hạn tin cậy của Reviewer',exact:true});await reviewerNotice.waitFor();assert((await reviewerNotice.innerText()).includes('Khác địa chỉ ví không chứng minh'));await fit();results.push({theme,scenario:'reviewer-dashboard-limits',pass:true});
   await p.goto(origin+'/demo/journey');await p.locator('.journey-timeline').waitFor();const journey=await text();assert(journey.includes('Mock USDC'));assert(journey.includes('Lịch sử Project B đã đối chiếu receipt và trạng thái đến 03/10/2026'));assert(journey.includes('Không phải khoản đầu tư hay số dư hiện tại'));await fit();results.push({theme,scenario:'journey-source-labels',pass:true});
   await p.goto(origin+'/about');await p.locator('.topbar-wallet').tap();const panel=p.getByRole('region',{name:'Thông tin ví demo',exact:true});await panel.waitFor();const box=await panel.boundingBox();assert(box.x>=0&&box.x+box.width<=390);
   await p.keyboard.press('Escape');await panel.waitFor({state:'detached'});results.push({theme,scenario:'wallet-dropdown',pass:true});
   await p.goto(origin+'/sepolia/projects?registry=v1');await p.getByRole('heading',{name:'Khám phá dự án',exact:true}).waitFor();await p.waitForFunction(()=>{const b=document.querySelector('.discovery-workspace > button');return b&&!b.disabled;});assert.equal(await p.getByRole('navigation',{name:'Phân trang dự án'}).count(),0);await fit();results.push({theme,scenario:'offline-pagination',cards:await p.locator('.registry-card').count(),errorVisible:await p.locator('.discovery-workspace [role=alert]').count()>0,pass:true});
   await c.close();
  }
  assert.deepEqual(errors,[]);assert.deepEqual(sends,[]);
  fs.writeFileSync(path.join(out,'browser.json'),JSON.stringify({status:'PASS',engine:'Chromium',viewport:'390x844',results,errors,sends,limitations:['External RPC/IPFS blocked; no real transactions or provider signatures','No WebKit or real iPhone Safari','State simulator changes presentation only; financial action tests are deterministic unit tests']},null,2));
  console.log(`PASS ${results.length} read-only R2 browser scenarios`);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
