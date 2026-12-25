// Read-only production/local session audit. Synthetic EIP-6963 wallet; no signer.
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || '/tmp/trustlaunch-discovery-browser/node_modules/playwright');
const {writeFileSync,mkdirSync} = require('node:fs');
const {resolve} = require('node:path');
const origin = process.env.AUDIT_ORIGIN || 'https://trustlaunch.pages.dev';
const label = process.env.AUDIT_LABEL || 'production-before';
const out = resolve(__dirname,'../../docs/evidence/phase3-wallet-session-2026-10-09');
const creator = '0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce';
const reviewer = '0x87Dd4D01056B295dEAe4396d8A7603175361A270';
const project = '0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840';
const allowed = ['eth_chainId','eth_blockNumber','eth_getBlockByNumber','eth_getCode','eth_getBalance','eth_call','eth_getLogs'];
(async()=>{
 mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({headless:true});
 const results=[],rpcMethods=[],blocked=[],errors=[],walletMethods=[];
 try {
  const context=await browser.newContext({locale: 'vi-VN'});
  await context.exposeBinding('__recordAuditWalletMethod',(_source,method)=>walletMethods.push(method));
  await context.route(/https:\/\/(ethereum-sepolia-rpc.publicnode.com|sepolia.gateway.tenderly.co)/,async route=>{
   const body=route.request().postDataJSON();
   for(const r of [body].flat()) {if(!allowed.includes(r.method)){blocked.push(r.method);return route.abort();}rpcMethods.push(r.method);}
   try {const response=await fetch(route.request().url(),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});await route.fulfill({status:response.status,contentType:'application/json',body:await response.text()});}catch{await route.abort();}
  });
  await context.addInitScript(({creator})=>{
   const key='audit:synthetic-wallet';
   let state=JSON.parse(localStorage.getItem(key)||'null')||{account:undefined,chain:'0xaa36a7',connected:true};
   const listeners={};window.__auditWalletMethods=[];
   const emit=(event,value)=>{for(const fn of [...(listeners[event]||[])])fn(value);};
   const update=(next)=>{
    const old=state;state={...state,...next};localStorage.setItem(key,JSON.stringify(state));
    if(old.account!==state.account)emit('accountsChanged',state.account?[state.account]:[]);
    if(old.chain!==state.chain)emit('chainChanged',state.chain);
    if(old.connected!==state.connected)emit(state.connected?'connect':'disconnect',state.connected?{chainId:state.chain}:{code:4900});
   };
   const provider={isMetaMask:true,isConnected:()=>state.connected,request:async({method})=>{
    window.__auditWalletMethods.push(method);
    await window.__recordAuditWalletMethod(method);
    if(method==='eth_chainId')return state.chain;
    if(method==='eth_accounts')return state.connected&&state.account?[state.account]:[];
    if(method==='eth_requestAccounts'){update({account:state.account||creator,connected:true});return[state.account];}
    throw Error('Read-only wallet refuses '+method);
   },on:(name,fn)=>{(listeners[name]??=[]).push(fn);},removeListener:(name,fn)=>{listeners[name]=(listeners[name]||[]).filter(f=>f!==fn);}};
   window.ethereum=provider;
   window.addEventListener('eip6963:requestProvider',()=>window.dispatchEvent(new CustomEvent('eip6963:announceProvider',{detail:{info:{uuid:'audit-metamask',rdns:'io.metamask',name:'MetaMask'},provider}})));
   window.addEventListener('storage',event=>{if(event.key===key){const old=state;state=JSON.parse(event.newValue);if(old.account!==state.account)emit('accountsChanged',state.account?[state.account]:[]);if(old.chain!==state.chain)emit('chainChanged',state.chain);if(old.connected!==state.connected)emit(state.connected?'connect':'disconnect',{chainId:state.chain});}});
   window.__auditChange=update;
   window.__auditListeners=()=>Object.fromEntries(Object.entries(listeners).map(([key,fns])=>[key,fns.length]));
   localStorage.setItem('trustlaunch.presentation','guided');localStorage.setItem('trustlaunch.onboarding','seen');
  },{creator});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));
  const check=async(name,fn)=>{try{const detail=await fn();results.push({name,status:'PASS',detail});}catch(e){results.push({name,status:'FAIL',error:String(e),content:(await page.locator('.workspace').innerText().catch(()=> '')).slice(0,12000)});}console.log(results.at(-1));};
  const poll=async(fn,timeout=45000)=>{const start=Date.now();while(Date.now()-start<timeout){if(await fn())return;await page.waitForTimeout(250);}throw Error('Condition timed out');};
  const role=async(value)=>poll(async()=>{const t=await page.locator('[aria-label="Hướng dẫn dự án"]').textContent().catch(()=> '');return t.includes('Vai trò của bạn: '+value);});
  const active=async()=>{const card=page.locator('.reviewer-workspace article[aria-label="Đánh giá milestone"]').filter({has:page.locator(`a[href="/sepolia/projects/${project}#review"]`)});await poll(async()=>await card.count()===1,label.startsWith('production')?20000:60000);const t=await card.textContent();if(!['Lần đánh giá 1 / 2','06:27:24','11/10/2026','100 mUSDC'].every(v=>t.includes(v)))throw Error('Active task terms mismatch');if(await page.locator('#invitation-project-id').inputValue()!=='')throw Error('Manual lookup used');};
  const change=next=>page.evaluate(next=>window.__auditChange(next),next);
  const listeners=()=>page.evaluate(()=>window.__auditListeners());
  await page.goto(origin+'/sepolia/projects/'+project+'?registry=v1',{waitUntil:'domcontentloaded'});
  await check('A. Initial public project / no wallet',async()=>{await role('Viewer');if(await page.locator('#review').getByRole('button',{name:'Duyệt milestone',exact:true}).count())throw Error('Anonymous reviewer action visible');return {route:page.url()};});
  await check('B. Connect Creator',async()=>{await page.locator('.topbar-wallet').click();await role('Creator');return {wallet:await page.locator('.topbar-wallet').textContent(),listeners:await listeners()};});
  await check('E/K. Creator project hard reload and deep link',async()=>{await page.reload();await role('Creator');if(!page.url().includes(project))throw Error('Lost project route');return {route:page.url()};});
  await check('C/H. Creator to Reviewer accountsChanged',async()=>{await change({account:reviewer});await role('Reviewer');return {listeners:await listeners()};});
  await check('D/H. Reviewer to Creator accountsChanged',async()=>{await change({account:creator});await role('Creator');if(await page.locator('#review').getByRole('button',{name:'Duyệt milestone',exact:true}).count())throw Error('Creator retains reviewer action');return {listeners:await listeners()};});
  await check('I. Wrong chain clears readiness',async()=>{await change({chain:'0x1'});await poll(async()=>{const t=await page.locator('[aria-label="Hướng dẫn dự án"]').textContent();return /mạng|Sepolia/.test(t)&&!t.includes('Ghi nhận đánh giá');});const enabled=await page.locator('#review').getByRole('button',{name:'Duyệt milestone',exact:true}).count();if(enabled)throw Error('Wrong-chain reviewer action visible');return {listeners:await listeners()};});
  await check('I. Return to Sepolia',async()=>{await change({chain:'0xaa36a7'});await role('Creator');return {listeners:await listeners()};});
  await check('G. Provider disconnect clears role / public project survives',async()=>{await change({connected:false});await role('Viewer');if(!page.url().includes(project))throw Error('Lost public project');});
  await check('G. Provider reconnect restores role',async()=>{await change({connected:true});await role('Creator');return {listeners:await listeners()};});
  await change({account:reviewer});
  await check('J. Reviewer project deep link / reload',async()=>{await page.reload();await role('Reviewer');if(!page.url().includes(project))throw Error('Lost reviewer project route');return {route:page.url(),listeners:await listeners()};});
  await page.goto(origin+'/sepolia/reviewer?registry=v1',{waitUntil:'domcontentloaded'});
  await check('F/K. Reviewer direct entry / auto-discovery',async()=>{await active();const t=await page.locator('.reviewer-workspace').textContent();if(!t.includes('1 đánh giá đang hoạt động'))throw Error('Active count missing');return {listeners:await listeners()};});
  await check('F. Reviewer hard reload / no duplicate active row',async()=>{await page.reload();await active();return {listeners:await listeners()};});
  await check('D. Creator cannot retain Reviewer task/stake',async()=>{await change({account:creator});await poll(async()=>{const t=await page.locator('.reviewer-wallet-context').textContent().catch(()=> '');return t.includes(creator.slice(0,6));});await poll(async()=>await page.locator('.active-review-tasks article').count()===0);const t=await page.locator('.reviewer-workspace').textContent();if(t.includes('Locked raw100000000')||t.includes('1 đánh giá đang hoạt động'))throw Error('Stale reviewer stake/count');return {listeners:await listeners()};});
  await check('C. Reviewer restored on accountsChanged',async()=>{await change({account:reviewer});await active();});
  await check('I. Reviewer wrong chain and back',async()=>{await change({chain:'0x1'});await poll(async()=>page.locator('.reviewer-wallet-context').textContent().then(t=>t.includes('Chain 1')));if(await page.locator('.active-review-tasks article').count())throw Error('Stale reviewer row off-chain');await change({chain:'0xaa36a7'});await active();});
  await check('G. Site disconnect/reconnect without writes',async()=>{await page.locator('.topbar-wallet').locator('..').locator('summary').click();await page.getByRole('button',{name:'Ngắt kết nối ví',exact:true}).click();await poll(async()=>await page.locator('.reviewer-wallet-context').count()===0);await page.getByRole('button',{name:'Kết nối ví Reviewer',exact:true}).click();await poll(async()=>{const text=await page.locator('.reviewer-wallet-context').textContent().catch(()=> '');return text.includes(reviewer.slice(0,6));});if(!label.startsWith('production'))await active();return {listeners:await listeners()};});
  await check('L. Two tabs propagate account switch',async()=>{const other=await context.newPage();await other.goto(origin+'/sepolia/projects/'+project+'?registry=v1',{waitUntil:'domcontentloaded'});await page.evaluate(creator=>window.__auditChange({account:creator}),creator);await poll(async()=>{const t=await other.locator('[aria-label="Hướng dẫn dự án"]').textContent().catch(()=> '');return t.includes('Vai trò của bạn: Creator');});await poll(async()=>await page.locator('.active-review-tasks article').count()===0);await other.close();return {listeners:await listeners()};});
  await check('Listener cleanup across route changes',async()=>{
   const before=await listeners();
   await page.goto(origin+'/sepolia/projects?registry=v1');
   await page.waitForTimeout(300);
   await poll(async()=>{const c=await listeners();return Object.values(c).every(n=>n===1)&&Object.keys(c).length===4;});
   return {before,after:await listeners()};
  });
  await page.screenshot({path:resolve(out,label+'.png'),fullPage:true});

  const safe=blocked.length===0&&walletMethods.every(m=>['eth_chainId','eth_accounts','eth_requestAccounts'].includes(m));
  results.push({name:'Safety allowlists',status:safe?'PASS':'FAIL'});
  const report={origin,label,results,pass:results.filter(r=>r.status==='PASS').length,fail:results.filter(r=>r.status==='FAIL').length,
   rpcMethods:[...new Set(rpcMethods)],rpcCalls:rpcMethods.length,walletMethods,blocked,pageErrors:errors,liveTransactions:0,walletSignatures:0,
   limitation:'Synthetic EIP-6963 provider at real origin, not human MetaMask control.'};
  writeFileSync(resolve(out,label+'.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report,null,2));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
