#!/usr/bin/env bun
import {K,client,snapshot,codeProof,conservation,json,requireCheck} from './d2m-timeout2-readonly.mjs';
try{requireCheck(process.argv.length===2,'Usage: bun scripts/d2m-reconcile-readonly.mjs (no signing arguments)');const c=client();requireCheck(await c.getChainId()===11155111,'Wrong chain');const b=await c.getBlock(),s=await snapshot(c,b),proof=await codeProof(c,b);const checks=conservation(s);requireCheck(Object.values(checks).every(Boolean),'Conservation mismatch');
 const refundIfTerminal=s.totalContributed-s.totalReleaseCredited,knownSingleContributor=s.creatorContribution===s.totalContributed;
 const claim=s.projectState!==2?null:s.creatorRefundClaimed?0n:s.creatorContribution===s.remainingRefundPrincipal?s.remainingRefundPool:s.remainingRefundPrincipal===0n?null:s.remainingRefundPool*s.creatorContribution/s.remainingRefundPrincipal;
 console.log(json({status:'PASS',block:b.number,timestamp:b.timestamp,state:s,codeProof:proof,invariants:checks,uncreditedCapital:refundIfTerminal,knownSingleContributor,creatorContributorClaimNow:claim,budgetClosureRequired:s.projectState===2&&!s.project.closed,budgetRefundCredited:s.project.refundable,budgetAvailable:s.project.available,budgetReserved:s.project.reserved,transactionsSubmitted:0}));
}catch(error){console.error(json({status:'FAIL',error:error.message,transactionsSubmitted:0}));process.exitCode=1;}
