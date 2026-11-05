import {test,expect} from '@playwright/test';
test('Owner account selection stays explicit; profile/ledger/session guards remain fail closed',async({page,request})=>{
 const errors:string[]=[],external:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:4337/'))external.push(r.url());});
 await page.addInitScript(()=>{const w=window as any;w.calls=[];w.account='0x1111111111111111111111111111111111111111';w.chain='0xaa36a7';w.events={};w.ethereum={isMetaMask:true,request:async({method}:{method:string})=>{w.calls.push(method);if(method==='eth_requestAccounts'||method==='eth_accounts')return [w.account];if(method==='eth_chainId')return w.chain;throw Error('Unexpected wallet method');},on:(event:string,fn:any)=>{w.events[event]=fn;},removeListener:(event:string)=>{delete w.events[event];}};});
 await page.goto('/');await expect(page).toHaveTitle('Phase 5 Sepolia — Owner readiness');expect(await page.evaluate(()=>(window as any).calls)).toEqual([]);
 await page.getByRole('button',{name:'Read readiness',exact:true}).click();await expect(page.locator('#report')).toContainText('11155111');await expect(page.locator('#report')).toContainText('"roles": "PENDING"');
 await page.getByRole('button',{name:'Prepare unsigned preview'}).click();await expect(page.locator('#report')).toContainText('BLOCKED');expect(await page.evaluate(()=>(window as any).calls)).toEqual([]);
 await page.getByRole('button',{name:'Connect account for D',exact:true}).click();await expect(page.locator('#role-D')).toHaveValue('0x1111111111111111111111111111111111111111');
 await page.evaluate(()=>{const w=window as any;w.account='0x2222222222222222222222222222222222222222';w.events.accountsChanged?.([w.account]);});
 await page.getByRole('button',{name:'Connect account for B',exact:true}).click();await expect(page.locator('#role-B')).toHaveValue('0x2222222222222222222222222222222222222222');
 await page.evaluate(()=>{const w=window as any;w.chain='0x1';w.events.chainChanged?.('0x1');});await page.getByRole('button',{name:'Connect account for V',exact:true}).click();await expect(page.locator('#report')).toContainText('BLOCKED');
 expect(await page.evaluate(()=>(window as any).calls)).not.toContain('wallet_switchEthereumChain');
 await page.evaluate(()=>{const w=window as any;w.chain='0xaa36a7';w.account='0x3333333333333333333333333333333333333333';});await page.getByRole('button',{name:'Connect account for V',exact:true}).click();await expect(page.locator('#role-V')).toHaveValue('0x3333333333333333333333333333333333333333');
 await page.getByRole('button',{name:'Confirm public roles'}).click();await expect(page.locator('#report')).toContainText('DENIED');
 await page.locator('#ownership').check();await page.locator('#testOnly').check();await page.getByRole('button',{name:'Confirm public roles'}).click();await expect(page.locator('#report')).toContainText('OWNER_ATTESTED_NOT_CRYPTOGRAPHICALLY_PROVEN');await expect(page.locator('#report')).toContainText('"fixtureSession": true');
 await page.locator('#t0').fill('2030-01-01T00:00:00Z');await page.getByRole('button',{name:'Generate proposed window'}).click();await expect(page.locator('#report')).toContainText('PROPOSED_REQUIRES_OWNER_WINDOW_APPROVAL');await expect(page.locator('#report')).toContainText('2030-01-01T07:00:00+07:00');
 await page.getByRole('button',{name:'Prepare unsigned preview'}).click();await expect(page.locator('#report')).toContainText('BLOCKED'); // fixture denies upstream; no real address is queried
 await page.getByRole('button',{name:'Record unknown submission'}).click();await expect(page.locator('#report')).toContainText('BLOCKED');
 const count=await page.evaluate(()=>(window as any).calls.length);await page.evaluate(()=>(window as any).events.chainChanged?.('0x1'));await expect(page.locator('#report')).toContainText('SESSION_INVALIDATED');expect(await page.evaluate(()=>(window as any).calls.length)).toBe(count);
 for(const method of await page.evaluate(()=>(window as any).calls))expect(['eth_requestAccounts','eth_accounts','eth_chainId']).toContain(method);
 await page.reload();expect(await page.evaluate(()=>(window as any).calls)).toEqual([]);await expect(page.getByRole('button',{name:'Connect account for D',exact:true})).toBeVisible();
 for(const route of ['/api/phase5/send','/api/phase5/sign','/api/phase5/fund','/fund','/.env'])expect((await request.get(route)).status()).toBe(403);
 expect((await request.post('/api/phase5/roles',{data:{}})).status()).toBe(403);expect((await request.post('/api/phase5/roles',{headers:{Origin:'https://evil.example'},data:{}})).status()).toBe(403);expect((await request.get('/',{headers:{Host:'evil.example:4337'}})).status()).toBe(403);
 expect(await page.getByRole('button',{name:/sign transaction|send transaction|fund wallet/i}).count()).toBe(0);expect(errors).toEqual([]);expect(external).toEqual([]);
});
