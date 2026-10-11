#!/usr/bin/env bun
import {isAddress} from 'viem';
import {K,ABI,client,snapshot,codeProof,deriveExpected,conservation,callData,json,requireCheck} from './d2m-timeout2-readonly.mjs';
try {
  const args=process.argv.slice(2);requireCheck(args.length===0||(args.length===2&&args[0]==='--sender'&&isAddress(args[1])),'Usage: bun scripts/d2m-timeout2-preflight.mjs [--sender ADDRESS]');
  const sender=args[1]??K.creator,c=client();requireCheck(await c.getChainId()===11155111,'Wrong chain');const b=await c.getBlock(),s=await snapshot(c,b),proof=await codeProof(c,b),expected=deriveExpected(s),invariants=conservation(s);
  requireCheck(Object.values(invariants).every(Boolean),'Pre-state accounting mismatch');
  const valid=b.timestamp>s.review.snapshot.deadline;
  const report={status:valid?'PREFLIGHT PENDING':'NOT YET EXECUTABLE',chainId:11155111,freshBlock:{number:b.number,hash:b.hash,timestamp:b.timestamp,utc:new Date(Number(b.timestamp)*1000).toISOString()},deadline:s.review.snapshot.deadline,timeoutWindowValid:valid,strictRule:'timestamp > deadline; equality invalid',sender,senderSelection:args.length?'Explicit caller':'Creator default for permissionless timeout simulation; re-run with actual intended caller before signing',call:{to:K.coordinator,method:'settleTimeout(bytes32)',reviewId:K.review,value:0,data:callData()},state:s,codeProof:proof,invariants,expectedAfter:expected,simulation:'NOT RUN',gasEstimate:null,transactionsSubmitted:0};
  if(valid){await c.simulateContract({address:K.coordinator,abi:ABI.coordinator,functionName:'settleTimeout',args:[K.review],account:sender,blockNumber:b.number});report.simulation='PASS';report.gasEstimate=await c.estimateContractGas({address:K.coordinator,abi:ABI.coordinator,functionName:'settleTimeout',args:[K.review],account:sender,blockNumber:b.number});report.status='PASS';}
  requireCheck((await c.getBlock({blockNumber:b.number})).hash===b.hash,'Preflight block reorg');console.log(json(report));
} catch(error){console.error(json({status:'FAIL',error:error.message,transactionsSubmitted:0}));process.exitCode=1;}
