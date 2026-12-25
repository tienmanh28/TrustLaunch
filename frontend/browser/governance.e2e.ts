import {readFileSync} from 'node:fs';import {resolve} from 'node:path';
import {createTestClient,createPublicClient,createWalletClient,encodeFunctionData,getAddress,http,keccak256,toHex,zeroAddress,type Abi,type Address,type Hash,type Hex} from 'viem';import {foundry} from 'viem/chains';
import {test,expect,type Page} from '@playwright/test';
type Fixture={rpcUrl:string;deployer:Address;caller:Address;asset:Address;timed:Address;voting:Address;config:Address;timelock:Address;bootstrap:Address;vesting:{token:Address;vault:Address;beneficiary:Address;allocation:string;end:string};selectors:Record<string,string[]>};
type Control={methods:string[];writes:number;connected:boolean;account:string;chain:string;reject:boolean;emit:(name:string,value:unknown)=>void};
declare global{interface Window{governanceTest:Control;__injected?:number}}
let f:Fixture,client:ReturnType<typeof createTestClient>,checkpoint:Hash;
test.beforeAll(()=>{f=JSON.parse(readFileSync(resolve(import.meta.dirname,'../../.verification/p5-08/browser-fixture.json'),'utf8'));const u=new URL(f.rpcUrl);if(u.hostname!=='127.0.0.1'||u.protocol!=='http:')throw new Error('Owned local fixture only');client=createTestClient({chain:foundry,mode:'anvil',transport:http(f.rpcUrl)});});
test.beforeEach(async()=>{
  const previous=BigInt(await client.request({method:'eth_blockNumber',params:[]}) as Hex);
  if(checkpoint)await client.revert({id:checkpoint});checkpoint=await client.snapshot();
  const now=BigInt(await client.request({method:'eth_blockNumber',params:[]}) as Hex);
  // P5-07 deliberately rejects a shorter head. Mine replacement branch coverage; never disable that guard.
  if(previous>=now)await client.mine({blocks:Number(previous-now+2n)});
});
async function provider(page:Page,connected=true,chain='0x7a69'){
  await page.addInitScript(({f,connected,chain})=>{
    const listeners=new Map<string,Set<(v:unknown)=>void>>();let id=0;
    const c={methods:[] as string[],writes:0,connected,account:f.deployer,chain,reject:false,emit:(n:string,v:unknown)=>{for(const cb of listeners.get(n)??[])cb(v);}};window.governanceTest=c;
    const p={isMetaMask:true,on:(n:string,fn:(v:unknown)=>void)=>{if(!listeners.has(n))listeners.set(n,new Set());listeners.get(n)!.add(fn);},removeListener:(n:string,fn:(v:unknown)=>void)=>listeners.get(n)?.delete(fn),
      request:async({method,params}:{method:string;params?:unknown})=>{
        c.methods.push(method);if(method==='eth_chainId')return c.chain;if(method==='eth_accounts')return c.connected?[c.account]:[];
        if(method==='eth_requestAccounts'){c.connected=true;return[c.account];}
        if(method==='eth_sendTransaction'){
          c.writes++;if(c.reject){c.reject=false;throw{code:4001,message:'Fixture rejected'};}
          const tx=(params as {from:string;to:string;data:string;value?:string}[])[0];
          if(c.chain!=='0x7a69'||tx.from.toLowerCase()!==c.account.toLowerCase()||BigInt(tx.value??'0x0')!==0n||!f.selectors[tx.to.toLowerCase()]?.includes(tx.data.slice(0,10)))throw new Error('Fixture denied unexpected signing payload');
        }else if(!/^eth_(get\w+|call|estimateGas|feeHistory|gasPrice|maxPriorityFeePerGas)$/.test(method))throw new Error('Unexpected wallet method '+method);
        const response=await fetch(f.rpcUrl,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:++id,method,params})});const b=await response.json();if(b.error)throw b.error;return b.result;
      }};Object.defineProperty(window,'ethereum',{value:p,configurable:true});
  },{f,connected,chain});
}
async function open(page:Page){await page.goto('/governance');await expect(page.getByRole('heading',{name:'Governance Dashboard'})).toBeVisible();await expect(page.getByTestId('config-value')).toContainText('20');}
async function confirmed(page:Page){await page.getByRole('button',{name:'Confirm Governance transaction',exact:true}).click();await expect(page.getByText('Receipt/event/canonical state verified',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Refresh Governance',exact:true})).toBeEnabled();}
async function refresh(page:Page){await page.getByRole('button',{name:'Refresh Governance',exact:true}).click();await expect(page.getByRole('button',{name:'Refresh Governance',exact:true})).toBeEnabled();}

test('actual UI delegation -> propose -> vote -> queue -> delay -> execute; API and config agree',async({page,request})=>{
  const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await provider(page);await open(page);await expect(page.getByText('Current delegated voting power: 0 TESTVOTE',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Preview self-delegation',exact:true}).click();await expect(page.getByRole('region',{name:'Governance preview'})).toBeVisible();expect(await page.evaluate(()=>window.governanceTest.writes)).toBe(0);await confirmed(page);
  await expect(page.getByText('Current delegated voting power: 600 TESTVOTE',{exact:true})).toBeVisible();
  const description='<img src=x onerror="window.__injected=1"> local governance';
  await page.getByLabel('Proposal description',{exact:true}).fill(description);await page.getByRole('button',{name:'Preview proposal',exact:true}).click();await expect(page.getByRole('region',{name:'Governance preview'})).toBeVisible();await confirmed(page);
  await page.getByRole('link',{name:/^Proposal [0-9]+$/}).first().click();await expect(page.getByRole('button',{name:'Vote For',exact:true})).toBeVisible();
  expect(await page.locator('img[src="x"]').count()).toBe(0);expect(await page.evaluate(()=>window.__injected)).toBeUndefined();
  await client.mine({blocks:2});await refresh(page);await expect(page.getByRole('button',{name:'Vote For',exact:true})).toBeEnabled();
  await page.getByRole('button',{name:'Vote For',exact:true}).click();await expect(page.getByRole('region',{name:'Governance preview'})).toContainText('Vote: For');await confirmed(page);
  await expect(page.getByRole('button',{name:'Vote For',exact:true})).toBeDisabled();
  await client.mine({blocks:25});await refresh(page);await expect(page.getByRole('button',{name:'Xếp hàng đề xuất (queue)',exact:true})).toBeEnabled();
  await page.getByRole('button',{name:'Xếp hàng đề xuất (queue)',exact:true}).click();await expect(page.getByRole('region',{name:'Governance preview'})).toBeVisible();await confirmed(page);
  await expect(page.getByRole('button',{name:'Thực thi đề xuất (execute)',exact:true})).toBeDisabled();
  const id=new URL(page.url()).pathname.split('/').at(-1)!;
  let api=await (await request.get(`/api/governance/proposals/${f.timed}/${id}`)).json();expect(api.data.state).toBe('Queued');
  await client.setNextBlockTimestamp({timestamp:BigInt(api.data.eta)});await client.mine({blocks:1});await refresh(page);
  await expect(page.getByRole('button',{name:'Thực thi đề xuất (execute)',exact:true})).toBeEnabled();await page.getByRole('button',{name:'Thực thi đề xuất (execute)',exact:true}).click();
  await expect(page.getByRole('region',{name:'Governance preview'})).toContainText('20 → 30');await confirmed(page);
  await expect(page.getByTestId('config-value')).toContainText('30');await expect(page.getByRole('button',{name:'Thực thi đề xuất (execute)',exact:true})).toBeDisabled();
  api=await (await request.get(`/api/governance/proposals/${f.timed}/${id}`)).json();expect(api.data.state).toBe('Executed');expect(api.data.operation.done).toBe(true);
  expect(api.data.votes.for).toBe((600n*10n**18n).toString());expect(await page.evaluate(()=>window.governanceTest.writes)).toBe(5);
  expect((await page.evaluate(()=>window.governanceTest.methods)).filter(x=>x==='eth_requestAccounts')).toEqual([]);
  await page.reload();await expect(page.getByTestId('config-value')).toContainText('30');expect(errors).toEqual([]);
});

test('disconnected and wrong-chain wallets cannot prepare writes; connect is explicit',async({page})=>{
  await provider(page,false);await open(page);await expect(page.getByRole('button',{name:'Preview proposal',exact:true})).toBeDisabled();
  expect(await page.evaluate(()=>window.governanceTest.methods.includes('eth_requestAccounts'))).toBe(false);
  await page.getByRole('button',{name:'Connect local wallet',exact:true}).click();await expect(page.getByRole('button',{name:'Preview self-delegation',exact:true})).toBeEnabled();
  await page.evaluate(()=>{window.governanceTest.chain='0xaa36a7';window.governanceTest.emit('chainChanged','0xaa36a7');});
  await expect(page.getByText('Wrong chain; dùng Anvil 31337.',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Preview proposal',exact:true})).toBeDisabled();expect(await page.evaluate(()=>window.governanceTest.writes)).toBe(0);
});
test('rejection and account switch invalidate preview without automatic retry',async({page})=>{
  await provider(page);await open(page);await page.getByRole('button',{name:'Preview self-delegation',exact:true}).click();await expect(page.getByRole('region',{name:'Governance preview'})).toBeVisible();
  await page.evaluate(()=>{window.governanceTest.reject=true;});await page.getByRole('button',{name:'Confirm Governance transaction',exact:true}).click();
  await expect(page.getByText('Wallet rejected transaction',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Preview self-delegation',exact:true}).click();await expect(page.getByRole('region',{name:'Governance preview'})).toBeVisible();
  await page.evaluate(caller=>{window.governanceTest.account=caller;window.governanceTest.emit('accountsChanged',[caller]);},f.caller);
  await expect(page.getByRole('region',{name:'Governance preview'})).toHaveCount(0);expect(await page.evaluate(()=>window.governanceTest.writes)).toBe(1);
});
test('API503 clears stale data; pending hash survives reload and can reconcile read-only',async({page})=>{
  await provider(page);await open(page);await page.route('**/api/governance/**',r=>r.fulfill({status:503,contentType:'application/json',body:'{"status":"unavailable"}'}));
  await refresh(page);await expect(page.getByRole('alert')).toContainText('unavailable');await expect(page.getByTestId('config-value')).toHaveCount(0);
  await page.unrouteAll();await refresh(page);await expect(page.getByTestId('config-value')).toContainText('20');
  await page.route(f.rpcUrl,async r=>{const b=r.request().postDataJSON();if(b?.method==='eth_getTransactionReceipt')return r.fulfill({contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify({jsonrpc:'2.0',id:b.id,result:null})});return r.continue();});
  await page.getByRole('button',{name:'Preview self-delegation',exact:true}).click();await page.getByRole('button',{name:'Confirm Governance transaction',exact:true}).click();
  await expect(page.getByRole('region',{name:'Governance transaction'})).toContainText(/Transaction pending|Receipt\/state chưa rõ/);await page.reload();
  await expect(page.getByRole('button',{name:'Reconcile Governance receipt',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Preview proposal',exact:true})).toBeDisabled();
  await page.unrouteAll();
  await page.getByRole('button',{name:'Reconcile Governance receipt',exact:true}).click();await expect(page.getByText('Receipt/event/canonical state verified',{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>window.governanceTest.writes)).toBe(0); // Reloaded provider did not send another transaction.
});
test('invalid size is blocked; voting-only detail has no execution and zero snapshot power cannot vote',async({page})=>{
  await provider(page);await open(page);await page.getByLabel('Governor mode',{exact:true}).selectOption(getAddress(f.voting));
  await expect(page.getByRole('button',{name:'Preview proposal',exact:true})).toBeEnabled();
  await page.getByLabel('Proposed page size',{exact:true}).fill('101');await page.getByLabel('Proposal description',{exact:true}).fill('voting only local signal');
  await page.getByRole('button',{name:'Preview proposal',exact:true}).click();await expect(page.getByRole('alert')).toContainText('từ 1 đến 100');expect(await page.evaluate(()=>window.governanceTest.writes)).toBe(0);
  await page.getByLabel('Proposed page size',{exact:true}).fill('30');await page.getByRole('button',{name:'Preview proposal',exact:true}).click();await confirmed(page);
  await page.getByRole('link',{name:/^Proposal [0-9]+$/}).first().click();await client.mine({blocks:2});await refresh(page);
  await expect(page.getByText('State: Active',{exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Vote For',exact:true})).toBeDisabled();
  await expect(page.getByRole('button',{name:'Xếp hàng đề xuất (queue)',exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Thực thi đề xuất (execute)',exact:true})).toHaveCount(0);
});
test('development routes refresh and mobile navigation remain read-only until explicit action',async({page})=>{
  await provider(page);await open(page);await page.getByRole('link',{name:'Proposals',exact:true}).click();await expect(page).toHaveURL(/\/governance\/proposals$/);
  await page.reload();await expect(page.getByTestId('config-value')).toContainText('20');
  const toggle=page.getByRole('button',{name:'Mở thanh điều hướng',exact:true});await toggle.click();
  await page.getByRole('link',{name:'Bỏ phiếu quản trị · chạy trên máy',exact:true}).click();await expect(page).toHaveURL(/\/governance$/);await expect(toggle).toHaveAttribute('aria-expanded','false');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(await page.evaluate(()=>window.governanceTest.writes)).toBe(0);expect(await page.evaluate(()=>window.governanceTest.methods.includes('eth_requestAccounts'))).toBe(false);
});

test('P5-09 consolidated token/vesting + governance + custody boundaries + API/frontend on ONE Anvil',async({page,request},info)=>{
  const rpc=createPublicClient({chain:foundry,transport:http(f.rpcUrl)}),wallet=createWalletClient({chain:foundry,transport:http(f.rpcUrl)});
  const artifact=(name:string)=>JSON.parse(readFileSync(resolve(import.meta.dirname,`../../contracts/out/${name}.sol/${name}.json`),'utf8')) as {abi:Abi;bytecode:{object:Hex}};
  const read=(to:Address,name:string,fn:string,args:readonly unknown[]=[])=>rpc.readContract({address:to,abi:artifact(name).abi,functionName:fn,args});
  const proof:Record<string,unknown>={chainId:31337,ownedFixture:true,localOnly:true};
  await provider(page);
  await test.step('exact-funded immutable vesting: UI claim, beneficiary accounting and double-claim denial',async()=>{
    expect(await read(f.vesting.vault,'ProjectVestingVault','funded')).toBe(true);
    expect(await read(f.vesting.vault,'ProjectVestingVault','fundedAllocation')).toBe(BigInt(f.vesting.allocation));
    expect(await read(f.vesting.token,'ProjectToken','allowance',[f.deployer,f.vesting.vault])).toBe(0n);
    await client.setNextBlockTimestamp({timestamp:BigInt(f.vesting.end)});await client.mine({blocks:1});
    expect(await read(f.vesting.vault,'ProjectVestingVault','vestedAmount',[BigInt(f.vesting.end)])).toBe(BigInt(f.vesting.allocation));
    await page.goto('/sepolia/vesting');await expect(page.getByTestId('total-allocation')).toContainText('1000 CLM');
    await page.getByRole('button',{name:'Chuẩn bị claim',exact:true}).click();await expect(page.getByRole('region',{name:'Claim preview'})).toBeVisible();
    await page.getByRole('button',{name:'Xác nhận gửi claim',exact:true}).click();await expect(page.getByText('Receipt, Claimed event và state đã xác minh',{exact:true})).toBeVisible();
    await expect(page.getByTestId('released')).toHaveText('1000 CLM');await expect(page.getByTestId('beneficiary-balance')).toHaveText('1000 CLM');
    expect(await read(f.vesting.vault,'ProjectVestingVault','released')).toBe(BigInt(f.vesting.allocation));
    expect(await read(f.vesting.token,'ProjectToken','balanceOf',[f.vesting.beneficiary])).toBe(BigInt(f.vesting.allocation));
    await expect(rpc.simulateContract({address:f.vesting.vault,abi:artifact('ProjectVestingVault').abi,functionName:'claim',account:f.deployer})).rejects.toThrow(/NothingToRelease/);
    proof.vesting={allocation:f.vesting.allocation,released:f.vesting.allocation,beneficiaryBalance:f.vesting.allocation,remainingVaultBalance:'0',doubleClaim:'reverted NothingToRelease',walletWrites:await page.evaluate(()=>window.governanceTest.writes)};
  });
  await test.step('bootstrap final roles and no remaining deployer/admin/open-role authority',async()=>{
    for(const name of ['PROPOSER_ROLE','EXECUTOR_ROLE','CANCELLER_ROLE']){
      const role=await read(f.timelock,'TimelockController',name);
      expect(await read(f.timelock,'TimelockController','hasRole',[role,f.timed])).toBe(true);
      for(const a of [f.deployer,f.bootstrap,zeroAddress])expect(await read(f.timelock,'TimelockController','hasRole',[role,a])).toBe(false);
    }
    const admin=await read(f.timelock,'TimelockController','DEFAULT_ADMIN_ROLE');
    expect(await read(f.timelock,'TimelockController','hasRole',[admin,f.timelock])).toBe(true);
    for(const a of [f.deployer,f.bootstrap,f.timed])expect(await read(f.timelock,'TimelockController','hasRole',[admin,a])).toBe(false);
    proof.roles='Governor-only proposer/executor/canceller; self-admin Timelock; no deployer/bootstrap/open roles';
  });
  let escrow:Address,funding:Address;
  await test.step('cross-module attacks fail at propose/queue/execute and direct Timelock surfaces',async()=>{
    const deploy=async(name:string,args:readonly unknown[])=>{const a=artifact(name),h=await wallet.deployContract({abi:a.abi,bytecode:a.bytecode.object,args,account:f.deployer}),r=await rpc.waitForTransactionReceipt({hash:h});expect(r.status).toBe('success');return r.contractAddress!;};
    funding=await deploy('MockUSDC',[1000_000_000n]);const now=(await rpc.getBlock()).timestamp;
    escrow=await deploy('MilestoneEscrow',[funding,f.caller,f.vesting.beneficiary,1000_000_000n,now+86400n,86400n,86400n,[[1000_000_000n,now+30n*86400n,keccak256(toHex('unchanged milestone'))]]]);
    for(const [to,name,fn,args]of [[funding,'MockUSDC','approve',[escrow,1000_000_000n]],[escrow,'MilestoneEscrow','contribute',[1000_000_000n]]] as const){const hash=await wallet.writeContract({address:to,abi:artifact(name).abi,functionName:fn,args,account:f.deployer});expect((await rpc.waitForTransactionReceipt({hash})).status).toBe('success');}
    const attacks=[{target:f.vesting.token,data:encodeFunctionData({abi:artifact('ProjectToken').abi,functionName:'approve',args:[f.timed,1n]})},
      {target:f.vesting.vault,data:encodeFunctionData({abi:artifact('ProjectVestingVault').abi,functionName:'claim'})},
      {target:escrow,data:encodeFunctionData({abi:artifact('MilestoneEscrow').abi,functionName:'withdrawReleasedFunds'})},
      {target:f.timelock,data:encodeFunctionData({abi:artifact('TimelockController').abi,functionName:'updateDelay',args:[0n]})}];
    for(const attack of attacks)for(const fn of ['propose','queue','execute'])await expect(rpc.simulateContract({address:f.timed,abi:artifact('TimelockedProtocolGovernor').abi,functionName:fn,
      args:[[attack.target],[0n],[attack.data],fn==='propose'?'P509 denied target':keccak256(toHex('P509 denied target'))],account:f.deployer})).rejects.toThrow(/InvalidSandboxOperation/);
    for(const fn of ['schedule','scheduleBatch','execute','executeBatch'])await expect(rpc.simulateContract({address:f.timelock,abi:artifact('TimelockController').abi,functionName:fn,
      args:fn.includes('Batch')?[[f.config],[0n],[attacks[0].data],`0x${'0'.repeat(64)}`,`0x${'0'.repeat(64)}`,...(fn==='scheduleBatch'?[3600n]:[])]:[f.config,0n,attacks[0].data,`0x${'0'.repeat(64)}`,`0x${'0'.repeat(64)}`,...(fn==='schedule'?[3600n]:[])],account:f.deployer})).rejects.toThrow(/AccessControlUnauthorizedAccount/);
    proof.deniedAttacks={GovernorPaths:12,directTimelockPaths:4,all:'reverted in simulation; no attack transaction broadcast'};
  });
  let id:string;
  await test.step('wallet UI delegate/propose/snapshot-vote/queue/ETA/execute20->30',async()=>{
    await open(page);await page.getByRole('button',{name:'Preview self-delegation',exact:true}).click();await confirmed(page);
    await page.getByLabel('Proposal description',{exact:true}).fill('P509 consolidated sandbox20 to30');await page.getByRole('button',{name:'Preview proposal',exact:true}).click();await confirmed(page);
    await page.getByRole('link',{name:/^Proposal [0-9]+$/}).first().click();id=new URL(page.url()).pathname.split('/').at(-1)!;
    await client.mine({blocks:2});await refresh(page);await page.getByRole('button',{name:'Vote For',exact:true}).click();await confirmed(page);
    await client.mine({blocks:25});await refresh(page);await page.getByRole('button',{name:'Xếp hàng đề xuất (queue)',exact:true}).click();await confirmed(page);
    await expect(page.getByRole('button',{name:'Thực thi đề xuất (execute)',exact:true})).toBeDisabled();
    let api=await(await request.get(`/api/governance/proposals/${f.timed}/${id}`)).json();expect(api.data.state).toBe('Queued');expect(BigInt(api.data.votes.for)).toBeGreaterThanOrEqual(BigInt(api.data.quorum));
    const payload=[f.config],values=[0n],data=[encodeFunctionData({abi:artifact('SandboxGovernanceConfig').abi,functionName:'setDisplayPageSize',args:[30n]})],descriptionHash=keccak256(toHex('P509 consolidated sandbox20 to30'));
    await expect(rpc.simulateContract({address:f.timed,abi:artifact('TimelockedProtocolGovernor').abi,functionName:'execute',args:[payload,values,data,descriptionHash],account:f.deployer})).rejects.toThrow();
    expect(await read(f.config,'SandboxGovernanceConfig','displayPageSize')).toBe(20n);
    await client.setNextBlockTimestamp({timestamp:BigInt(api.data.eta)});await client.mine({blocks:1});await refresh(page);
    await page.getByRole('button',{name:'Thực thi đề xuất (execute)',exact:true}).click();await confirmed(page);
    await expect(page.getByTestId('config-value')).toContainText('30');await expect(page.getByRole('button',{name:'Thực thi đề xuất (execute)',exact:true})).toBeDisabled();
    api=await(await request.get(`/api/governance/proposals/${f.timed}/${id}`)).json();expect(api.data.state).toBe('Executed');expect(api.data.operation.done).toBe(true);
    expect(await read(f.timed,'TimelockedProtocolGovernor','state',[BigInt(id)])).toBe(7);expect(await read(f.timelock,'TimelockController','isOperationDone',[api.data.operation.id])).toBe(true);
    expect(await read(f.config,'SandboxGovernanceConfig','displayPageSize')).toBe(30n);
    await expect(rpc.simulateContract({address:f.timed,abi:artifact('TimelockedProtocolGovernor').abi,functionName:'execute',args:[payload,values,data,descriptionHash],account:f.deployer})).rejects.toThrow(/GovernorUnexpectedProposalState/);
    proof.governance={proposalId:id,operationId:api.data.operation.id,config:'20 -> 30',state:'Executed',done:true,forVotes:api.data.votes.for,quorum:api.data.quorum,duplicateExecute:'reverted',APIAndFrontendAndGettersAgree:true};
  });
  await test.step('financial custody and allowances remain unchanged; evidence',async()=>{
    expect(await read(funding!,'MockUSDC','balanceOf',[escrow!])).toBe(1000_000_000n);
    for(const fn of ['totalCreatorWithdrawn','totalRefunded','totalReleaseCredited','refundPool'])expect(await read(escrow!,'MilestoneEscrow',fn)).toBe(0n);
    expect(await read(escrow!,'MilestoneEscrow','currentMilestoneId')).toBe(0n);
    expect(await read(f.vesting.token,'ProjectToken','totalSupply')).toBe(10n*BigInt(f.vesting.allocation));
    expect(await read(f.vesting.vault,'ProjectVestingVault','allocation')).toBe(BigInt(f.vesting.allocation));
    expect(getAddress(await read(f.vesting.vault,'ProjectVestingVault','beneficiary') as Address)).toBe(getAddress(f.vesting.beneficiary));
    expect(await read(f.vesting.token,'ProjectToken','allowance',[f.vesting.vault,f.timed])).toBe(0n);
    const governanceWrites=await page.evaluate(()=>window.governanceTest.writes);expect(governanceWrites).toBe(5);
    expect((proof.vesting as {walletWrites:number}).walletWrites).toBe(1);expect((proof.vesting as {walletWrites:number}).walletWrites+governanceWrites).toBe(6);proof.totalUIWrites=6;
    expect(await page.evaluate(()=>window.governanceTest.methods.includes('eth_requestAccounts'))).toBe(false);
    proof.custody='escrow1000 USDC unchanged, no release/refund; token supply/allocation/beneficiary/allowances unchanged';
    await info.attach('P509-consolidated-canonical-proof',{body:JSON.stringify(proof,null,2),contentType:'application/json'});
  });
});
