// New independent audit harness. Imports exact-source review copy; network disabled.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const root=new URL('./verification-workspace/frontend',import.meta.url).pathname;
globalThis.fetch=async()=>{throw Error('INDEPENDENT PROBE NETWORK FORBIDDEN');};
const {isMinedReceiptForSubmission}=await import(root+'/src/blockchain/transactions.ts');
const {SepoliaGateway}=await import(root+'/src/blockchain/gateway.ts');
const {RegistryGateway}=await import(root+'/src/blockchain/registryGateway.ts');
const {projectIdFor,projectRegistryAbi}=await import(root+'/src/blockchain/registry.ts');
const {mockUSDCAbi}=await import(root+'/src/blockchain/abi.ts');
const {encodeEventTopics,encodeAbiParameters}=createRequire(root+'/package.json')('viem');
const addr=(c:string)=>`0x${c.repeat(40)}`,h=(c:string)=>`0x${c.repeat(64)}`;
const account=addr('a'),token=addr('2'),registry=addr('1'),escrow=addr('3'),hash=h('8'),bh=h('b'),other=h('9');
const input={slug:'independent-review',reviewer:token,fundingGoal:100n,fundingDeadline:200n,reviewPeriod:10n,retryPeriod:10n,metadataHash:hash,metadataURI:'ipfs://test',milestones:[{allocation:100n,submissionDeadline:300n,criteriaHash:hash}]};
// Independent bytes32 oracle: exact length and ASCII char membership, no copy of the guard regex.
const bytes32=(x:unknown)=>typeof x==='string'&&x.length===66&&x.slice(0,2)==='0x'&&[...x.slice(2)].every(c=>'0123456789abcdefABCDEF'.includes(c));
let corpus=0;
for(const status of ['success','reverted','pending','0x1',undefined,null,1])for(const blockNumber of [-1n,0n,100n,9007199254740992n,undefined,null,100,'100',NaN])for(const blockHash of [bh,h('B'),'0x1234',bh+'00',h('z'),'',null,undefined,bh+'\n'])for(const transactionHash of [hash,h('8').toUpperCase().replace('0X','0x'),other,'0x12',null,undefined]){
 const receipt={status,blockNumber,blockHash,transactionHash};
 const expected=(status==='success'||status==='reverted')&&typeof blockNumber==='bigint'&&blockNumber>=0n&&bytes32(blockHash)&&bytes32(transactionHash)&&transactionHash.toLowerCase()===hash.toLowerCase();
 assert.equal(isMinedReceiptForSubmission(receipt as any,hash as any),expected);corpus++;
}
for(const value of [null,undefined,[],{},true,false,0,'success'])assert.equal(isMinedReceiptForSubmission(value as any,hash as any),false);

