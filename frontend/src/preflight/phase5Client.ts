import {discoverMetaMask,OwnerWalletSession,type DevelopmentProvider} from './phase5Wallet';
import {isAddress,zeroAddress,formatEther} from 'viem';
import {boundedRead,ReadDeadlineError,NETWORK_UI_TIMEOUT_MS} from './phase5Request';
import {OwnerTransactionSigner,type SigningCard} from './phase5SignerClient';
const $=(id:string)=>document.getElementById(id)!;
const input=(id:string)=>$(id) as HTMLInputElement;
const select=(id:string)=>$(id) as HTMLSelectElement;
const roles=['D','B','V'] as const;
let session:OwnerWalletSession|undefined;let viewRevision=0;let invalidation:Promise<unknown>=Promise.resolve();
let provider:DevelopmentProvider|undefined;let connectedAccounts:string[]=[];let ownerProviderSelected=false;
let roleViewRevision=0;
let rpcPending=false;
let signingCard:SigningCard|undefined;let expiryTimer:ReturnType<typeof setTimeout>|undefined;const signer=new OwnerTransactionSigner();
function clearSigning(){signingCard=undefined;clearTimeout(expiryTimer);$('owner-signing-controls').hidden=true;input('confirm-transaction').checked=false;($('sign-transaction') as HTMLButtonElement).disabled=true;}
function showPreview(result:any,ok:boolean){
 clearSigning();if(!ok||!result.intent){$('signing-status').textContent=`Preview blocked: ${result.reason??'Missing verified inputs'}. No wallet action available.`;return;}
 const role=result.intent.actor,active=session?.valid?session.active:undefined;
 $('transaction-preview').textContent=JSON.stringify({step:result.intent.step,action:result.intent.id,contract:result.intent.contract,chainId:result.intent.chainId,from:role,connectedAccount:active??'CONNECT_REQUIRED',to:result.intent.to,nonce:result.nonce,calldata:result.intent.data,valueWei:'0',simulation:result.status,gasEstimates:result.gasEstimates,gasLimit:result.proposedGasLimit,maxFeePerGasWei:result.fees?.planningMaxFeeWei,priorityFeeWei:result.execution?.priorityFeeWei,maximumETHExposureWei:result.maxCostWei,maximumETHExposureETH:result.maxCostWei!==undefined?formatEther(BigInt(result.maxCostWei)):null,expectedReceipt:result.expectedReceipt,expectedStateTransition:result.expectedStateTransition,asOf:result.asOf,manifestSHA256:result.intent.manifestSHA256,signingPayloadHash:result.execution?.signingPayloadHash,expiresMS:result.execution?.expiresMS,activationScope:result.execution?.projectTokenOnly?'PROJECTTOKEN_TX1_ONLY':'SEPARATE_OWNER_APPROVAL_REQUIRED',preT0Permission:result.execution?.projectTokenOnly},null,2);
 if(result.signingAllowed!==true||result.executionAllowed!==true||!result.execution||!active||active.toLowerCase()!==role.toLowerCase()||result.execution.expiresMS<=Date.now()){$('signing-status').textContent='Unsigned preview only. Exact Owner activation, current wallet/chain and fresh checkpoint are required. Signing disabled.';return;}
 signingCard={step:result.intent.step,manifestSHA256:result.intent.manifestSHA256,signingAllowed:true,executionAllowed:true,execution:result.execution};$('owner-signing-controls').hidden=false;$('signing-status').textContent='Owner-approved local workflow. Review this exact transaction, tick confirmation, then open MetaMask yourself. Never bypass a wallet warning.';
 expiryTimer=setTimeout(()=>{clearSigning();$('signing-status').textContent='Checkpoint expired. Prepare and review a fresh preview. No wallet request was made.';},Math.max(0,result.execution.expiresMS-Date.now()));
}
const rpcPaths=new Set(['/api/phase5/network','/api/phase5/state','/api/phase5/events','/api/phase5/preview','/api/phase5/reconcile','/api/phase5/unknown','/api/phase5/claim','/api/phase5/acceptance']);
function networkStatus(message:string,state:'pending'|'error'|'success'='pending'){$('network-status').textContent=message;$('network-status').dataset.state=state;}
function showNetwork(result:any,ok:boolean){
 if(!ok||result.status==='BUSY'||result.status==='BLOCKED'){networkStatus(result.status==='BUSY'?'Another server read is running. Wait for it to finish, then click Read nonce / balances manually. No automatic retry.':`${result.code??'RPC_READ_FAILED'}: ${result.reason??'Independent verification failed.'} ${result.diagnostic?`Provider ${result.diagnostic.provider}, ${result.diagnostic.method}: ${result.diagnostic.classification}.`:''} Retry manually only.`,'error');$('network-result').textContent='No verified wallet sample accepted.';return;}
 if(result.signingAllowed!==false||result.executionAllowed!==false||!result.network||!result.wallets){networkStatus('Incomplete read-only response; no verified sample accepted. Retry manually only.','error');return;}
 networkStatus('Dual-RPC read completed. Nonces/balances below are observations; an approved budget is still required. Signing and execution disabled.','success');$('network-result').textContent=JSON.stringify({observedUTC:result.observedUTC,chainId:result.network.chainId,block:result.network.block,roles:result.roles,wallets:result.wallets},null,2);
}
const display=(v:unknown)=>{$('report').textContent=JSON.stringify(v,null,2);};
const walletStatus=(message:string)=>{$('wallet-status').textContent=message;};
function roleStatus(message:string,state:'pending'|'error'|'success'='pending',focus=false){const el=$('roles-status');el.textContent=message;el.dataset.state=state;el.setAttribute('role',state==='error'?'alert':'status');if(focus){el.focus({preventScroll:true});el.scrollIntoView({block:'center'});}}
function clearConfirmations(){roleViewRevision++;for(const role of roles)input(`confirm-${role}`).checked=false;input('ownership').checked=false;input('testOnly').checked=false;roleStatus('Confirmations cleared by reconnect/account/chain/provider change. Public addresses retained. After selecting all three accounts, confirm D, B, V, ownership and test-only again.');}
function clearConnection(){connectedAccounts=[];select('wallet-account').replaceChildren(new Option('Not connected',''));select('wallet-account').disabled=true;for(const role of roles)($( `assign-${role}`) as HTMLButtonElement).disabled=true;clearConfirmations();}
function sessionChanged(){
 clearSigning();
 clearConnection();walletStatus('Session invalidated: account, chain or provider changed, or a new connection started. Click Connect MetaMask to verify Sepolia again.');
 networkStatus('Session changed; previous wallet sample is no longer current. Review roles and request a new read manually.');$('network-result').textContent='No current verified wallet sample.';
 viewRevision++;invalidation=invalidation.then(async()=>{const r=await fetch('/api/phase5/invalidate',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(!r.ok)throw Error('Server invalidation unavailable');});void invalidation.catch(()=>display({status:'BLOCKED',signingAllowed:false}));display({status:'SESSION_INVALIDATED',signingAllowed:false});
}
const discovery=discoverMetaMask(window,()=>{
 const previous=select('wallet-provider').value;
 select('wallet-provider').replaceChildren(new Option('Select MetaMask provider',''),...discovery.choices.map((c,i)=>new Option(`${c.label} ${i+1}`,String(i))));
 select('wallet-provider').value=provider||ownerProviderSelected?previous:discovery.choices.length===1?'0':'';
 if(!session)walletStatus('MetaMask detected. Select its provider, then click Connect MetaMask to request account access.');
});
discovery.refresh();
if(!discovery.choices.length)walletStatus('MetaMask not detected. Open this URL in the browser profile with the MetaMask extension enabled, then click Connect MetaMask.');
select('wallet-provider').onchange=()=>{ownerProviderSelected=true;if(session)session.dispose();else clearConnection();session=undefined;provider=undefined;walletStatus('Provider selection changed. Click Connect MetaMask; no wallet request was made.');};
async function api(path:string,body?:unknown,onCurrentResult?:(result:any,ok:boolean)=>void){
 const rpc=rpcPaths.has(path),network=path==='/api/phase5/network';if(rpc&&rpcPending)return;
 const revision=++viewRevision;let displayed=false;
 if(rpc){rpcPending=true;for(const id of ['network','states','events','preview','receipt','unknown','acceptance'])($(id) as HTMLButtonElement).disabled=true;}
 if(network){networkStatus('Reading both independent RPCs… up to 45 seconds on the server. No automatic retry.');$('network-result').textContent='Read pending; no current sample accepted.';}
 try{
  await invalidation;if(revision!==viewRevision)return;
  const read=async(signal?:AbortSignal)=>{const r=await fetch(path,{...(body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),...(signal?{signal}:{})});return {r,result:await r.json()};};
  const {r,result}=rpc?await boundedRead(signal=>read(signal),NETWORK_UI_TIMEOUT_MS):await read();
  if(revision===viewRevision){displayed=true;display(result);if(network)showNetwork(result,r.ok);onCurrentResult?.(result,r.ok);}return result;
 }catch(error){if(network){if(revision===viewRevision){displayed=true;const result={status:'BLOCKED',code:error instanceof ReadDeadlineError?'UI_READ_TIMEOUT':'LOCAL_READ_FAILED',reason:'Read did not complete. No result was accepted. Check server readiness, then retry manually only.',autoRetry:false,signingAllowed:false,executionAllowed:false};display(result);showNetwork(result,false);}return;}throw error;}
 finally{if(network&&!displayed)networkStatus('Read result superseded by a session or view change. Review roles, then request a fresh read manually.');if(rpc){rpcPending=false;for(const id of ['network','states','events','preview','receipt','unknown','acceptance'])($(id) as HTMLButtonElement).disabled=false;}}
}
function run(fn:()=>Promise<unknown>){void fn().catch(()=>display({status:'BLOCKED',reason:'Readiness unavailable or wallet interaction rejected. Review wallet warnings; no retry/signing was attempted.',signingAllowed:false}));}
$('connect-wallet').onclick=()=>run(async()=>{
 const button=$('connect-wallet') as HTMLButtonElement;button.disabled=true;
 try{
  discovery.refresh();const choice=discovery.choices[Number(select('wallet-provider').value)];
  if(select('wallet-provider').value===''||!choice){walletStatus('No MetaMask provider selected. Enable the MetaMask extension in this browser and select its provider.');throw Error('MetaMask required');}
  if(provider!==choice.provider){session?.dispose();provider=choice.provider;session=new OwnerWalletSession(provider,sessionChanged);}
  const current=session!;const connecting=current.connect(true,location.origin);walletStatus('Waiting for MetaMask consent. Only account access is requested; no signature.');
  const connected=await connecting;await invalidation;if(session!==current||!current.valid||current.revision!==connected.revision)throw Error('Wallet session changed before display');
  connectedAccounts=connected.accounts;select('wallet-account').replaceChildren(...connectedAccounts.map(a=>new Option(a,a)));select('wallet-account').disabled=false;for(const role of roles)($(`assign-${role}`) as HTMLButtonElement).disabled=false;
  walletStatus(`Connected · Sepolia verified (11155111) · ${connected.accounts.length} public account(s). Signing disabled.`);display(connected);
 }catch(error){if(select('wallet-provider').value!=='')walletStatus((error as {code?:number})?.code===4001?'Connection rejected by Owner. Click Connect MetaMask to try again.':'Connection blocked. Unlock MetaMask and manually select Sepolia (11155111), then click Connect MetaMask. No network switch or signing was requested.');throw error;}
 finally{button.disabled=false;}
});
for(const role of roles)$(`assign-${role}`).onclick=()=>run(async()=>{
 const address=select('wallet-account').value;if(!session?.valid||!session.active||!connectedAccounts.includes(address))throw Error('Connect required');await session.check(session.active,session.revision);
 input(`role-${role}`).value=address;input(`confirm-${role}`).disabled=false;input(`confirm-${role}`).checked=false;input('ownership').checked=false;input('testOnly').checked=false;roleViewRevision++;roleStatus(`Role ${role} selected. After selecting all three accounts, confirm each role, ownership and test-only.`);display({status:'ROLE_SELECTED_OWNER_CONFIRMATION_REQUIRED',role,address,signingAllowed:false});
});
for(const id of [...roles.map(r=>`confirm-${r}`),'ownership','testOnly'])input(id).onchange=()=>{roleViewRevision++;roleStatus('Review all three addresses and required checkboxes, then click Confirm public roles to save.');};
$('roles').onclick=()=>run(async()=>{
 const addresses=Object.fromEntries(roles.map(r=>[r,input(`role-${r}`).value])),errors:string[]=[];
 for(const role of roles){if(!isAddress(addresses[role])||addresses[role].toLowerCase()===zeroAddress)errors.push(`Select a valid nonzero public address for role ${role}.`);if(!input(`confirm-${role}`).checked)errors.push(`Confirm role ${role}.`);}
 if(new Set(Object.values(addresses).map(a=>a.toLowerCase())).size!==3)errors.push('D/B/V must use three different public addresses.');
 if(!input('ownership').checked)errors.push('Confirm ownership/control of all three accounts.');if(!input('testOnly').checked)errors.push('Confirm test-only wallets with no real financial assets.');
 if(errors.length){roleStatus(errors.join(' '),'error',true);display({status:'DENIED',reason:'Owner must confirm each D / B / V public address and required attestations.',errors,signingAllowed:false});return;}
 const button=$('roles') as HTMLButtonElement,roleRevision=roleViewRevision;button.disabled=true;roleStatus('Saving public role confirmations locally. Signing and execution remain disabled.');
 try{await api('/api/phase5/roles',{roles:addresses,ownership:true,testOnly:true},(result,ok)=>{if(roleRevision!==roleViewRevision)return;if(ok&&result.ownership==='OWNER_ATTESTED_NOT_CRYPTOGRAPHICALLY_PROVEN'&&result.signingAllowed===false&&result.executionAllowed===false&&roles.every(r=>result.roles?.[r]?.toLowerCase()===addresses[r].toLowerCase()))roleStatus('Public roles confirmed: D, B and V saved. Signing and execution remain disabled.','success',true);else roleStatus('Role confirmation rejected by the local server. Roles may be locked by a known/unknown submission, or validation failed. Read readiness and review the saved roles; no signing or retry was performed.','error',true);});}
 catch(error){if(roleRevision===roleViewRevision)roleStatus('Could not verify that the local server saved these roles. Check the server, then use Read readiness before trying again. Signing and execution remain disabled.','error',true);throw error;}
 finally{button.disabled=false;}
});
$('load').onclick=()=>run(()=>{const revision=roleViewRevision;return api('/api/phase5/health',undefined,(result,ok)=>{if(!ok||revision!==roleViewRevision)return;if(result.preparedCheckpoint)showPreview(result.preparedCheckpoint,true);if(result.roles&&typeof result.roles==='object'&&roles.every(r=>isAddress(result.roles[r])&&result.roles[r].toLowerCase()!==zeroAddress)&&new Set(roles.map(r=>result.roles[r].toLowerCase())).size===3){for(const role of roles){input(`role-${role}`).value=result.roles[role];input(`confirm-${role}`).disabled=false;}clearConfirmations();roleStatus('Saved public roles loaded from the local server. Review D/B/V, tick all five confirmations, then Confirm public roles. Wallet access and signing were not requested.','pending',true);}});});
$('network').onclick=()=>run(()=>api('/api/phase5/network'));
$('states').onclick=()=>run(()=>api('/api/phase5/state'));
$('events').onclick=()=>run(()=>api('/api/phase5/events'));
$('acceptance').onclick=()=>run(()=>api('/api/phase5/acceptance'));
$('window').onclick=()=>run(()=>api('/api/phase5/window',{t0UTC:($('t0') as HTMLInputElement).value||undefined}));
$('preview').onclick=()=>run(async()=>{clearSigning();const step=Number(($('step') as HTMLInputElement).value);if(session?.valid){const r=await fetch('/api/phase5/health');const health=await r.json(),role=health.ledger?.[step-1]?.actor,account=health.roles?.[role];if(account)await session.check(account,session.revision);}return api('/api/phase5/preview',{step},showPreview);});
$('receipt').onclick=()=>run(()=>api('/api/phase5/reconcile',{step:Number(($('step') as HTMLInputElement).value),hash:($('hash') as HTMLInputElement).value}));
// Passive discovery only on load; a separately activated, trusted Owner click is required for the dormant wallet handoff.

$('unknown').onclick=()=>run(()=>api('/api/phase5/unknown',{step:Number(($('step') as HTMLInputElement).value)}));
input('confirm-transaction').onchange=()=>{($('sign-transaction') as HTMLButtonElement).disabled=!signingCard||!input('confirm-transaction').checked;};
$('sign-transaction').onclick=event=>run(async()=>{
 if(!signingCard||!input('confirm-transaction').checked)throw Error('Exact Owner transaction confirmation required');
 const card=signingCard;clearSigning();$('transaction-result').textContent='Requesting one durable checkpoint handoff. MetaMask requires your approval. No automatic retry.';
 try{const hash=await signer.request(event,card,session,provider,{
  claim:(step,digest)=>api('/api/phase5/claim',{step,digest}),
  rememberHash:(step,hash)=>{input('hash').value=hash;$('transaction-result').textContent=`Wallet returned ${hash}. Reconciliation required; never resend.`;try{sessionStorage.setItem('P510-returned-hash',JSON.stringify({step,hash,manifestSHA256:card.manifestSHA256??null}));}catch{/* Visible hash remains; server registration must still run. */}},
  recordHash:async(step,hash)=>{const r=await api('/api/phase5/reconcile',{step,hash});$('transaction-result').textContent=`${hash} — ${r?.status??'SERVER_ACK_UNKNOWN'}. ${r?.status==='VERIFIED'?'Receipt and post-state verified; Codex may prepare the next checkpoint.':'STOP for read-only reconciliation; never resend.'}`;return r;},
 },location.origin);input('hash').value=hash;}
 catch{ $('transaction-result').textContent='STOP: rejected, interrupted, expired or unknown wallet handoff. Check MetaMask activity and the local journal; use the known hash for read-only reconciliation. Never retry or replace automatically.'; }
});
