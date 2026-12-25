const {chromium}=require('/tmp/trustlaunch-project-c-browser/node_modules/playwright');
const fs=require('node:fs'),path=require('node:path');
const out=path.resolve(__dirname,'../../docs/evidence/final-ux-cleanup-2026-10-08');
fs.mkdirSync(out,{recursive:true});
const phase=process.argv[2]||'all';
const base='http://127.0.0.1:3011', id='0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38';
const creator='0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce', reviewer='0x87Dd4D01056B295dEAe4396d8A7603175361A270';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:'/tmp/trustlaunch-project-c-browser/browsers/chromium-1243/chrome-linux64/chrome'});
 const report={checks:[],errors:[],violations:[],rpcMethods:{},walletRequests:[],stateChangingTransactions:0,walletSignatures:0};
 async function session(width,account){
  const context=await browser.newContext({locale: 'vi-VN', viewport:{width,height:1000},colorScheme:'dark'});
  await context.addInitScript(({account})=>{
   localStorage.setItem('trustlaunch.onboarding','seen');localStorage.setItem('trustlaunch.presentation','guided');
   if(!account)return;
   const handlers={};window.qaAccount=account;
   window.ethereum={isMetaMask:true,on:(e,f)=>(handlers[e]??=[]).push(f),removeListener:(e,f)=>{handlers[e]=(handlers[e]??[]).filter(x=>x!==f)},request:async({method})=>{
    window.qaWalletRequests??=[];window.qaWalletRequests.push(method);
    if(method==='eth_accounts'||method==='eth_requestAccounts')return window.qaAccount?[window.qaAccount]:[];
    if(method==='eth_chainId')return '0xaa36a7';
    throw Error('READ-ONLY QA: forbidden provider request '+method);
   }};
   window.qaDisconnect=()=>{window.qaAccount=undefined;(handlers.accountsChanged??[]).forEach(f=>f([]));};
  },{account});
  const page=await context.newPage();page.on('pageerror',e=>report.errors.push(String(e)));
  await page.route('**/*',async route=>{
   const req=route.request();if(req.method()==='POST'){
    let bodies;try{bodies=req.postDataJSON()}catch{return route.abort()}
    for(const body of Array.isArray(bodies)?bodies:[bodies]){
     const m=body?.method;
     if(!m||! /^(eth_(chainId|blockNumber|call|get\w+|feeHistory|maxPriorityFeePerGas|gasPrice)|net_version|web3_clientVersion)$/.test(m)){report.violations.push(m||'non-RPC POST');return route.abort()}
     report.rpcMethods[m]=(report.rpcMethods[m]||0)+1;
    }
   }
   try{if(req.url().startsWith('https://ethereum-sepolia-rpc.')||req.url().startsWith('https://sepolia.gateway.')){const response=await route.fetch({timeout:25000});return route.fulfill({response})}return route.continue()}catch{return route.abort()}
  });return {context,page};
 }
 async function shot(page,name){await page.screenshot({path:path.join(out,name),fullPage:true});report.checks.push({name,width:page.viewportSize().width,overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)});}
 async function go(page,url){await page.goto(base+url);await page.locator('h1').first().waitFor();await page.waitForTimeout(700);}
 try {
 const {context,page}=await session(1440,creator);
 async function current(name){await page.getByRole('button',{name:'Rút 1 mUSDC',exact:true}).waitFor({timeout:30000});const text=await page.locator('[aria-label="Tổng quan vốn và milestone"]').innerText();report.checks.push({name,pass:text.includes('Các milestone đã hoàn tất')&&text.includes('Đã hoàn tất')});}
 await go(page,'/sepolia/projects/'+id+'?registry=v1');await current('initial-load');
 await page.getByRole('button',{name:'Cập nhật dự án',exact:true}).click();await current('manual-refresh');
 await page.getByRole('button',{name:'Nâng cao',exact:true}).click();let text=await page.locator('[aria-label="Tổng quan vốn và milestone"]').innerText();report.checks.push({name:'advanced',pass:text.includes('Completed')&&text.includes('Released')&&!text.includes('Active')&&!text.includes('Approved')});
 await page.getByRole('button',{name:'Hướng dẫn',exact:true}).click();await current('mode-switch');
 await page.goto(base+'/sepolia/projects?registry=v1');await page.goto(base+'/sepolia/projects/'+id+'?registry=v1');await current('navigation-away-back');
 await page.reload();await current('deep-link-reload');
 await page.evaluate(()=>window.qaDisconnect());await page.waitForTimeout(1500);text=await page.locator('[aria-label="Tổng quan vốn và milestone"]').innerText();report.checks.push({name:'wallet-disconnect',pass:text.includes('Các milestone đã hoàn tất')&&await page.getByRole('button',{name:'Rút 1 mUSDC',exact:true}).count()===0});
 await page.getByRole('button',{name:'Kết nối ví',exact:true}).first().click();await page.waitForTimeout(500);report.checks.push({name:'connect-with-no-account',pass:await page.getByRole('button',{name:'Rút 1 mUSDC',exact:true}).count()===0});
 report.walletRequests.push(...await page.evaluate(()=>window.qaWalletRequests||[]));await context.close();
 }catch(e){report.error=String(e);process.exitCode=1}finally{report.status=report.error||report.errors.length||report.violations.length||report.checks.some(x=>x.overflow||x.pass===false)?'FAIL':'PASS';fs.writeFileSync(path.join(out,'browser-refresh.json'),JSON.stringify(report,null,2));await browser.close();console.log(JSON.stringify(report,null,2));}
})();
