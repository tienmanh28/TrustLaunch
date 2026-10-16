import {test,expect,type BrowserContext} from '@playwright/test';
const A='0x87Dd4D01056B295dEAe4396d8A7603175361A270',B='0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce';
async function offline(context:BrowserContext,chain='0x2105',stall=false){
 const counts:{method:string}[]=[];
 await context.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin==='http://127.0.0.1:4319')return route.continue();
  const headers={'access-control-allow-origin':'*','access-control-allow-headers':'content-type','access-control-allow-methods':'POST, OPTIONS'};
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(req.method()!=='POST')return route.fulfill({status:503,headers,body:'Synthetic offline resource'});
  const payload=req.postDataJSON(),rows=Array.isArray(payload)?payload:[payload];rows.forEach((r:any)=>counts.push({method:r.method}));
  if(stall&&rows.some((r:any)=>r.method!=='eth_chainId'))return;
  const result=rows.map((r:any)=>r.method==='eth_chainId'?{jsonrpc:'2.0',id:r.id,result:'0xaa36a7'}:{jsonrpc:'2.0',id:r.id,error:{code:-32603,message:'Synthetic read unavailable'}});
  return route.fulfill({status:200,headers,json:Array.isArray(payload)?result:result[0]});
 });
 await context.addInitScript(({chain,A})=>{
  let currentChain=chain,account=A;const listeners=new Map<string,Set<(v:unknown)=>void>>(),methods:string[]=[];
  const provider={isMetaMask:true,isConnected:()=>true,request:async({method}:{method:string})=>{methods.push(method);if(method==='eth_chainId')return currentChain;if(method==='eth_accounts')return[account];throw Error('Forbidden fake wallet method');},on:(e:string,f:(v:unknown)=>void)=>{const set=listeners.get(e)??new Set();set.add(f);listeners.set(e,set);},removeListener:(e:string,f:(v:unknown)=>void)=>listeners.get(e)?.delete(f)};
  const emit=(e:string,v:unknown)=>{for(const f of [...listeners.get(e)??[]])f(v);};
  Object.defineProperty(window,'ethereum',{configurable:true,value:provider});
  Object.assign(window,{finalUxQA:{chain:(v:string)=>{currentChain=v;emit('chainChanged',v);},account:(v:string)=>{account=v;emit('accountsChanged',[v]);},methods}});
  localStorage.setItem('trustlaunch.onboarding','seen');
 },{chain,A});return counts;
}
for(const width of [390,768,1440])test(`compiled wrong-network notice remains visible and contained at ${width}px`,async({page,context})=>{
 await page.setViewportSize({width,height:900});const counts=await offline(context);
 await page.goto('/sepolia/reviewer');const warning=page.locator('.wallet-network-warning');
 await expect(page.getByRole('heading',{name:'Nhiệm vụ Reviewer',exact:true})).toBeVisible();await expect(warning).toBeVisible();await expect(warning).toContainText('Mạng ứng dụng: Sepolia (11155111)');await expect(warning).toContainText('Mạng ví hiện tại: Base (8453)');
 await expect(page.locator('[data-header-popover="wallet-status"]')).not.toHaveAttribute('open','');
 const controls=await page.locator('.topbar-wallet').boundingBox();
 const boxes=await page.evaluate(()=>{const w=document.querySelector('.wallet-network-warning')!.getBoundingClientRect(),h=document.querySelector('.app-topbar')!.getBoundingClientRect();return{warning:{x:w.x,y:w.y,right:w.right,bottom:w.bottom},header:{y:h.y,bottom:h.bottom},scrollWidth:document.documentElement.scrollWidth,width:innerWidth};});
 await page.screenshot({path:test.info().outputPath(`wrong-network-${width}.png`),fullPage:true});
 expect(controls!.y).toBeGreaterThanOrEqual(boxes.header.y);expect(controls!.y+controls!.height).toBeLessThanOrEqual(boxes.warning.y);expect(boxes.warning.x).toBeGreaterThanOrEqual(0);expect(boxes.warning.right).toBeLessThanOrEqual(width);expect(boxes.warning.y).toBeGreaterThanOrEqual(boxes.header.y);expect(boxes.warning.bottom).toBeLessThanOrEqual(boxes.header.bottom+1);expect(boxes.scrollWidth).toBeLessThanOrEqual(width+1);
 const methods=await page.evaluate(()=>(window as any).finalUxQA.methods);expect(methods.every((m:string)=>['eth_chainId','eth_accounts'].includes(m))).toBe(true);
 await test.info().attach('scope.json',{body:JSON.stringify({synthetic:true,remoteNetworkDispatched:0,interceptedRPC:counts.length,boxes,walletMethods:methods}),contentType:'application/json'});
});
test('compiled Base→Sepolia and account switching reread provider; unavailable RPC produces a visible error',async({page,context})=>{
 await offline(context);await page.goto('/sepolia/reviewer');await expect(page.locator('.wallet-network-warning')).toBeVisible();
 await page.evaluate(()=>{(window as any).finalUxQA.chain('0xaa36a7');});await expect(page.locator('.wallet-network-warning')).toHaveCount(0);
 await expect(page.locator('.task-account-context')).toContainText('Mạng ví: Sepolia');await expect(page.getByRole('alert').filter({hasText:'Chưa đọc được chain'}).first()).toBeVisible({timeout:35000});
 await expect(page.getByText('Đang tải lời mời reviewer...', {exact:true})).toHaveCount(0);
 await page.evaluate(B=>{(window as any).finalUxQA.account(B);},B);await expect(page.locator('.topbar-wallet')).toContainText('0x3Ca4');await expect(page.locator('.task-account-context')).toContainText('0x3Ca4');
 expect(await page.evaluate(()=>(window as any).finalUxQA.methods.every((m:string)=>['eth_chainId','eth_accounts'].includes(m)))).toBe(true);
});
test('compiled stalled account read has its own stage label and ends with a visible timeout',async({page,context})=>{
 await page.clock.install();await offline(context,'0xaa36a7',true);await page.goto('/sepolia/reviewer');await page.clock.runFor(500);
 await expect(page.getByText('Đang đọc trạng thái reviewer...', {exact:true})).toBeVisible();await expect(page.getByText('Đang tải lời mời reviewer...', {exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Dừng tải',exact:true})).toHaveCount(0);
 await page.clock.runFor(31000);await expect(page.getByText('Đang đọc trạng thái reviewer...', {exact:true})).toHaveCount(0);await expect(page.getByRole('alert').filter({hasText:'Chưa đọc được chain'}).first()).toBeVisible();
 expect(await page.evaluate(()=>(window as any).finalUxQA.methods.every((m:string)=>['eth_chainId','eth_accounts'].includes(m)))).toBe(true);
});
