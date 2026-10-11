#!/usr/bin/env bun
import {isHash} from 'viem';
import {K,ABI,client,snapshot,codeProof,decodeRoute,decodeEvents,postChecks,json,requireCheck,equal,conservation} from './d2m-timeout2-readonly.mjs';
try {
 const args=process.argv.slice(2);requireCheck(args.length===2&&args[0]==='--tx'&&isHash(args[1]),'Usage: bun scripts/d2m-timeout2-verify.mjs --tx ACTUAL_TIMEOUT_TX_HASH (read-only; no default hash)');const hash=args[1],c=client();requireCheck(await c.getChainId()===11155111,'Wrong chain');
 const [tx,receipt]=await Promise.all([c.getTransaction({hash}),c.getTransactionReceipt({hash})]);requireCheck(receipt.status==='success','Receipt reverted');requireCheck(tx.chainId===11155111&&equal(tx.from,receipt.from)&&equal(tx.to,receipt.to),'Transaction/receipt identity mismatch');const route=decodeRoute(tx);
 const [b,pre,fresh]=await Promise.all([c.getBlock({blockNumber:receipt.blockNumber}),c.getBlock({blockNumber:receipt.blockNumber-1n}),c.getBlock()]);requireCheck(b.hash===receipt.blockHash,'Noncanonical receipt');
 // A block N-1/N comparison cannot isolate other transactions in the same block.
 // Refuse ambiguity instead of claiming per-transaction changes from aggregate state.
 const full=await c.getBlock({blockNumber:b.number,includeTransactions:true}),targets=new Set([K.coordinator,K.staking,K.escrow,K.token].map(x=>x.toLowerCase()));
 const peers=full.transactions.filter(t=>t.hash!==hash&&(targets.has(t.to?.toLowerCase())||equal(t.to,tx.to)));
 const blockLogs=await c.getLogs({address:[K.coordinator,K.staking,K.escrow,K.token],fromBlock:b.number,toBlock:b.number});
 requireCheck(blockLogs.every(l=>l.transactionHash===hash),'Other protocol logs in receipt block: transaction-index replay required');
 requireCheck(peers.length===0,'Potential same-block protocol/wallet mutation: requires transaction-index state replay before acceptance');
 const [before,after,latest,proof]=await Promise.all([snapshot(c,pre),snapshot(c,b),snapshot(c,fresh),codeProof(c,b)]),events=decodeEvents(receipt),checks=postChecks(before,after,events,b.timestamp);
 const duplicate=[];for(let from=11888334n;from<=fresh.number;from+=2000n){const to=from+1999n<fresh.number?from+1999n:fresh.number;const logs=await c.getLogs({address:K.staking,event:ABI.staking.find(x=>x.type==='event'&&x.name==='StakeSlashed'),args:{reviewId:K.review},fromBlock:from,toBlock:to,strict:true});requireCheck(logs.every(l=>!l.removed&&l.blockHash&&l.transactionHash),'Unverified lifetime slash log');duplicate.push(...logs);}checks.exactlyOneSlashInCanonicalReviewLifetime=duplicate.length===1&&duplicate[0].transactionHash===hash;
 let repeated;try{await c.simulateContract({address:K.coordinator,abi:ABI.coordinator,functionName:'settleTimeout',args:[K.review],account:tx.from,blockNumber:b.number});repeated='UNEXPECTED SUCCESS';}catch(error){const revert=error.walk?.(e=>e?.data?.errorName==='AlreadySettled');repeated=revert?.data?.errorName??'RPC_OR_UNRECOGNIZED_FAILURE';}checks.secondTimeoutAlreadySettled=repeated==='AlreadySettled';checks.latestAccounting=Object.values(conservation(latest)).every(Boolean);checks.latestReviewRemainsSettled=latest.review.state===4&&latest.lock[2]===2&&latest.lock[3]&&BigInt(latest.project.openReview)===0n;
 requireCheck((await c.getBlock({blockNumber:fresh.number})).hash===fresh.hash,'Fresh block reorg');requireCheck((await c.getBlock({blockNumber:b.number})).hash===b.hash,'Receipt block reorg');
 const pass=Object.values(checks).every(Boolean);console.log(json({status:pass?'PASS':'FAIL',hash,sender:tx.from,route,block:b.number,timestamp:b.timestamp,gasUsed:receipt.gasUsed,reviewId:K.review,events,before,atReceipt:after,fresh:{block:fresh.number,timestamp:fresh.timestamp,state:latest},codeProof:proof,checks,repeatedTimeoutSimulation:repeated,transactionsSubmitted:0}));if(!pass)process.exitCode=1;
}catch(error){console.error(json({status:'FAIL',error:error.message,transactionsSubmitted:0}));process.exitCode=1;}
