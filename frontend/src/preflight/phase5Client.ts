import {OwnerWalletSession,type DevelopmentProvider} from './phase5Wallet';
const $=(id:string)=>document.getElementById(id)!;
let session:OwnerWalletSession|undefined;let viewRevision=0;let invalidation:Promise<unknown>=Promise.resolve();
const display=(v:unknown)=>{$('report').textContent=JSON.stringify(v,null,2);};
async function api(path:string,body?:unknown){const revision=++viewRevision;await invalidation;if(revision!==viewRevision)return;const r=await fetch(path,body===undefined?undefined:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const result=await r.json();if(revision===viewRevision)display(result);return result;}
function run(fn:()=>Promise<unknown>){void fn().catch(()=>display({status:'BLOCKED',reason:'Readiness unavailable or wallet interaction rejected. Review wallet warnings; no retry/signing was attempted.',signingAllowed:false}));}
for(const role of ['D','B','V'])$(`connect-${role}`).onclick=()=>run(async()=>{
 const provider=(window as unknown as {ethereum?:DevelopmentProvider}).ethereum;if(!provider||provider.isMetaMask!==true)throw Error('MetaMask development wallet required; no fallback');
 session??=new OwnerWalletSession(provider,()=>{viewRevision++;invalidation=invalidation.then(async()=>{const r=await fetch('/api/phase5/invalidate',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});if(!r.ok)throw Error('Server invalidation unavailable');});void invalidation.catch(()=>display({status:'BLOCKED',signingAllowed:false}));display({status:'SESSION_INVALIDATED',signingAllowed:false});});
 const connected=await session.connect(true,location.origin);await invalidation;if(!session.valid||session.revision!==connected.revision)throw Error('Wallet session changed before display');($(`role-${role}`) as HTMLInputElement).value=connected.accounts[0];display(connected);
});
$('roles').onclick=()=>run(()=>api('/api/phase5/roles',{roles:Object.fromEntries(['D','B','V'].map(r=>[r,($(`role-${r}`) as HTMLInputElement).value])),ownership:($('ownership') as HTMLInputElement).checked,testOnly:($('testOnly') as HTMLInputElement).checked}));
$('load').onclick=()=>run(()=>api('/api/phase5/health'));
$('network').onclick=()=>run(()=>api('/api/phase5/network'));
$('states').onclick=()=>run(()=>api('/api/phase5/state'));
$('events').onclick=()=>run(()=>api('/api/phase5/events'));
$('window').onclick=()=>run(()=>api('/api/phase5/window',{t0UTC:($('t0') as HTMLInputElement).value||undefined}));
$('preview').onclick=()=>run(async()=>{const step=Number(($('step') as HTMLInputElement).value);if(session?.valid){const r=await fetch('/api/phase5/health');const health=await r.json(),role=health.ledger?.[step-1]?.actor,account=health.roles?.[role];if(account)await session.check(account,session.revision);}return api('/api/phase5/preview',{step});});
$('receipt').onclick=()=>run(()=>api('/api/phase5/reconcile',{step:Number(($('step') as HTMLInputElement).value),hash:($('hash') as HTMLInputElement).value}));
// No account enumeration, upstream RPC or wallet prompt on page load; no send/sign/switch API.

$('unknown').onclick=()=>run(()=>api('/api/phase5/unknown',{step:Number(($('step') as HTMLInputElement).value)}));
