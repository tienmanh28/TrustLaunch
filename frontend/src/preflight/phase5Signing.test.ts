import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {expect,it} from 'vitest';
import {parseTransaction,serializeTransaction,keccak256,getContractAddress,type Hex} from 'viem';
import {configure,CANDIDATE,PROFILE,CHAIN,digest} from './phase5Sepolia';
import {STEPS,schedule,prepareOnce,invalidate,registerHash,type Preview,type Roles} from './phase5Execution';
import {reviewOwnerApproval,approvePreview,claimPreview,expectedNonce,unsignedSigningHash,assertActualEnvelope,receiptConfirmations,assertApprovalStep,assertExecutionTime,walletTransaction,type OwnerApproval} from './phase5Signing';
import {transactionTimeGate} from './phase5Gates';
const roles:Roles={D:'0x1111111111111111111111111111111111111111',B:'0x2222222222222222222222222222222222222222',V:'0x3333333333333333333333333333333333333333'};
export function signingFixture(){
 const now=Math.floor(Date.now()/1000)*1000,t0=new Date(now+7200000).toISOString().replace('.000Z','Z'),w=schedule(t0,0);
 const m=JSON.parse(readFileSync(resolve(import.meta.dirname,'../../../docs/phase5-sepolia-preflight/MANIFEST.proposed.json'),'utf8'));
 m.window.chosenWindowStartUTC=t0;for(const k of ['start','cliff','end'])m.fixtures.vesting[k]=String(w.points![k].unix);for(const k of ['D','B','V']as const)m.wallets[k].address=roles[k];
 const raw=JSON.stringify(m),config=configure(raw,{optIn:true,profile:PROFILE,chainId:CHAIN,candidateSHA:CANDIDATE,manifestSHA256:digest(raw),origin:'http://127.0.0.1:4337',maxBlockAgeSeconds:120});
 const approval:OwnerApproval={schema:1,status:'OWNER_APPROVED',approvalReference:'OFFLINE_TEST_ONLY_NOT_LIVE',candidateSHA:'a'.repeat(40),manifestSHA256:config.manifestSHA256,validFromUTC:new Date(now-60000).toISOString().replace('.000Z','Z'),expiresUTC:new Date(now+86400000).toISOString().replace('.000Z','Z'),t0UTC:t0,roles,initialNonces:{D:'2',V:'0'},confirmations:2,feePolicy:'FIXED_CAP_CANONICAL_BASE_FEE',feeHistoryRewards:'ADVISORY_NOT_SIGNING_AUTHORITY',walletWarnings:'STOP_NO_BYPASS',walletCeilingsWei:{D:'24000000000000000',V:'12000000000000000',B:'0'},totalCeilingWei:'36000000000000000',transactions:STEPS.map((s,i)=>({step:i+1,id:s[0],actor:s[1],gasLimit:'1000000',maxFeePerGasWei:'2000000000',priorityFeePerGasWei:'1000000000'}))};
 const text=JSON.stringify(approval),sha=digest(text),review=()=>reviewOwnerApproval(text,config,{candidateSHA:approval.candidateSHA,approvalSHA256:sha},now);
 const preview={status:'SIMULATED_UNSIGNED_NOT_APPROVED',intent:{step:1,id:STEPS[0][0],actor:roles.D,contract:'ProjectToken',chainId:11155111,to:null,value:0n,data:'0x1234',manifestSHA256:config.manifestSHA256,revision:3,digest:'b'.repeat(64)},nonce:2n,asOf:{number:10n,hash:`0x${'a'.repeat(64)}`,timestamp:BigInt(Math.floor(now/1000))},proposedGasLimit:120000n,gasEstimates:[100000n,100000n],fees:{fees:[{baseFeeWei:20n},{baseFeeWei:20n}],planningMaxFeeWei:42n,feeHistory:[{reward:[['0x1']]},{reward:[['0x2']]}]},maxCostWei:5040000n,signingAllowed:false} as unknown as Preview;
 return {now,roles,w,config,approval,text,sha,review,preview};
}
it('separate exact Owner approval accepts no permission inferred from local tests',()=>{const f=signingFixture();expect(f.review().status).toBe('OWNER_APPROVED');expect(()=>reviewOwnerApproval(f.text,f.config,{candidateSHA:f.approval.candidateSHA,approvalSHA256:'0'.repeat(64)},f.now)).toThrow();});
it.each(['status','candidateSHA','manifestSHA256','feePolicy','feeHistoryRewards','walletWarnings','confirmations','totalCeilingWei','initialNonces','roles','transactions'])('missing approval field %s fails closed',field=>{const f=signingFixture(),a:any={...f.approval};delete a[field];const raw=JSON.stringify(a);expect(()=>reviewOwnerApproval(raw,f.config,{candidateSHA:f.approval.candidateSHA,approvalSHA256:digest(raw)},f.now)).toThrow();});
it.each([{status:'PENDING'},{candidateSHA:'c'.repeat(40)},{manifestSHA256:'0'.repeat(64)},{confirmations:0},{expiresUTC:'2020-01-01T00:00:00Z'},{t0UTC:'2031-01-01T00:00:00Z'},{walletWarnings:'IGNORE'}])('changed authorization/context rejected %j',patch=>{const f=signingFixture(),text=JSON.stringify({...f.approval,...patch});expect(()=>reviewOwnerApproval(text,f.config,{candidateSHA:f.approval.candidateSHA,approvalSHA256:digest(text)},f.now)).toThrow();});
it('wrong role, tx order, invalid ceilings or scientific notation cannot authorize',()=>{for(const mutate of [(a:any)=>a.roles.V=a.roles.D,(a:any)=>a.transactions.reverse(),(a:any)=>a.transactions[0].gasLimit='1e7',(a:any)=>a.transactions[0].priorityFeePerGasWei='3000000000',(a:any)=>a.walletCeilingsWei.D='1',(a:any)=>a.totalCeilingWei='1']){const f=signingFixture(),a=structuredClone(f.approval);mutate(a);const raw=JSON.stringify(a);expect(()=>reviewOwnerApproval(raw,f.config,{candidateSHA:a.candidateSHA,approvalSHA256:digest(raw)},f.now)).toThrow();}});
it('policy uses Owner fixed caps and consensus basefee, never an inconsistent percentile as authority',()=>{const f=signingFixture(),p=approvePreview(f.preview,f.review(),f.sha,roles,f.w,{}, {},f.now);expect(p.signingAllowed).toBe(false);expect(p.fees.planningMaxFeeWei).toBe(2000000000n);expect(p.maxCostWei).toBe(240000000000000n);expect(p.execution.remainingWalletFundingRequiredWei).toBe(24000000000000000n);expect(p.execution.transaction.chainId).toBe('0xaa36a7');expect(p.execution.expiresMS).toBe(f.now+60000);});
it.each(['gas','fee','nonce','window','roles'])('stale/breached %s cannot make an execution checkpoint',kind=>{const f=signingFixture();let p=f.preview,w=f.w,r=roles;if(kind==='gas')p={...p,proposedGasLimit:1000001n};if(kind==='fee')p={...p,fees:{...p.fees,fees:p.fees.fees.map(x=>({...x,baseFeeWei:2000000000n}))}};if(kind==='nonce')p={...p,nonce:3n};if(kind==='window')w=schedule();if(kind==='roles')r={...roles,D:roles.V};expect(()=>approvePreview(p,f.review(),f.sha,r,w,{}, {},f.now)).toThrow();});
it('every prior verified step and external nonce consumption are enforced per actor',()=>{const f=signingFixture(),e:any={};for(let i=1;i<11;i++)e[i]={status:'VERIFIED',intentDigest:'b'.repeat(64),hash:`0x${'a'.repeat(64)}`};expect(expectedNonce(f.approval,11,e)).toBe(10n);e[9].status='SUBMISSION_UNKNOWN';expect(()=>expectedNonce(f.approval,11,e)).toThrow();});
it('durable one-shot handoff burns the local checkpoint before wallet access and survives invalidation',()=>{const f=signingFixture(),p=approvePreview(f.preview,f.review(),f.sha,roles,f.w,{}, {},f.now),e=prepareOnce({},1,p.intent.digest),claimed=claimPreview(p,f.sha,e,3,p.execution.digest,f.now);expect(claimed[1].status).toBe('SUBMISSION_UNKNOWN');expect(invalidate(claimed)[1].status).toBe('SUBMISSION_UNKNOWN');expect(()=>claimPreview(p,f.sha,claimed,3,p.execution.digest,f.now)).toThrow();expect(registerHash(claimed,1,`0x${'a'.repeat(64)}`)[1].hash).not.toBeNull();});
it.each(['digest','revision','expiry','approval'])('handoff rejects changed %s',kind=>{const f=signingFixture(),p=approvePreview(f.preview,f.review(),f.sha,roles,f.w,{}, {},f.now);expect(()=>claimPreview(p,kind==='approval'?'0'.repeat(64):f.sha,prepareOnce({},1,p.intent.digest),kind==='revision'?4:3,kind==='digest'?'bad':p.execution.digest,kind==='expiry'?f.now+60001:f.now)).toThrow();});
it('unsigned serialization has no signature and hash binds exact gas, fees, calldata and nonce',()=>{const f=signingFixture(),p=approvePreview(f.preview,f.review(),f.sha,roles,f.w,{}, {},f.now),t=p.execution.transaction;const parsed=parseTransaction(serializeTransaction({type:'eip1559',chainId:11155111,nonce:2,gas:120000n,maxFeePerGas:2000000000n,maxPriorityFeePerGas:1000000000n,value:0n,data:'0x1234',accessList:[]}));expect(parsed.r).toBeUndefined();expect(unsignedSigningHash({...t,nonce:'0x3'})).not.toBe(p.execution.signingPayloadHash);});
it.each(['type','gas','maxFeePerGas','maxPriorityFeePerGas'])('wallet cannot edit the reviewed %s envelope unnoticed',field=>{const f=signingFixture(),p=approvePreview(f.preview,f.review(),f.sha,roles,f.w,{}, {},f.now);expect(()=>assertActualEnvelope(p,p.execution.transaction)).not.toThrow();expect(()=>assertActualEnvelope(p,{...p.execution.transaction,[field]:'0x1'})).toThrow();});

