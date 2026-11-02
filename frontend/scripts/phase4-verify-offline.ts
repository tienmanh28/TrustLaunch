// Offline supplied-record reconciliation only. Never opens RPC/wallet transports.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {evaluateLiveCriteria,type LiveRecord} from '../src/features/phase4-sepolia/liveCriteria';
import {validatePolicy as validateV1,type PilotPolicy} from '../src/features/phase4-sepolia/policy';
import {validatePolicy as validateV2} from '../src/features/phase4-sepolia-v2/policy';
import type {CanonicalBundle} from '../src/features/phase4/reputation';

const usage='bun scripts/phase4-verify-offline.ts --bundle FILE --policy FILE --record FILE --timestamps FILE';
try{
  const args=process.argv.slice(2);
  if(args.length===1&&args[0]==='--help')console.log(usage);
  else{
    const names=['--bundle','--policy','--record','--timestamps'],options=new Map<string,string>();
    if(args.length!==8)throw Error(usage);
    for(let i=0;i<args.length;i+=2){
      if(!names.includes(args[i])||options.has(args[i])||!args[i+1]||args[i+1].startsWith('--'))throw Error(usage);
      options.set(args[i],args[i+1]);
    }
    const load=(name:string)=>{
      const text=readFileSync(resolve(options.get(name)!),'utf8');
      try{return JSON.parse(text);}catch{throw Error('Invalid JSON for '+name);}
    };
    const policy=load('--policy');
    // V1 and V2 share the same schema string. Dedicated resolver selection
    // opts into V2 guards, even when malformed/null; never silently downgrade it.
    if(Object.hasOwn(policy,'resolverSelection'))validateV2(policy);
    else validateV1(policy);
    const result=evaluateLiveCriteria(load('--bundle') as CanonicalBundle,policy as PilotPolicy,
      load('--record') as LiveRecord,load('--timestamps'));
    console.log(JSON.stringify({status:'OFFLINE_SUPPLIED_RECORD_CHECKS_PASS',offlineOnly:true,
      liveAcceptance:'NOT_ASSESSED',independentRpcOrReceiptAuthenticityVerified:false,
      reviews:result.projection.reviews.length,criteria:result.criteria.map(c=>c.id),
      limitation:result.scope},null,2));
  }
}catch(error){
  console.error(JSON.stringify({status:'BLOCKED_INVALID_SUPPLIED_RECORDS',offlineOnly:true,
    liveAcceptance:'NOT_ASSESSED',error:error instanceof Error?error.message:String(error)}));
  process.exitCode=1;
}
