import {test,expect} from '@playwright/test';
const account='0x1111111111111111111111111111111111111111';
test('compiled header preserves explicit disconnect after pending permission settles',async({page,context})=>{
 const forbidden:string[]=[];
 await context.route('**/*',async route=>{
  if(new URL(route.request().url()).origin==='http://127.0.0.1:4312')return route.continue();
  forbidden.push(route.request().url());return route.abort();
 });
 await context.addInitScript(({account})=>{
  const listeners=new Map<string,Set<(v:unknown)=>void>>();
  let finish!:(v:string[])=>void,permissions=0;
  const provider={isMetaMask:true,isConnected:()=>true,
   request:async({method}:{method:string})=>{
    if(method==='eth_chainId')return '0xaa36a7';
    if(method==='eth_accounts')return [account];
    if(method==='eth_requestAccounts'){++permissions;return await new Promise<string[]>(r=>{finish=r;});}
    throw Error('No financial method allowed: '+method);
   },on:(n:string,f:(v:unknown)=>void)=>{const s=listeners.get(n)??new Set();s.add(f);listeners.set(n,s);},removeListener:(n:string,f:(v:unknown)=>void)=>listeners.get(n)?.delete(f)};
  Object.defineProperty(window,'ethereum',{value:provider,configurable:true});
  Object.assign(window,{fakeSessionQA:{permissions:()=>permissions,finish:()=>finish([account])}});
 },{account});
 await page.goto('/sepolia/reviewer');
 const connect=page.locator('.topbar-wallet');await expect(connect).toContainText('0x1111');
 await connect.click();await expect(connect).toContainText('Đang chờ');
 // The pending label can render before eth_requestAccounts reaches the provider; wait until it has, so the
 // disconnect below races a genuinely pending wallet prompt (the scenario under test) and finish() is defined.
 await expect.poll(()=>page.evaluate(()=>(window as unknown as {fakeSessionQA:{permissions:()=>number}}).fakeSessionQA.permissions())).toBe(1);
 await page.locator('.wallet-status-heading').click();
 await page.locator('.wallet-status-disconnect').click();
 await page.evaluate(()=>{(window as unknown as {fakeSessionQA:{finish:()=>void}}).fakeSessionQA.finish();});
 await expect(connect).toHaveText('Kết nối ví');await expect(connect).toBeEnabled();
 await expect(page.locator('.wallet-status-disconnect')).toHaveCount(0);
 expect(await page.evaluate(()=>(window as unknown as {fakeSessionQA:{permissions:()=>number}}).fakeSessionQA.permissions())).toBe(1);
 await page.screenshot({path:test.info().outputPath('compiled-disconnected.png'),fullPage:true});
 await test.info().attach('scope.json',{body:JSON.stringify({scope:'Compiled header with fake EIP1193 only; public RPC aborted; no real extension, wallet, financial or G3 acceptance',remoteRequestsInterceptedAndAborted:forbidden.length}),contentType:'application/json'});
});
