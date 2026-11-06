/** Dormant local Owner workflow. Loading this module never enables a signer or submits a transaction. */
import {serializeTransaction,keccak256,toHex,type Address,type Hex} from 'viem';
import {digest,type Config} from './phase5Sepolia';
import {STEPS,requireRoles,schedule,type Roles,type Preview,type Entry,type WindowDraft} from './phase5Execution';

export type TxCap={step:number;id:string;actor:'D'|'V';gasLimit:string;maxFeePerGasWei:string;priorityFeePerGasWei:string};
export type OwnerApproval={schema:1;status:'OWNER_APPROVED';approvalReference:string;candidateSHA:string;manifestSHA256:string;validFromUTC:string;expiresUTC:string;t0UTC:string;roles:Roles;initialNonces:{D:string;V:string};confirmations:number;feePolicy:'FIXED_CAP_CANONICAL_BASE_FEE';feeHistoryRewards:'ADVISORY_NOT_SIGNING_AUTHORITY';walletWarnings:'STOP_NO_BYPASS';walletCeilingsWei:{D:string;V:string;B:'0'};totalCeilingWei:string;transactions:TxCap[]};
export type ApprovedPreview=Preview&{execution:{approvalSHA256:string;expiresMS:number;transaction:WalletTransaction;signingPayloadHash:Hex;from:Address;digest:string;priorityFeeWei:bigint;confirmations:number;remainingWalletFundingRequiredWei:bigint}};
export type WalletTransaction={type:'0x2';chainId:'0xaa36a7';from:Address;to?:Address;nonce:Hex;gas:Hex;maxFeePerGas:Hex;maxPriorityFeePerGas:Hex;value:'0x0';data:Hex};
export const decimal=(x:unknown)=>{if(typeof x!=='string'||!/^(0|[1-9][0-9]{0,77})$/.test(x))throw Error('Exact nonnegative decimal string required');return BigInt(x);};
const utc=(x:unknown)=>{if(typeof x!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(x))throw Error('Exact UTC seconds required');const n=Date.parse(x);if(!Number.isSafeInteger(n)||new Date(n).toISOString().replace('.000Z','Z')!==x)throw Error('Invalid UTC timestamp');return n;};
const keys=(v:object,allowed:string[])=>{if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!allowed.includes(k))||allowed.some(k=>!Object.hasOwn(v,k)))throw Error('Approval fields incomplete or unexpected');};

