import {createServer} from '../../../../frontend/node_modules/vite/dist/node/index.js';
import fs from 'node:fs';
import {parseAbi} from '../../../../frontend/node_modules/viem/_esm/index.js';
const output = new URL('./', import.meta.url);
const events=[]; const nativeFetch=globalThis.fetch;
globalThis.fetch=async (url, options)=>{
 const body=JSON.parse(options.body); if(!['eth_chainId','eth_blockNumber','eth_getBlockByNumber','eth_getCode','eth_call','eth_getLogs','eth_getTransactionCount'].includes(body.method))throw Error('Forbidden RPC '+body.method);
 const start=Date.now();try{const response=await nativeFetch(url,options);const clone=await response.clone().json();events.push({method:body.method,params:body.params,ms:Date.now()-start,error:clone.error??null});return response;}catch(e){events.push({method:body.method,ms:Date.now()-start,error:String(e)});throw e;}
};
const server=await createServer({root:new URL('../../../../frontend',import.meta.url).pathname,server:{middlewareMode:true},appType:'custom'});
const stringify=x=>JSON.stringify(x,(_,v)=>typeof v==='bigint'?v.toString():v,2)+'\n';
try{
 const {readReviewerConfig}=await server.ssrLoadModule('/src/blockchain/config.ts');
 const {ReviewerGateway}=await server.ssrLoadModule('/src/blockchain/reviewerGateway.ts');
 const {readProjectReview}=await server.ssrLoadModule('/src/blockchain/reviewGateway.ts');
 const {projectRegistryAbi}=await server.ssrLoadModule('/src/blockchain/registry.ts');
 const {coordinatorAbi}=await server.ssrLoadModule('/src/blockchain/coordinatorAbi.ts');
 const {reviewerStakingAbi}=await server.ssrLoadModule('/src/blockchain/reviewerAbi.ts');
 const {mockUSDCAbi}=await server.ssrLoadModule('/src/blockchain/abi.ts');
 const config=readReviewerConfig(); if(!config || config.chainId!==11155111)throw Error('Invalid config');
 const gateway=new ReviewerGateway(config),client=gateway.publicClient;
 const accounts=['0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce','0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69','0x87Dd4D01056B295dEAe4396d8A7603175361A270'];
 const blockNumber=await client.getBlockNumber(),block=await client.getBlock({blockNumber});
 const read=(address,abi,functionName,args=[])=>client.readContract({address,abi,functionName,args,blockNumber});
 const start=Date.now(),n=events.length;const reviewer=await gateway.read(accounts[1],0n,blockNumber);const validation={ms:Date.now()-start,rpcCount:events.length-n};
 const group=async(address,abi,names)=>Object.fromEntries(await Promise.all(names.map(async name=>[name,await read(address,abi,name)])));
 const coordinator=await group(config.coordinatorAddress,coordinatorAbi,['registry','token','staking','policyHash','REWARD_PER_REVIEW','ACCEPTANCE_TIMEOUT','MINIMUM_REVIEW_TIME','REVIEW_PERIOD','RETRY_PERIOD','totalAvailable','totalReserved','totalRefundable','totalRewardCredit']);
 const staking=await group(config.stakingAddress,reviewerStakingAbi,['token','coordinator','MINIMUM_STAKE','BOND_PER_REVIEW','INACTIVITY_SLASH','WITHDRAWAL_DELAY','MAX_CONCURRENT_REVIEWS','totalPrincipal','totalSlashCredit']);
 const count=await read(config.registryAddress,projectRegistryAbi,'projectCount');if(count!==3n)throw Error('Project count not 3');
 const projects=[];
 for(let i=0n;i<count;i++){const id=await read(config.registryAddress,projectRegistryAbi,'projectIdAt',[i]);const t=Date.now(),n=events.length;const snapshot=await readProjectReview(gateway,id,undefined,blockNumber);if(snapshot.supported||snapshot.project.exists||snapshot.proposal.exists)throw Error('Phase 2 wrongly enrolled');projects.push({id,snapshot,ms:Date.now()-t,rpcCount:events.length-n});}
 const balances={};for(const account of [...accounts,config.coordinatorAddress,config.stakingAddress])balances[account]=await read(config.mockUSDCAddress,mockUSDCAbi,'balanceOf',[account]);
 const supply=await read(config.mockUSDCAddress,parseAbi(['function totalSupply() view returns (uint256)']),'totalSupply');
 const nonces={};for(const account of accounts)nonces[account]=await client.getTransactionCount({address:account,blockNumber});
 if((await client.getBlock({blockNumber})).hash!==block.hash)throw Error('Reorg');
 fs.writeFileSync(new URL(process.argv[2]||'before.json',output),stringify({config,block:{number:blockNumber,hash:block.hash,timestamp:block.timestamp},reviewer,validation,coordinator,staking,projects,balances,supply,nonces}));
 console.log('Readback PASS; block '+blockNumber+'; RPC '+events.length);
}finally{fs.writeFileSync(new URL((process.argv[2]||'before.json')+'.rpc.json',output),stringify(events));await server.close();}
