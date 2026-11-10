import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createTestClient, http, type Address, type Hash} from 'viem';
import {foundry} from 'viem/chains';
import {test,expect,type Page} from '@playwright/test';

type Fixture={chainId:31337;rpcUrl:string;vault:Address;token:Address;caller:Address;beneficiary:Address;deployer:Address;allocation:string;start:string;cliff:string;end:string};
type Controller={methods:string[];writes:number;account:string;connected:boolean;chain:string;reject:boolean;emit:(name:string,value:unknown)=>void};
declare global {interface Window {vestingTest:Controller}}
let f:Fixture, client:ReturnType<typeof createTestClient>, checkpoint:Hash;
test.beforeAll(()=>{
  f=JSON.parse(readFileSync(resolve(import.meta.dirname,'../../.verification/p5-04/browser-fixture.json'),'utf8'));
  const u=new URL(f.rpcUrl);if(f.chainId!==31337||u.protocol!=='http:'||u.hostname!=='127.0.0.1')throw new Error('Only owned local Anvil fixture allowed');
  client=createTestClient({chain:foundry,mode:'anvil',transport:http(f.rpcUrl)});
});
test.beforeEach(async()=>{if(checkpoint)await client.revert({id:checkpoint});checkpoint=await client.snapshot();});
async function advance(at:string){await client.setNextBlockTimestamp({timestamp:BigInt(at)});await client.mine({blocks:1});}
async function provider(page:Page,connected=true){
  await page.addInitScript(({f,connected})=>{
    const listeners=new Map<string,Set<(v:unknown)=>void>>();let id=0;
    const control={methods:[] as string[],writes:0,account:f.caller,connected,chain:'0x7a69',reject:false,
      emit:(name:string,value:unknown)=>{for(const cb of listeners.get(name)??[])cb(value);}};
    window.vestingTest=control;
    const injected={isMetaMask:true,isConnected:()=>true,
      on:(n:string,cb:(v:unknown)=>void)=>{if(!listeners.has(n))listeners.set(n,new Set());listeners.get(n)!.add(cb);},
      removeListener:(n:string,cb:(v:unknown)=>void)=>listeners.get(n)?.delete(cb),
      request:async({method,params}:{method:string;params?:unknown})=>{
        control.methods.push(method);
        if(method==='eth_chainId')return control.chain;
        if(method==='eth_accounts')return control.connected?[control.account]:[];
        if(method==='eth_requestAccounts'){control.connected=true;return[control.account];}
        if(method==='eth_sendTransaction'){
          control.writes++;
          if(control.reject){control.reject=false;throw{code:4001,message:'Fixture wallet rejected'};}
          const tx=(params as {to:string;from:string;data:string;value?:string}[])[0];
          if(control.chain!=='0x7a69'||tx.to.toLowerCase()!==f.vault.toLowerCase()||tx.from.toLowerCase()!==control.account.toLowerCase()||tx.data!=='0x4e71d92d'||BigInt(tx.value??'0x0')!==0n)throw new Error('Fixture blocked unexpected signing payload');
        }else if(!/^eth_(get\w+|call|estimateGas|feeHistory|gasPrice|maxPriorityFeePerGas)$/.test(method))throw new Error('Fixture blocked unknown wallet method '+method);
        const response=await fetch(f.rpcUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:++id,method,params})});
        const body=await response.json();if(body.error)throw body.error;return body.result;
      }};
    Object.defineProperty(window,'ethereum',{value:injected,configurable:true});
  },{f,connected});
}
async function open(page:Page){await page.goto('/sepolia/vesting');await expect(page.getByRole('heading',{name:'Token Vesting Dashboard'})).toBeVisible();await expect(page.getByTestId('total-allocation')).toContainText('1000 CLM');}
async function prepare(page:Page){await page.getByRole('button',{name:'Chuẩn bị claim',exact:true}).click();await expect(page.getByRole('region',{name:'Claim preview'})).toBeVisible();}
const confirm=(page:Page)=>page.getByRole('button',{name:'Xác nhận gửi claim',exact:true}).click();
test('before-cliff snapshot, reload and mobile layout have no automatic wallet prompt or write',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await provider(page);await open(page);
  await expect(page.getByText('Chưa tới mốc cliff',{exact:false})).toBeVisible();await expect(page.getByRole('button',{name:'Chuẩn bị claim',exact:true})).toBeDisabled();
  await page.reload();await expect(page.getByTestId('total-allocation')).toContainText('1000 CLM');
  expect(await page.evaluate(()=>window.vestingTest.methods.filter(x=>x==='eth_requestAccounts'||x==='eth_sendTransaction'))).toEqual([]);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);expect(errors).toEqual([]);
});
test('disconnected and wrong-network wallets require explicit correction',async({page})=>{
  await advance(f.cliff);await provider(page,false);await open(page);await expect(page.getByRole('button',{name:'Chuẩn bị claim',exact:true})).toBeDisabled();
  await page.getByRole('button',{name:'Kết nối ví Anvil',exact:true}).click();await expect(page.getByRole('button',{name:'Chuẩn bị claim',exact:true})).toBeEnabled();
  await page.evaluate(()=>{window.vestingTest.chain='0xaa36a7';window.vestingTest.emit('chainChanged','0xaa36a7');});
  await expect(page.getByText('Sai mạng ví.',{exact:false})).toBeVisible();await expect(page.getByRole('button',{name:'Chuẩn bị claim',exact:true})).toBeDisabled();
  expect(await page.evaluate(()=>window.vestingTest.writes)).toBe(0);
});
test('partial permissionless claim has real receipt and beneficiary payout without approval',async({page})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});await advance(f.cliff);await provider(page);await open(page);await prepare(page);
  await expect(page.getByRole('region',{name:'Claim preview'})).toContainText(f.beneficiary);expect(f.caller.toLowerCase()).not.toBe(f.beneficiary.toLowerCase());
  await confirm(page);await expect(page.getByText('Receipt, Claimed event và state đã xác minh',{exact:true})).toBeVisible();
  await expect(page.getByTestId('released')).not.toHaveText('0 CLM');
  expect(await page.getByTestId('released').textContent()).toBe(await page.getByTestId('beneficiary-balance').textContent());
  expect(await page.evaluate(()=>window.vestingTest.writes)).toBe(1);expect(await page.evaluate(()=>window.vestingTest.methods.some(x=>/sign|sendCalls|Permissions/i.test(x)))).toBe(false);expect(errors).toEqual([]);
});
test('fully vested claim drains allocation and prevents repeated claim',async({page})=>{
  await advance(f.end);await provider(page);await open(page);await prepare(page);await confirm(page);
  await expect(page.getByTestId('released')).toHaveText('1000 CLM');await expect(page.getByTestId('beneficiary-balance')).toHaveText('1000 CLM');
  await expect(page.getByRole('button',{name:'Chuẩn bị claim',exact:true})).toBeDisabled();expect(await page.evaluate(()=>window.vestingTest.writes)).toBe(1);
});
test('wallet rejection never reports successful payout',async({page})=>{
  await advance(f.cliff);await provider(page);await open(page);await prepare(page);await page.evaluate(()=>{window.vestingTest.reject=true;});await confirm(page);
  await expect(page.getByText('Bạn đã từ chối giao dịch trong ví',{exact:true})).toBeVisible();await expect(page.getByTestId('released')).toHaveText('0 CLM');
  await expect(page.getByText('Receipt, Claimed event và state đã xác minh',{exact:true})).toHaveCount(0);
});
test('pending receipt survives refresh and is reconciled without a second send',async({page,context})=>{
  await advance(f.cliff);let hold=true;
  await context.route(f.rpcUrl,async route=>{
    const body=route.request().postDataJSON();
    if(hold&&body.method==='eth_getTransactionReceipt')return route.fulfill({json:{jsonrpc:'2.0',id:body.id,error:{code:-32000,message:'Fixture receipt pending'}},headers:{'Access-Control-Allow-Origin':'*'}});
    return route.continue();
  });
  await provider(page);await open(page);await prepare(page);await confirm(page);
  await expect(page.getByText('Transaction hash:',{exact:false})).toBeVisible();await page.reload();await expect(page.getByRole('button',{name:'Đối chiếu receipt đã gửi'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Chuẩn bị claim',exact:true})).toBeDisabled();hold=false;
  await page.getByRole('button',{name:'Đối chiếu receipt đã gửi'}).click();await expect(page.getByText('Receipt, Claimed event và state đã xác minh',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>window.vestingTest.writes)).toBe(0); // Reloaded provider performed recovery reads only.
});
test('account or chain change invalidates unsigned preview',async({page})=>{
  await advance(f.cliff);await provider(page);await open(page);await prepare(page);
  await page.evaluate(account=>{window.vestingTest.account=account;window.vestingTest.emit('accountsChanged',[account]);},f.deployer);
  await expect(page.getByRole('region',{name:'Claim preview'})).toHaveCount(0);expect(await page.evaluate(()=>window.vestingTest.writes)).toBe(0);
});
test('unavailable RPC disables the claim and shows an accurate error',async({page,context})=>{
  await context.route(f.rpcUrl,route=>route.abort('connectionfailed'));await provider(page);await page.goto('/sepolia/vesting');
  await expect(page.getByText('RPC/state chưa xác minh được.',{exact:false})).toBeVisible();await expect(page.getByRole('region',{name:'Claim preview'})).toHaveCount(0);expect(await page.evaluate(()=>window.vestingTest.writes)).toBe(0);
});
