// Read-only before/after fixture guard; no wallet client or private key.
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createPublicClient, createTransport, type Address} from 'viem';
import {sepolia} from 'viem/chains';
import deployment from '../src/blockchain/phase3Deployment.json';
import {ReviewerGateway} from '../src/blockchain/reviewerGateway';
import {readProjectReview} from '../src/blockchain/reviewGateway';
import {productionRpcTransport} from '../src/blockchain/rpcTransport';
const gateway = new ReviewerGateway({chainId:11155111, registryAddress:deployment.registry.address as Address,
 registryDeploymentBlock:BigInt(deployment.registry.blockNumber),coordinatorAddress:deployment.reviewCoordinator.address as Address,
 coordinatorDeploymentBlock:BigInt(deployment.reviewCoordinator.blockNumber),stakingAddress:deployment.reviewerStaking.address as Address,
 mockUSDCAddress:deployment.fundingToken as Address});
const methods:Record<string,number>={};
Object.defineProperty(gateway,'publicClient',{value:createPublicClient({chain:sepolia,cacheTime:0,batch:{multicall:true},transport:options=>{
 const transport=productionRpcTransport(gateway.config)(options);
 return createTransport({...transport.config,request:async args=>{
  if(!['eth_chainId','eth_blockNumber','eth_getBlockByNumber','eth_getCode','eth_call','eth_getLogs','eth_getBalance'].includes(args.method))throw Error('Read-only fixture guard refuses '+args.method);
  methods[args.method]=(methods[args.method]??0)+1;return await transport.request(args) as never;
 }});
}})});
const account='0x87Dd4D01056B295dEAe4396d8A7603175361A270';
const projectId='0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840';
const s=await readProjectReview(gateway,projectId,account);
const state={projectId,escrow:s.escrow,creator:s.creator,reviewId:s.reviewId,review:s.review,proposal:s.proposal,
 lock:s.lock,milestone:s.milestone,project:s.project,projectState:s.projectState,currentMilestone:s.currentMilestone,
 reviewer:{account,principal:s.account!.principal,available:s.account!.available,locked:s.account!.locked,pending:s.account!.pending,active:s.account!.active,
 rewardAvailable:s.account!.rewardAvailable,compensationAvailable:s.account!.compensationAvailable}};
if(s.review.state!==1||s.review.snapshot.attempt!==1||s.review.snapshot.deadline!==1791674844n||s.account!.principal!==100_000_000n
 ||s.account!.locked!==100_000_000n||s.account!.available!==0n||s.account!.pending!==0n||s.account!.active!==1n)throw Error('D2-M state differs from expected running attempt');
const report={status:'PASS',stage:process.env.AUDIT_STAGE||'before',snapshotBlock:s.blockNumber,blockHash:s.blockHash,timestamp:s.timestamp,state,methods,liveTransactions:0,walletSignatures:0};
const output=JSON.stringify(report,(_,v)=>typeof v==='bigint'?String(v):v,2)+'\n';
mkdirSync(resolve(import.meta.dirname,'../../docs/evidence/phase3-wallet-session-2026-10-09'),{recursive:true});
writeFileSync(resolve(import.meta.dirname,'../../docs/evidence/phase3-wallet-session-2026-10-09/fixture-'+report.stage+'.json'),output);console.log(output);
