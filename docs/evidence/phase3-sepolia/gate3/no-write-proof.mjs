import {createServer} from '../../../../frontend/node_modules/vite/dist/node/index.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const base=new URL('./',import.meta.url);const json=name=>JSON.parse(fs.readFileSync(new URL(name,base)));
const before=json('fresh-before.json'),after=json('fresh-after.json'),browser=json('browser-fresh-result.json');
const stringify=x=>JSON.stringify(x,(_,v)=>typeof v==='bigint'?String(v):v,2)+'\n';
assert.equal(browser.status,'PASS');
const safe=['eth_chainId','eth_blockNumber','eth_getBlockByNumber','eth_getCode','eth_call','eth_getLogs','eth_getTransactionCount'];
for(const file of ['fresh-before.json.rpc.json','fresh-after.json.rpc.json'])assert(json(file).every(r=>safe.includes(r.method)&&!r.error));
assert(browser.rpc.every(r=>safe.includes(r.method)&&!r.error));
assert(browser.wallet.every(m=>['eth_accounts','eth_chainId','eth_requestAccounts'].includes(m)));
assert.deepEqual(after.balances,before.balances);assert.equal(after.supply,before.supply);assert.deepEqual(after.nonces,before.nonces);
assert.deepEqual(after.coordinator,before.coordinator);assert.deepEqual(after.staking,before.staking);
assert.equal(before.projects.length,3);assert.equal(after.projects.length,3);
for(let i=0;i<3;i++){
 const b=before.projects[i].snapshot,a=after.projects[i].snapshot;
 for(const key of ['project','proposal','supported','creator','escrow','reviewPeriod','retryPeriod','metadataHash','metadataURI'])assert.deepEqual(a[key],b[key]);
 assert.equal(a.project.exists,false);assert.equal(a.supported,false);
}
const nativeFetch=globalThis.fetch,events=[];
globalThis.fetch=async(url,options)=>{const body=JSON.parse(options.body);assert(safe.includes(body.method));const response=await nativeFetch(url,options);const data=await response.clone().json();events.push({method:body.method,params:body.params,error:data.error??null});return response};
const server=await createServer({root:new URL('../../../../frontend/',import.meta.url).pathname,server:{middlewareMode:true,hmr:false},appType:'custom'});
try{
 const {readReviewerConfig}=await server.ssrLoadModule('/src/blockchain/config.ts');
 const {ReviewerGateway}=await server.ssrLoadModule('/src/blockchain/reviewerGateway.ts');
 const config=readReviewerConfig(),client=new ReviewerGateway(config).publicClient;
 const fromBlock=BigInt(before.block.number),toBlock=BigInt(after.block.number);
 assert.equal((await client.getBlock({blockNumber:fromBlock})).hash,before.block.hash);
 assert.equal((await client.getBlock({blockNumber:toBlock})).hash,after.block.hash);
 const addresses=[config.registryAddress,config.mockUSDCAddress,config.coordinatorAddress,config.stakingAddress,...before.projects.map(p=>p.snapshot.escrow)];
 const bytecodeBytes=Object.fromEntries(await Promise.all([config.coordinatorAddress,config.stakingAddress].map(async address=>{const code=await client.getCode({address,blockNumber:toBlock});assert(code&&code!=='0x');return [address,(code.length-2)/2]})));
 const logs=await client.getLogs({address:addresses,fromBlock,toBlock});assert.equal(logs.length,0);
 const report={status:'PASS',bytecodeBytes,fromBlock,toBlock,registryProjectCountBefore:3,registryProjectCountAfter:3,balancesUnchanged:true,totalSupplyUnchanged:true,roleNoncesUnchanged:true,coordinatorLedgersUnchanged:true,stakingLedgersUnchanged:true,phase2BindingsAndEnrollmentUnchanged:true,contractLogs:logs.length,addressesChecked:addresses,transactionHashesCreated:[],walletRequests:browser.wallet,realMetaMask:'NOT RUN; simulated identity provider rejects signing/send; no extension used',scope:'Before/after snapshots plus no protocol/ERC20/escrow events over the inclusive observed interval; not an audit of every storage slot or unrelated wallets'};
 fs.writeFileSync(new URL('no-public-write-proof.json',base),stringify(report));console.log('No-write comparison + event range PASS');
}finally{fs.writeFileSync(new URL('no-write-proof.rpc.json',base),stringify(events));await server.close()}