/** Explicit second startup gate, used only after separate Owner approval. No environment shortcut suffices. */
export function reviewOwnerApproval(raw:string,c:Config,expected:{candidateSHA:string;approvalSHA256:string},now=Date.now()):OwnerApproval{
 if(raw.length>20000||digest(raw)!==expected.approvalSHA256||!/^[a-f0-9]{40}$/.test(expected.candidateSHA))throw Error('Reviewed approval digest/candidate required');
 const a=JSON.parse(raw) as OwnerApproval;
 keys(a,['schema','status','approvalReference','candidateSHA','manifestSHA256','validFromUTC','expiresUTC','t0UTC','roles','initialNonces','confirmations','feePolicy','feeHistoryRewards','walletWarnings','walletCeilingsWei','totalCeilingWei','transactions']);
 if(a.schema!==1||a.status!=='OWNER_APPROVED'||typeof a.approvalReference!=='string'||!a.approvalReference.trim()||a.approvalReference.length>300||a.candidateSHA!==expected.candidateSHA||a.manifestSHA256!==c.manifestSHA256)throw Error('Explicit Owner approval of exact candidate/manifest required');
 const from=utc(a.validFromUTC),until=utc(a.expiresUTC);if(now<from||now>=until||until<=from||until-from>3*86400000)throw Error('Owner approval expired/not active');
 keys(a.roles,['D','B','V']);requireRoles(a.roles,{ownership:true,testOnly:true});keys(a.initialNonces,['D','V']);decimal(a.initialNonces.D);decimal(a.initialNonces.V);
 keys(a.walletCeilingsWei,['D','V','B']);if(a.walletCeilingsWei.B!=='0'||!Number.isSafeInteger(a.confirmations)||a.confirmations<2||a.confirmations>64||a.feePolicy!=='FIXED_CAP_CANONICAL_BASE_FEE'||a.feeHistoryRewards!=='ADVISORY_NOT_SIGNING_AUTHORITY'||a.walletWarnings!=='STOP_NO_BYPASS')throw Error('Explicit confirmation/fee/security policy required');
 const window=schedule(a.t0UTC,0);const m=c.manifest as any;
 if(!window.points||m.window?.chosenWindowStartUTC!==a.t0UTC||['start','cliff','end'].some(k=>m.fixtures?.vesting?.[k]!==String(window.points![k].unix))||['D','B','V'].some(k=>m.wallets?.[k]?.address?.toLowerCase()!==a.roles[k as keyof Roles]?.toLowerCase()))throw Error('Approval roles/window differ from exact manifest');
 if(!Array.isArray(a.transactions)||a.transactions.length!==18)throw Error('All18 individual ceilings required');
 const totals={D:0n,V:0n};
 a.transactions.forEach((r,i)=>{keys(r,['step','id','actor','gasLimit','maxFeePerGasWei','priorityFeePerGasWei']);const spec=STEPS[i];if(r.step!==i+1||r.id!==spec[0]||r.actor!==spec[1])throw Error('Approved transaction order/actor mismatch');const gas=decimal(r.gasLimit),fee=decimal(r.maxFeePerGasWei),tip=decimal(r.priorityFeePerGasWei);if(gas===0n||gas>4294967295n||fee===0n||tip>fee)throw Error('Invalid gas/fee ceiling');totals[r.actor]+=gas*fee;});
 if(decimal(a.walletCeilingsWei.D)<totals.D||decimal(a.walletCeilingsWei.V)<totals.V||decimal(a.totalCeilingWei)<totals.D+totals.V)throw Error('Wallet/cumulative ceilings do not cover approved18-row plan');
 const freeze=(v:any):any=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};return freeze(a);
}

export function walletTransaction(p:Preview,fee:bigint,priority:bigint):WalletTransaction{
 if(p.intent.chainId!==11155111||p.intent.value!==0n||p.nonce>BigInt(Number.MAX_SAFE_INTEGER))throw Error('Unexpected unsigned context');
 return {type:'0x2',chainId:'0xaa36a7',from:p.intent.actor,...(p.intent.to?{to:p.intent.to}:{}),nonce:toHex(p.nonce),gas:toHex(p.proposedGasLimit),maxFeePerGas:toHex(fee),maxPriorityFeePerGas:toHex(priority),value:'0x0',data:p.intent.data};
}
export function unsignedSigningHash(t:WalletTransaction){return keccak256(serializeTransaction({type:'eip1559',chainId:11155111,nonce:Number(BigInt(t.nonce)),gas:BigInt(t.gas),maxFeePerGas:BigInt(t.maxFeePerGas),maxPriorityFeePerGas:BigInt(t.maxPriorityFeePerGas),to:t.to,value:0n,data:t.data,accessList:[]}));}

export function expectedNonce(a:OwnerApproval,step:number,entries:Record<string,Entry>){
 const role=STEPS[step-1][1];for(let n=1;n<step;n++)if(entries[n]?.status!=='VERIFIED')throw Error('Every prior receipt/post-state must be verified');
 if(Object.values(entries).some(e=>!['PREPARED','INVALIDATED','VERIFIED'].includes(e.status)))throw Error('Unknown/pending/reverted transaction requires reconciliation');
 const used=STEPS.slice(0,step-1).filter(s=>s[1]===role).length;return decimal(a.initialNonces[role])+BigInt(used);
}