it('confirmation policy persists without an activated signer after restart/expiry',()=>{const f=signingFixture(),p=approvePreview(f.preview,f.review(),f.sha,roles,f.w,{}, {},f.now);expect(receiptConfirmations(p)).toBe(2);expect(()=>receiptConfirmations({...p,execution:{...p.execution,confirmations:undefined}} as any)).toThrow();});

function tokenFixture(){
 const f=signingFixture(),policy={notBeforeUTC:f.approval.validFromUTC,expiresUTC:f.approval.t0UTC,from:roles.D,nonce:'2',calldataKeccak256:keccak256(f.preview.intent.data),signingPayloadHash:unsignedSigningHash(walletTransaction(f.preview,2000000000n,1000000000n)),expectedCREATE:getContractAddress({from:roles.D,nonce:2n})};
 const m={...f.config.manifest,preT0ProjectToken:policy},raw=JSON.stringify(m),config=configure(raw,{optIn:true,profile:PROFILE,chainId:CHAIN,candidateSHA:CANDIDATE,manifestSHA256:digest(raw),origin:'http://127.0.0.1:4337',maxBlockAgeSeconds:120});
 const approval:OwnerApproval={...f.approval,manifestSHA256:config.manifestSHA256,expiresUTC:policy.expiresUTC,projectTokenOnly:{...policy,approvals:{manifest:'test:item1',schedule:'test:item2',caps:'test:item3',activation:'test:item4',transaction:'test:item5'}}};
 const text=JSON.stringify(approval),sha=digest(text),review=()=>reviewOwnerApproval(text,config,{candidateSHA:approval.candidateSHA,approvalSHA256:sha},f.now),preview={...f.preview,intent:{...f.preview.intent,manifestSHA256:config.manifestSHA256}};
 const pair=['publicnode','tenderly'].map(id=>({id,read:async(method:string):Promise<any>=>{if(method==='eth_chainId')return '0xaa36a7';if(method==='eth_blockNumber')return '0xa';if(method==='eth_getBlockByNumber')return {number:'0xa',hash:'0x'+'a'.repeat(64),parentHash:'0x'+'b'.repeat(64),timestamp:'0x'+Math.floor(f.now/1000).toString(16)};if(method==='eth_getCode')return '0x';if(['eth_getTransactionCount','eth_getBalance'].includes(method))return '0x0';throw Error('Unexpected RPC');}}));
 return {...f,config,approval,sha,review,preview,pair};
}
it('pre-T0 ProjectToken approval preserves the original T0 and all vesting timestamps',async()=>{
 const f=tokenFixture(),a=f.review(),p=approvePreview(f.preview,a,f.sha,roles,f.w,{}, {},f.now);
 expect(a.t0UTC).toBe(f.approval.t0UTC);expect(p.execution.projectTokenOnly?.signingPayloadHash).toBe(a.projectTokenOnly?.signingPayloadHash);
 await expect(transactionTimeGate(f.config,f.pair as any,{},1,f.w,{},a)).resolves.toHaveProperty('chainId',11155111);
 await expect(transactionTimeGate(f.config,f.pair as any,{},1,f.w,{})).rejects.toThrow(/Waiting until approved T0/);
 expect(()=>assertExecutionTime(p,f.w,BigInt(f.now/1000))).not.toThrow();
});
it.each(['manifest','schedule','caps','activation','transaction'])('pre-T0 activation requires separate explicit %s approval',item=>{
 const f=tokenFixture(),a=structuredClone(f.approval);delete (a.projectTokenOnly!.approvals as any)[item];const raw=JSON.stringify(a);expect(()=>reviewOwnerApproval(raw,f.config,{candidateSHA:a.candidateSHA,approvalSHA256:digest(raw)},f.now)).toThrow();
});
it.each(['eth_getCode','eth_getTransactionCount','eth_getBalance'])('pre-T0 refuses a used/funded predicted CREATE target (%s)',async method=>{
 const f=tokenFixture(),read=f.pair[1].read;f.pair[1].read=async m=>m===method?(method==='eth_getCode'?'0x00':'0x1'):read(m);await expect(transactionTimeGate(f.config,f.pair as any,{},1,f.w,{},f.review())).rejects.toThrow(/used\/funded/);
});
it.each(['missingScope','reusedReferences','changedManifest','changedExpiry','changedCREATE','changedNonce','blankReference'])('pre-T0 record rejects %s',kind=>{
 const f=tokenFixture(),a=structuredClone(f.approval);if(kind==='missingScope')delete a.projectTokenOnly;if(kind==='reusedReferences')a.projectTokenOnly!.approvals.transaction=a.projectTokenOnly!.approvals.manifest;if(kind==='changedManifest')a.projectTokenOnly!.calldataKeccak256='0x'+'0'.repeat(64) as Hex;if(kind==='changedExpiry')a.expiresUTC=new Date(Date.parse(a.t0UTC)+1000).toISOString().replace('.000Z','Z');if(kind==='changedCREATE')a.projectTokenOnly!.expectedCREATE=roles.V;if(kind==='changedNonce')a.initialNonces.D='3';if(kind==='blankReference')a.projectTokenOnly!.approvals.activation=' ';const raw=JSON.stringify(a);expect(()=>reviewOwnerApproval(raw,f.config,{candidateSHA:a.candidateSHA,approvalSHA256:digest(raw)},f.now)).toThrow();
});
it.each(Array.from({length:17},(_,i)=>i+2))('ProjectToken-only permission keeps step %i locked even after T0',async step=>{
 const f=tokenFixture(),a=f.review();expect(()=>assertApprovalStep(a,step)).toThrow(/other17/);expect(()=>approvePreview({...f.preview,intent:{...f.preview.intent,step}},a,f.sha,roles,f.w,{}, {},f.now)).toThrow(/other17/);
 await expect(transactionTimeGate(f.config,f.pair as any,{},step,f.w,{},a)).rejects.toThrow(/other17/);
 expect(()=>approvePreview({...f.preview,intent:{...f.preview.intent,step}},a,f.sha,roles,f.w,{}, {},Date.parse(a.t0UTC)+1)).toThrow();
});
it.each(['data','contract','id','chain','to','value','gas','fee','nonce'])('pre-T0 preview cannot change exact transaction %s',kind=>{
 const f=tokenFixture(),p=structuredClone(f.preview);if(kind==='data')p.intent.data='0x1235';if(kind==='contract')p.intent.contract='ProjectVestingVault';if(kind==='id')p.intent.id='deploy-vesting';if(kind==='chain')p.intent.chainId=1 as any;if(kind==='to')p.intent.to=roles.V;if(kind==='value')p.intent.value=1n as any;if(kind==='gas')p.proposedGasLimit--;if(kind==='fee')f.approval.transactions[0].maxFeePerGasWei='1999999999';if(kind==='nonce')p.nonce=3n;
 expect(()=>approvePreview(p,f.approval,f.sha,roles,f.w,{}, {},f.now)).toThrow();
});
it('pre-T0 handoff retains UNKNOWN/duplicate, nonce, budget, expiry and saved inclusion-time checks',()=>{
 const f=tokenFixture(),a=f.review(),p=approvePreview(f.preview,a,f.sha,roles,f.w,{}, {},f.now),entries=prepareOnce({},1,p.intent.digest),claimed=claimPreview(p,f.sha,entries,3,p.execution.digest,f.now);
 expect(()=>claimPreview(p,f.sha,claimed,3,p.execution.digest,f.now)).toThrow();expect(()=>approvePreview(f.preview,a,f.sha,roles,f.w,claimed,{1:p},f.now)).toThrow(/Unknown/);
 const saved=JSON.parse(JSON.stringify(p,(_,v)=>typeof v==='bigint'?{$bigint:String(v)}:v),(_,v)=>v&&typeof v==='object'&&'$bigint'in v?BigInt(v.$bigint):v);
 expect(receiptConfirmations(saved)).toBe(2);expect(()=>assertExecutionTime(saved,f.w,BigInt(f.now/1000))).not.toThrow();
 expect(()=>assertExecutionTime(saved,f.w,BigInt(Date.parse(a.t0UTC)/1000))).toThrow(/pre-T0/);expect(()=>assertExecutionTime(saved,f.w,BigInt(Date.parse(a.projectTokenOnly!.notBeforeUTC)/1000)-1n)).toThrow();
 expect(()=>approvePreview(f.preview,a,f.sha,roles,f.w,{}, {},Date.parse(a.t0UTC))).toThrow();expect(()=>claimPreview(p,f.sha,entries,3,p.execution.digest,Date.parse(a.t0UTC))).toThrow();
 const full={...a};delete full.projectTokenOnly;const legacy=approvePreview(f.preview,full,f.sha,roles,f.w,{}, {},f.now);expect(()=>assertExecutionTime(legacy,f.w,BigInt(f.now/1000))).toThrow(/execution/);
});
it.each([undefined,[{address:roles.V,storageKeys:[]}]])('pre-T0 receipt cannot silently omit/change the approved empty access list (%j)',accessList=>{
 const f=tokenFixture(),p=approvePreview(f.preview,f.review(),f.sha,roles,f.w,{}, {},f.now);expect(()=>assertActualEnvelope(p,{...p.execution.transaction,accessList:[]})).not.toThrow();expect(()=>assertActualEnvelope(p,{...p.execution.transaction,accessList})).toThrow(/access list/);
});