async function make(kind:'escrow'|'registry',scenario:string,status:'success'|'reverted'){
 const calls:string[]=[],listeners=new Map<string,Set<(...args:any[])=>void>>();
 const provider={isMetaMask:true,request:async({method}:any)=>{calls.push(method);if(method==='eth_accounts')return [account];if(method==='eth_chainId')return '0xaa36a7';if(method==='eth_sendTransaction')return hash;throw Error('Unexpected fake wallet method '+method);},on:(name:string,fn:any)=>{if(!listeners.has(name))listeners.set(name,new Set());listeners.get(name)!.add(fn);},removeListener:(name:string,fn:any)=>listeners.get(name)?.delete(fn)};
 globalThis.window=Object.assign(new EventTarget(),{ethereum:provider})as any;
 const emit=(name:string,value:any)=>{for(const fn of [...listeners.get(name)??[]])fn(value);};
 const g=kind==='escrow'?new SepoliaGateway({chainId:11155111,escrowAddress:escrow,escrowDeploymentBlock:1n,mockUSDCAddress:token}):new RegistryGateway({chainId:11155111,registryAddress:registry,registryDeploymentBlock:1n,mockUSDCAddress:token});
 const id=projectIdFor(account,input.slug);
 const blockHash=scenario==='newline hash'?bh+'\n':scenario==='short hash'?'0x1234':scenario==='nonhex hash'?h('z'):bh;
 const receipt={status,transactionHash:scenario==='wrong tx'?other:hash,blockNumber:scenario==='negative block'?-1n:100n,blockHash,
 logs:[{address:registry,topics:encodeEventTopics({abi:projectRegistryAbi,eventName:'ProjectCreated',args:{projectId:id,creator:account,escrow}}),data:encodeAbiParameters([{type:'bytes32'},{type:'bytes32'},{type:'string'}],[hash,hash,input.metadataURI])}]};
 const canonicalCalls:any[]=[];
 Object.assign(g.publicClient,{getChainId:async()=>11155111,getBlockNumber:async()=>90n,getCode:async()=>'0x6000',readContract:async({functionName}:any)=>{
  if(['fundingToken','reviewer'].includes(functionName))return token;
  if(functionName==='fundingGoal')return 100n;if(functionName==='fundingDeadline')return 200n;if(functionName==='milestoneCount')return 1n;if(functionName==='getMilestone')return input.milestones[0];throw Error('Unexpected read '+functionName);
 },simulateContract:async()=>{
  if(scenario==='provider disconnect during simulation'){(window as any).ethereum={isMetaMask:true,request:async()=>{throw Error('Replacement provider must not be used');}};emit('disconnect',{code:4900});}
  return{request:{account,address:kind==='escrow'?token:registry,abi:kind==='escrow'?mockUSDCAbi:projectRegistryAbi,functionName:kind==='escrow'?'approve':'createProject',args:kind==='escrow'?[escrow,100n]:[input]}};
 },waitForTransactionReceipt:async()=>{
  if(scenario==='provider changes after dispatch')emit('accountsChanged',[addr('c')]);
  if(scenario==='RPC error')throw Error('INDEPENDENT_RPC_TIMEOUT');
  return receipt;
 },getBlock:async(args:any)=>{canonicalCalls.push(args);return{number:scenario==='wrong canonical number'?101n:100n,hash:scenario==='canonical mismatch'?other:blockHash};}});
 if(g instanceof RegistryGateway)g.readProject=async()=>({projectId:id,creator:account,escrow,slugHash:hash,metadataHash:hash,metadataURI:input.metadataURI,snapshotBlock:100n});
 else await g.authorizedAccount();
 const updates:any[]=[];let error:any;try{if(g instanceof RegistryGateway)await g.createProject(account as any,input as any,u=>updates.push(u),provider as any);else await g.execute(account as any,{kind:'approve',amount:100n},u=>updates.push(u));}catch(e){error=e;}
 const phases=updates.map(u=>u.phase),dispatches=calls.filter(m=>m==='eth_sendTransaction').length;
 if(scenario==='provider disconnect during simulation'){assert.equal(dispatches,0);assert(!phases.includes('confirmed')&&!phases.includes('reverted'));}
 else {
  assert.equal(dispatches,1);
  const valid=['valid','provider changes after dispatch','wrong canonical number'].includes(scenario);
  if(valid){assert.equal(phases.filter(x=>x===status.replace('success','confirmed')).length,1);assert.equal(phases.includes(status==='success'?'reverted':'confirmed'),false);}
  else{assert.equal(error?.phase,'confirmation_unknown');assert(!phases.includes('confirmed')&&!phases.includes('reverted'));assert.equal(error?.hash,hash);}
 }
 return{kind,scenario,status,phases,dispatches,canonicalCalls:canonicalCalls.length,errorPhase:error?.phase,terminalHash:updates.at(-1)?.hash};
}
const results=[];
for(const kind of ['escrow','registry']as const)for(const status of ['success','reverted']as const)for(const scenario of ['valid','negative block','short hash','nonhex hash','newline hash','wrong tx','canonical mismatch','RPC error','provider disconnect during simulation','provider changes after dispatch','wrong canonical number'])results.push(await make(kind,scenario,status));
console.log(JSON.stringify({status:'PASS_SCOPED_INDEPENDENT_CHARACTERIZATION',helperCorpusCases:corpus,additionalNonobjectCases:8,gatewayCases:results.length,results,limitations:'Synthetic clients/provider only; wrong canonical number is an observed inherited trust-boundary gap, not a receipt-structure failure or finality proof.'},null,2));