/** Quotes remain unsigned. Caps never come from client input or historical Anvil measurements. */
export function approvePreview(p:Preview,a:OwnerApproval,approvalSHA:string,roles:Roles,window:WindowDraft|undefined,entries:Record<string,Entry>,previews:Record<string,Preview>,now=Date.now()):ApprovedPreview{
 if(now<utc(a.validFromUTC)||now>=utc(a.expiresUTC)||p.intent.manifestSHA256!==a.manifestSHA256||p.intent.actor.toLowerCase()!==a.roles[STEPS[p.intent.step-1][1]].toLowerCase()||['D','B','V'].some(k=>roles[k as keyof Roles]?.toLowerCase()!==a.roles[k as keyof Roles]?.toLowerCase())||window?.t0!==Date.parse(a.t0UTC)/1000)throw Error('Approval/session/roles/window mismatch');
 if(p.nonce!==expectedNonce(a,p.intent.step,entries))throw Error('External nonce consumption invalidates this approved plan');
 const cap=a.transactions[p.intent.step-1],fee=decimal(cap.maxFeePerGasWei),priority=decimal(cap.priorityFeePerGasWei);
 if(p.proposedGasLimit>decimal(cap.gasLimit)||p.fees.fees.some(f=>f.baseFeeWei+priority>fee))throw Error('Gas or fee ceiling breached; new Owner review required');
 const committed={D:0n,V:0n};for(const [step,e]of Object.entries(entries))if(!['PREPARED','INVALIDATED'].includes(e.status)){
  const previous=previews[step];if(!previous)throw Error('Missing committed exposure proof');committed[STEPS[Number(step)-1][1]]+=previous.maxCostWei;
 }
 const maxCostWei=p.proposedGasLimit*fee,role=STEPS[p.intent.step-1][1];committed[role]+=maxCostWei;
 if(committed.D>decimal(a.walletCeilingsWei.D)||committed.V>decimal(a.walletCeilingsWei.V)||committed.D+committed.V>decimal(a.totalCeilingWei))throw Error('Wallet/cumulative ceiling exceeded');
 const result={...p,fees:{...p.fees,planningMaxFeeWei:fee},maxCostWei};
 const transaction=walletTransaction(result,fee,priority),hash=unsignedSigningHash(transaction),expiresMS=Math.min(now+60000,utc(a.expiresUTC),utc(a.t0UTC)+9*3600000);
 return {...result,execution:{approvalSHA256:approvalSHA,expiresMS,transaction,signingPayloadHash:hash,from:p.intent.actor,digest:digest(JSON.stringify({manifest:a.manifestSHA256,approvalSHA,intent:p.intent.digest,revision:p.intent.revision,nonce:p.nonce.toString(),transaction,expiresMS})),priorityFeeWei:priority,confirmations:a.confirmations,remainingWalletFundingRequiredWei:decimal(a.walletCeilingsWei[role])-committed[role]+maxCostWei}};
}

/** Claim is persisted as UNKNOWN before returning anything that may reach MetaMask. No retries. */
export function claimPreview(p:ApprovedPreview,approvalSHA:string,entries:Record<string,Entry>,revision:number,digestFromClient:unknown,now=Date.now()):Record<string,Entry>{
 const e=entries[p.intent.step];if(!p.execution||p.execution.approvalSHA256!==approvalSHA||p.execution.expiresMS<=now||p.intent.revision!==revision||digestFromClient!==p.execution.digest||e?.status!=='PREPARED'||e.intentDigest!==p.intent.digest||e.hash!==null)throw Error('Missing/stale/consumed transaction checkpoint');
 return {...entries,[p.intent.step]:{...e,status:'SUBMISSION_UNKNOWN' as const}};
}

export function assertActualEnvelope(p:Preview,transaction:any){
 const envelope=(p as ApprovedPreview).execution;if(!envelope)return;
 const t=envelope.transaction;
 for(const [key,want]of [['type','0x2'],['gas',t.gas],['maxFeePerGas',t.maxFeePerGas],['maxPriorityFeePerGas',t.maxPriorityFeePerGas]])if(typeof transaction[key]!=='string'||BigInt(transaction[key])!==BigInt(want!))throw Error('Wallet changed reviewed gas/fee/type envelope');
}

/** Read-only reconciliation cannot lose an approved confirmation policy after restart/expiry. */
export function receiptConfirmations(p:Preview,a?:OwnerApproval){
 const execution=(p as ApprovedPreview).execution;
 if(execution){if(!Number.isSafeInteger(execution.confirmations)||execution.confirmations<2||execution.confirmations>64)throw Error('Saved confirmation policy missing/invalid');return execution.confirmations;}
 return a?.confirmations??0;
}
