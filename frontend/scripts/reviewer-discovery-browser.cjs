// Production build + synthetic read-only wallet. Every RPC method is allowlisted.
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || '/tmp/trustlaunch-discovery-browser/node_modules/playwright');
const {mkdirSync, writeFileSync} = require('node:fs');
const {resolve} = require('node:path');
const out = resolve(__dirname, '../../docs/evidence/phase3-reviewer-discovery-2026-10-09');
mkdirSync(out, {recursive: true});
const target = '0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840';
const reviewer = '0x87Dd4D01056B295dEAe4396d8A7603175361A270';
const allowed = ['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_call','eth_getLogs','eth_blockNumber'];
(async () => {
 const browser = await chromium.launch({headless:true});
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
  const tasks = page.locator('.active-review-tasks');
  const waitActive = async () => {
   await tasks.locator(`a[href="/sepolia/projects/${target}#review"]`).waitFor({timeout:60000});
   const text = await tasks.textContent();
   for (const value of [target,'Lần đánh giá 1 / 2','100 mUSDC','Đã chấp nhận lời mời','11/10/2026 lúc 06:27']) if (!text.includes(value)) throw new Error('Missing active task value: '+value);
   if (await page.locator('#invitation-project-id').inputValue()!=='') throw new Error('Manual Project ID was populated');
  };
  await page.goto('http://127.0.0.1:4319/sepolia/reviewer?registry=v1');
  await waitActive();
  await page.screenshot({path:resolve(out,'active-review.png'),fullPage:true});
  walletMethods.push(...await page.evaluate(()=>window.__reviewerWalletMethods));
  await page.reload(); await waitActive();
  await page.evaluate(()=>window.__switchReviewer('0x0000000000000000000000000000000000000001'));
  await tasks.locator('article').waitFor({state:'detached',timeout:10000});
  await page.evaluate(reviewer=>window.__switchReviewer(reviewer),reviewer); await waitActive();
  walletMethods.push(...await page.evaluate(()=>window.__reviewerWalletMethods));
  if (failures.length || walletMethods.some(m=>!['eth_accounts','eth_chainId'].includes(m))) throw new Error('Unexpected signing/write method');
  const result={status:'PASS',automaticActiveReview:true,manualProjectIdRequired:false,reload:true,accountSwitch:true,
   attempt:'1/2',collateral:'100 mUSDC',deadline:'11/10/2026 lúc 06:27 (UTC+07:00)',walletMethods,rpcMethods: [...new Set(rpcMethods)],rpcCalls:rpcMethods.length,
   liveTransactions:0,walletSignatures:0};
  writeFileSync(resolve(out,'browser.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
