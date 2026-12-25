// Production build + synthetic read-only wallet. Every RPC method is allowlisted.
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || '/tmp/trustlaunch-ui-debug/node_modules/playwright');
const {mkdirSync, writeFileSync} = require('node:fs');
const {resolve} = require('node:path');
const out = resolve(__dirname, '../../docs/evidence/phase3-d2m-proposal-ui-debug-2026-10-11');
mkdirSync(out, {recursive: true});
const target = '0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840';
const reviewer = '0x87Dd4D01056B295dEAe4396d8A7603175361A270';
const allowed = ['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_call','eth_getLogs','eth_blockNumber'];
(async () => {
 const browser = await chromium.launch({headless:true,executablePath:'/home/tienm/.cache/ms-playwright/chromium-1248/chrome-linux64/chrome'});
 try {
  const context = await browser.newContext({locale: 'vi-VN'});
  const walletMethods = [], rpcMethods = [], failures = [];
  await context.route(/https:\/\/(ethereum-sepolia-rpc.publicnode.com|sepolia.gateway.tenderly.co)/, async route => {
   const body = route.request().postDataJSON();
   for (const request of [body].flat()) {
    if (!allowed.includes(request.method)) {failures.push(request.method); return route.abort();}
    rpcMethods.push(request.method);
   }
   try {
    const response = await fetch(route.request().url(), {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
    await route.fulfill({status:response.status,contentType:'application/json',body:await response.text()});
   } catch {await route.abort();}
  });
  await context.route('**/historical/reviewer-sepolia-v1.json', route=>route.fulfill({status:503,body:'History unavailable'}));
  await context.addInitScript(({reviewer}) => {
   let account = reviewer;
   const listeners = {};
   window.__reviewerWalletMethods = [];
   window.ethereum = {isMetaMask:true,request:async({method})=>{
    window.__reviewerWalletMethods.push(method);
    if (method==='eth_accounts') return [account];
    if (method==='eth_chainId') return '0xaa36a7';
    throw new Error('Read-only browser wallet refuses '+method);
   },on:(name,fn)=>{(listeners[name]??=[]).push(fn);},removeListener:(name,fn)=>{listeners[name]=(listeners[name]??[]).filter(f=>f!==fn);}};
   window.__switchReviewer = next => {account=next;for (const fn of listeners.accountsChanged??[]) fn([next]);};
   localStorage.setItem('trustlaunch.onboarding','seen');
  },{reviewer});
  const page = await context.newPage();
  await page.goto(process.env.DEBUG_URL || 'http://localhost:3001/sepolia/reviewer?registry=v1');
  await page.getByText('Proposal ID: 0x06d2db65dc223032f43b177b5f1d891145174a2cf59a3e3dddfbab11aa519fd4',{exact:true}).waitFor({timeout:45000});
  const text=await page.locator('body').innerText();
  const cards=await page.locator('article[aria-label="Lời mời đánh giá"]').count();
  const buttons=await page.getByRole('button',{name:'Nhận đánh giá',exact:true}).count();
  await page.locator('.reviewer-tasks').screenshot({path:resolve(out,'invitation-location.png')});
  await page.screenshot({path:resolve(out,(process.env.DEBUG_LABEL||'before')+'.png'),fullPage:true});
  const wm=await page.evaluate(()=>window.__reviewerWalletMethods);
  const proposalVisible=text.includes('Proposal ID: 0x06d2db65dc223032f43b177b5f1d891145174a2cf59a3e3dddfbab11aa519fd4');const acceptEnabled=buttons>0&&await page.getByRole('button',{name:'Nhận đánh giá',exact:true}).isEnabled();
  const result={url:page.url(),proposalVisible,acceptEnabled,cards,buttons,text,walletMethods:wm,rpcMethods:[...new Set(rpcMethods)],rpcCalls:rpcMethods.length,failures,transactions:0};
  writeFileSync(resolve(out,(process.env.DEBUG_LABEL||'before')+'.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({cards,buttons,text:text.slice(-6000),rpcCalls:rpcMethods.length,failures},null,2));
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
