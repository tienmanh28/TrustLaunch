const fs=require('node:fs'),path=require('node:path');
const qa='/home/tienm/blockchain/TrustLaunch/.worktrees/sitewide-authoritative-visual-system-2026-10-11/.sitewide-qa';
process.env.LD_LIBRARY_PATH=qa+'/browser-libs/root/usr/lib/x86_64-linux-gnu:'+(process.env.LD_LIBRARY_PATH||'');
const {chromium}=require(qa+'/node_modules/playwright');
const origin=process.argv[2]||'http://127.0.0.1:4334',dir=path.join(__dirname,process.argv[3]||'browser');fs.mkdirSync(dir,{recursive:true});
const fixtures=[
 {id:'0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38',title:'Chương trình tài trợ nghiên cứu',label:'Phase 3 / D2',name:'d2',description:'Tài trợ theo từng cột mốc với bằng chứng có thể kiểm chứng, hỗ trợ các dự án nghiên cứu và phát triển ý tưởng mới.'},
 {id:'0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840',title:'Quỹ đổi mới cộng đồng',label:'Phase 3 / D2-M',name:'d2m',description:'Hỗ trợ các ý tưởng và dự án đổi mới từ cộng đồng, với quy trình đánh giá độc lập theo từng cột mốc.'},
];
const report={origin,checks:[],cards:[],headings:[],errors:[],wallet:[],blocked:[],transactions:0,signatures:0};
const ok=(x,m)=>{if(!x)throw Error(m)};const save=()=>fs.writeFileSync(dir+'/report.json',JSON.stringify(report,null,2));
(async()=>{const browser=await chromium.launch({headless:true,executablePath:'/home/tienm/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome'});
try {for(const theme of ['light','dark']){
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce',colorScheme:theme});
await context.exposeBinding('auditWallet',(_,m)=>report.wallet.push(m));
await context.addInitScript(theme=>{localStorage.setItem('trustlaunch-theme',theme);localStorage.setItem('trustlaunch.presentation','guided');localStorage.setItem('trustlaunch.onboarding','seen');window.ethereum={on(){},removeListener(){},request:async({method})=>{window.auditWallet(method);if(method==='eth_accounts')return[];if(method==='eth_chainId')return'0xaa36a7';throw Error('Read-only audit blocks '+method)}}},theme);
await context.route('**/*',async route=>{if(route.request().method()!=='POST')return route.continue();let body;try{body=route.request().postDataJSON()}catch{report.blocked.push('Non-RPC POST');return route.abort()};const calls=Array.isArray(body)?body:[body];if(calls.some(x=>!/^(eth_(chainId|blockNumber|call|get\w+|feeHistory|maxPriorityFeePerGas|gasPrice|estimateGas)|net_version|web3_clientVersion)$/.test(x.method))){report.blocked.push(calls.map(x=>x.method));return route.abort()}return route.continue()});
const page=await context.newPage();page.setDefaultTimeout(15000);page.setDefaultNavigationTimeout(60000);page.on('pageerror',e=>report.errors.push(String(e)));
const ready=async route=>{await page.goto(origin+route,{waitUntil:'domcontentloaded'});await page.locator('footer').waitFor();await page.evaluate(()=>document.fonts.ready);await page.mouse.move(0,0);};
const neutral=async()=>{await page.evaluate(()=>{document.activeElement?.blur();window.scrollTo({top:0,behavior:'instant'})});await page.mouse.move(0,0);await page.waitForTimeout(200)};
const cardFor=item=>page.locator('.registry-card').filter({has:page.getByRole('heading',{name:item.title,exact:true})});
await ready('/sepolia/projects');for(const item of fixtures)await cardFor(item).waitFor({timeout:45000});
// Wait for optional genuine RPC/metadata reads; never inject synthetic project state.
await page.waitForFunction(()=>document.querySelectorAll('.registry-card .project-card-summary').length>=2,{},{timeout:45000}).catch(()=>{});
await page.waitForTimeout(1200);
for(const item of fixtures){const card=cardFor(item);ok(await card.locator('h3').innerText()===item.title,'Title');ok(await card.locator('.registry-card-description').innerText()===item.description,'Exact description');ok(await card.locator('.registry-view-project').getAttribute('href')==='/sepolia/projects/'+item.id,'Route');ok(!await card.locator('.registry-technical').getAttribute('open'),'Collapsed details');ok((await card.locator('.registry-technical').textContent()).includes(item.label),'Fixture provenance');report.cards.push({theme,id:item.id,title:await card.locator('h3').innerText(),description:await card.locator('.registry-card-description').innerText(),status:await card.locator('.project-card-status').count()?await card.locator('.project-card-status').innerText():null,copy:await card.locator('.project-card-current-step').innerText(),technical:await card.locator('.registry-technical').textContent()});}
await page.screenshot({path:dir+'/1440-'+theme+'-cards.png',fullPage:true});
if(theme==='light'){for(const item of fixtures){await cardFor(item).locator('summary').first().click();await neutral();await page.screenshot({path:dir+'/1440-light-'+item.name+'-technical.png',fullPage:true});await cardFor(item).locator('summary').first().click();}
await page.setViewportSize({width:390,height:1000});await neutral();await page.screenshot({path:dir+'/390-light-cards.png',fullPage:true});ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile overflow');await page.setViewportSize({width:1440,height:1000});}
// Existing theme toggle switches in place and returns to the selected theme.
const before=page.url();await page.locator('.theme-toggle').click();await page.locator('.theme-toggle').click();ok(page.url()===before,'Toggle navigation');ok(await page.locator('html').getAttribute('data-theme')===theme,'Theme selection');
for(const item of fixtures){await ready('/sepolia/projects/'+item.id);await page.getByRole('heading',{level:1}).filter({hasText:item.title}).waitFor();await page.waitForTimeout(2500);report.headings.push({theme,id:item.id,heading:await page.getByRole('heading',{level:1}).innerText(),url:page.url()});await page.screenshot({path:dir+'/1440-'+theme+'-'+item.name+'-detail.png',fullPage:true});}
await ready('/');for(const item of fixtures)await cardFor(item).waitFor({timeout:45000});report.checks.push({theme,home:'PASS',list:'PASS',details:'PASS',mobile:theme==='light'?'PASS':'N/A',toggle:'PASS'});await page.screenshot({path:dir+'/1440-'+theme+'-home.png',fullPage:true});await context.close();save();console.log('Captured '+theme);
}
ok(!report.blocked.length&&!report.errors.length,'Browser errors / mutating requests');ok(report.wallet.every(x=>['eth_accounts','eth_chainId'].includes(x)),'Wallet safety');report.status='PASS';
}finally{await browser.close();save()}})().catch(error=>{report.status='FAIL';report.fatal=String(error);save();console.error(error);process.exitCode=1});
