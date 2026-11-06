/** Read-only timing and canonical-prefix gates. Never mine, switch networks, retry or submit. */
import {observeCommonBlock,type Config,type Rpc} from './phase5Sepolia';
import {historicalAgreement} from './phase5Readiness';
import {verifiedRead,type Artifacts,type WindowDraft} from './phase5Execution';
export async function recheckVerifiedHistory(pair:readonly Rpc[],records:Record<string,any>,requiredConfirmations=0){
 const maximum=Math.max(requiredConfirmations,...Object.values(records).map(x=>x.requiredConfirmations??0));
 const heads=maximum>0?await Promise.all(pair.map(r=>r.read('eth_blockNumber',[]))):[];
 for(const record of Object.values(records)){
  const r=record?.receipt;if(!r?.block||!r.blockHash||!r.hash)throw Error('Canonical prefix receipt proof missing');
  await historicalAgreement(pair,BigInt(r.block),r.blockHash);
  const both=await Promise.all(pair.map(p=>p.read('eth_getTransactionReceipt',[r.hash])));
  if(both.some(x=>!x||x.status!=='0x1'||x.blockHash?.toLowerCase()!==r.blockHash.toLowerCase()||BigInt(x.blockNumber)!==BigInt(r.block)))throw Error('Earlier receipt missing/reorg/reverted; STOP');
  const need=Math.max(requiredConfirmations,record.requiredConfirmations??0);if(need>0&&heads.some(h=>BigInt(h)-BigInt(r.block)+1n<BigInt(need)))throw Error('Earlier receipt no longer has approved confirmations');
 }
}
export async function transactionTimeGate(c:Config,pair:readonly Rpc[],a:Artifacts,step:number,window:WindowDraft|undefined,ids:{timed?:bigint;voting?:bigint}){
 const point=await observeCommonBlock(c,pair),now=point.block.timestamp;
 if(!window?.points)throw Error('Exact approved execution window missing');
 if(now<BigInt(window.points.anchor.unix))throw Error(`Waiting until approved T0 ${window.points.anchor.unix}`);
 if(now>=BigInt(window.points.reconciliation.unix))throw Error('Approved execution window ended; STOP and review a new plan');
 if(step<=4){if(!window?.points)throw Error('Exact Owner-reviewed window required');if(now>=BigInt(window.points.fundCutoff.unix))throw Error('Funding cutoff passed; STOP this deployment window');if(step<=2&&now+900n>=BigInt(window.points.fundCutoff.unix))throw Error('Less than15min deployment/funding verification buffer; STOP');}
 if(step===10||step===18){
  if(!window?.points)throw Error('Vesting window missing');const cliff=BigInt(window.points.cliff.unix),end=BigInt(window.points.end.unix);
  if(step===10&&(now<cliff||now>=end))throw Error(`Partial claim requires actual chain time in [${cliff},${end}); no live timewarp`);
  if(step===18&&now<end)throw Error(`Final claim waits until actual chain timestamp ${end}`);
 }
 if([12,13,14,15,17].includes(step)){
  const name=step===17?'ProtocolGovernor':'TimelockedProtocolGovernor',id=step===17?ids.voting:ids.timed;if(id===undefined)throw Error('Verified proposal ID missing');
  const {value}=await verifiedRead(c,pair,a,name,'state',[id],point);const expected=step===14?4:step===15?5:1;
  if(Number(value)!==expected)throw Error(`Proposal must be ${expected===1?'Active':expected===4?'Succeeded':'Queued'} on chain; no automatic retry`);
  if(step===15){const eta=await verifiedRead(c,pair,a,name,'proposalEta',[id],point);if(now<BigInt(eta.value as bigint))throw Error(`Timelock waits until actual ETA ${eta.value}`);}
 }
 return point;
}
