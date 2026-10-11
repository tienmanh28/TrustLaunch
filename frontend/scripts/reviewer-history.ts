// Read-only finalized Sepolia replay: no wallet, signer or transaction sends.
import {Database} from 'bun:sqlite';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {createPublicClient,http,type Address,type Hex} from 'viem';
import {sepolia} from 'viem/chains';
import deployment from '../src/blockchain/phase3Deployment.json';
import {coordinatorAbi} from '../src/blockchain/coordinatorAbi';
import {reviewerStakingAbi} from '../src/blockchain/reviewerAbi';
import {projectRegistryAbi} from '../src/blockchain/registry';
import {IndexStore,type ChainLog} from '../src/indexer/store';
import {syncIndex} from '../src/indexer/sync';
import {historyDigest,projectReviewerHistory,validateReviewerHistorySnapshot,type ReviewerHistoryIdentity,type ReviewerHistorySnapshot} from '../src/blockchain/reviewerHistory';
const root=resolve(import.meta.dirname,'../..'),out=resolve(root,'frontend/public/historical/reviewer-sepolia-v1.json'),pinPath=resolve(root,'frontend/src/blockchain/reviewerHistoryPin.json');
const verify=process.argv.includes('--verify');
const nativeFetch=globalThis.fetch;let rpcCount=0;
globalThis.fetch=async(input,init)=>{if(init?.body){const body=JSON.parse(String(init.body));for(const b of Array.isArray(body)?body:[body])if(!['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_call','eth_getLogs','eth_blockNumber'].includes(b.method))throw new Error('Read-only replay refuses '+b.method);rpcCount++;}return nativeFetch(input,init);};
const client=createPublicClient({chain:sepolia,transport:http('https://ethereum-sepolia-rpc.publicnode.com',{timeout:15000,retryCount:1})});
if(await client.getChainId()!==deployment.chainId)throw new Error('Wrong chain');
const coordinator=deployment.reviewCoordinator.address as Address,staking=deployment.reviewerStaking.address as Address,registry=deployment.registry.address as Address,token=deployment.fundingToken as Address;
const finalized=await client.getBlock({blockTag:'finalized'});
const prior:ReviewerHistorySnapshot|undefined=verify?JSON.parse(readFileSync(out,'utf8')):undefined;
const throughBlock=prior?BigInt(prior.throughBlock):finalized.number!;
if(throughBlock>finalized.number!)throw new Error('Cutoff not finalized');
const cutoff=await client.getBlock({blockNumber:throughBlock});
const read=(address:Address,abi:any,functionName:string)=>client.readContract({address,abi,functionName,blockNumber:finalized.number!} as never) as Promise<any>;
const [boundRegistry,boundToken,boundStaking,boundCoordinator,stakeToken,registryToken,policyHash,reward]=await Promise.all([
 read(coordinator,coordinatorAbi,'registry'),read(coordinator,coordinatorAbi,'token'),read(coordinator,coordinatorAbi,'staking'),read(staking,reviewerStakingAbi,'coordinator'),read(staking,reviewerStakingAbi,'token'),read(registry,projectRegistryAbi,'fundingToken'),read(coordinator,coordinatorAbi,'policyHash'),read(coordinator,coordinatorAbi,'REWARD_PER_REVIEW')]);
