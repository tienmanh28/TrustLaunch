/** Dormant browser handoff. Only a trusted Owner click can request one MetaMask transaction. */
import {unsignedSigningHash,type WalletTransaction} from './phase5Signing';
import {type OwnerWalletSession,type DevelopmentProvider} from './phase5Wallet';
export type SigningCard={step:number;manifestSHA256?:string;signingAllowed:boolean;executionAllowed:boolean;execution:{digest:string;expiresMS:number;transaction:WalletTransaction;signingPayloadHash:string}};
export class OwnerTransactionSigner {
 private pending=false;private used=new Set<string>();
 async request(event:{isTrusted:boolean},card:SigningCard,session:OwnerWalletSession|undefined,provider:DevelopmentProvider|undefined,io:{claim:(step:number,digest:string)=>Promise<any>;recordHash:(step:number,hash:string)=>Promise<unknown>;rememberHash:(step:number,hash:string)=>void},origin:string){
  if(!event.isTrusted||origin!=='http://127.0.0.1:4337'||!card.signingAllowed||!card.executionAllowed||!session||!provider||!card.execution||card.execution.expiresMS<=Date.now()||this.pending||this.used.has(card.execution.digest))throw Error('Explicit fresh Owner checkpoint/activation required; no retry');
  this.pending=true;this.used.add(card.execution.digest);const revision=session.revision,t=card.execution.transaction;
  try{
   if(t.chainId!=='0xaa36a7'||t.type!=='0x2'||t.value!=='0x0'||unsignedSigningHash(t)!==card.execution.signingPayloadHash)throw Error('Unsigned preview payload mismatch');
   await session.check(t.from,revision);
   const handoff=await io.claim(card.step,card.execution.digest);
   if(handoff.status!=='OWNER_WALLET_HANDOFF_ONCE'||handoff.signingAllowed!==true||handoff.executionAllowed!==true||handoff.step!==card.step||handoff.digest!==card.execution.digest||handoff.signingPayloadHash!==card.execution.signingPayloadHash||JSON.stringify(handoff.transaction)!==JSON.stringify(t)||handoff.expiresMS<=Date.now())throw Error('Handoff missing/changed/stale; STOP and reconcile, never retry');
   await session.check(t.from,revision);
   if(card.execution.expiresMS<=Date.now())throw Error('Checkpoint expired before wallet request; reconcile local unknown entry');
   // This is the only wallet-write call. MetaMask displays the exact transaction for Owner approval.
   const hash=await provider.request({method:'eth_sendTransaction',params:[t]});
   if(typeof hash!=='string'||!/^0x[0-9a-f]{64}$/i.test(hash))throw Error('Unknown wallet result; STOP, never resend');
   // A returned hash is retained even after account/chain change or failed server acknowledgement.
   io.rememberHash(card.step,hash);await io.recordHash(card.step,hash);return hash;
  }finally{this.pending=false;}
 }
}