for(const [actual,expected] of [[boundRegistry,registry],[boundToken,token],[boundStaking,staking],[boundCoordinator,coordinator],[stakeToken,token],[registryToken,token]])if(actual.toLowerCase()!==expected.toLowerCase())throw new Error('Live deployment binding mismatch');
const identity:ReviewerHistoryIdentity={chainId:deployment.chainId,registry,coordinator,staking,token,deploymentBlock:String(deployment.reviewCoordinator.blockNumber),policyHash,rewardPerReview:String(reward)};
if(prior)validateReviewerHistorySnapshot(prior,identity);
const hashes:Record<string,Hex>={},pending=new Map<string,Promise<Hex>>();
const blockHash=(n:bigint)=>{const key=String(n);if(!pending.has(key))pending.set(key,client.getBlock({blockNumber:n}).then(b=>{if(!b.hash)throw new Error('Missing canonical hash');hashes[key]=b.hash;return b.hash;}));return pending.get(key)!;};
const db=new Database(':memory:');const store=new IndexStore(db,deployment.chainId,registry,identity);
await syncIndex(store,{head:async()=>throughBlock,blockHash,
 registryEvents:async(fromBlock,toBlock)=>client.getLogs({address:registry,events:projectRegistryAbi.filter(a=>a.type==='event'),fromBlock,toBlock}) as Promise<ChainLog[]>,
 escrowEvents:async()=>[],
 reviewerEvents:async(fromBlock,toBlock)=>toBlock<BigInt(identity.deploymentBlock)?[]:client.getLogs({address:[coordinator,staking],fromBlock:fromBlock<BigInt(identity.deploymentBlock)?BigInt(identity.deploymentBlock):fromBlock,toBlock}) as Promise<ChainLog[]>,
},BigInt(deployment.registry.blockNumber));
const entries=store.reviewer!.entries();
for(const id of new Set(entries.flatMap(e=>e.projectId?[e.projectId]:[]))){
 const p=await client.readContract({address:registry,abi:projectRegistryAbi,functionName:'getProject',args:[id],blockNumber:finalized.number!});
 const reverse=await client.readContract({address:registry,abi:projectRegistryAbi,functionName:'projectIdByEscrow',args:[p.escrow],blockNumber:finalized.number!});
 if(reverse.toLowerCase()!==id.toLowerCase()||entries.some(e=>e.projectId===id&&e.escrow&&e.escrow.toLowerCase()!==p.escrow.toLowerCase()))throw new Error('Registry join mismatch');
}
const logs=store.reviewer!.logs().sort((a,b)=>BigInt(a.blockNumber)<BigInt(b.blockNumber)?-1:BigInt(a.blockNumber)>BigInt(b.blockNumber)?1:a.logIndex-b.logIndex);
for(const l of logs)await blockHash(BigInt(l.blockNumber));
const finalHash=(await client.getBlock({blockNumber:throughBlock})).hash;
if(finalHash!==cutoff.hash)throw new Error('Cutoff reorg');await blockHash(throughBlock);
const snapshot:ReviewerHistorySnapshot={schemaVersion:1,identity,throughBlock:String(throughBlock),throughBlockHash:finalHash!,finality:'finalized',logs,blockHashes:Object.fromEntries(Object.entries(hashes).filter(([n])=>n===String(throughBlock)||logs.some(l=>l.blockNumber===n)).sort(([a],[b])=>BigInt(a)<BigInt(b)?-1:1))};
validateReviewerHistorySnapshot(snapshot,identity);
const fresh=new IndexStore(new Database(':memory:'),deployment.chainId,registry,identity);
fresh.applyPage(logs.map(l=>({...l,blockNumber:BigInt(l.blockNumber),topics:l.topics as [Hex,...Hex[]]})),throughBlock,finalHash!);
if(JSON.stringify(fresh.reviewer!.entries())!==JSON.stringify(entries)||JSON.stringify(projectReviewerHistory(identity,logs))!==JSON.stringify(entries))throw new Error('Independent replay mismatch');
const bytes=JSON.stringify(snapshot);
if(verify){const pin=JSON.parse(readFileSync(pinPath,'utf8'));if(historyDigest(readFileSync(out,'utf8'))!==pin.digest||JSON.stringify(projectReviewerHistory(identity,prior!.logs))!==JSON.stringify(entries)||JSON.stringify(prior!.logs)!==JSON.stringify(logs))throw new Error('Independent live reindex mismatch');}
else{mkdirSync(resolve(root,'frontend/public/historical'),{recursive:true});writeFileSync(out,bytes);writeFileSync(pinPath,JSON.stringify({schemaVersion:1,path:'/historical/reviewer-sepolia-v1.json',digest:historyDigest(bytes),identity},null,2)+'\n');}
console.log(JSON.stringify({status:'PASS',verify,throughBlock:String(throughBlock),throughBlockHash:finalHash,events:logs.length,entries:entries.length,rpcCount,independentReplay:true,stateChangingTransactions:0,signatures:0},null,2));db.close();
