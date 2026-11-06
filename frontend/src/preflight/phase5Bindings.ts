/** Receipt-derived observation bindings. Predictions never populate this store. */
import {getContractAddress,toHex,type Address,type Hex} from 'viem';
import {historicalAgreement} from './phase5Readiness';
import {verifyContractEvidence,type Config,type Rpc} from './phase5Sepolia';
import {verifiedRead,type Artifacts,type Preview,type Roles} from './phase5Execution';
export type DeploymentBinding={name:string;address:Address;deploymentBlock:string;creationTransactionHash:Hex;creationBlockHash:Hex;expectedImmutableWords:Hex[]};
export type Bindings=Record<string,DeploymentBinding>;

export function boundConfig(base:Config,bindings:Bindings,roles?:Roles):Config{
 const names=new Set(base.manifest.contracts.map(x=>x.name)),addresses=new Set<string>();
 for(const [name,b]of Object.entries(bindings)){
  if(!names.has(name)||b.name!==name||(!/^0x[0-9a-f]{40}$/i.test(b.address)||BigInt(b.address)===0n)||!/^\d+$/.test(b.deploymentBlock)||!/^0x[0-9a-f]{64}$/i.test(b.creationTransactionHash)||!/^0x[0-9a-f]{64}$/i.test(b.creationBlockHash)||(!Array.isArray(b.expectedImmutableWords)||b.expectedImmutableWords.length!==base.manifest.contracts.find(x=>x.name===name)!.normalizedRuntime.immutableGroups.length||b.expectedImmutableWords.some(w=>!/^0x[0-9a-f]{64}$/i.test(w)))||addresses.has(b.address.toLowerCase()))throw Error('Corrupt/duplicate receipt binding');addresses.add(b.address.toLowerCase());
 }
 const draft=base.manifest as any;
 return {...base,manifest:{...draft,contracts:base.manifest.contracts.map(x=>({...x,...bindings[x.name]})),...(roles?{wallets:{...draft.wallets,...Object.fromEntries(Object.entries(roles).map(([k,address])=>[k,{...draft.wallets?.[k],address}]))}}:{})}};
}
export async function recheckBindingHistory(pair:readonly Rpc[],bindings:Bindings){
 const seen=new Set<string>();for(const b of Object.values(bindings)){
  if(seen.has(b.creationTransactionHash))continue;seen.add(b.creationTransactionHash);
  await historicalAgreement(pair,BigInt(b.deploymentBlock),b.creationBlockHash);
  const receipts=await Promise.all(pair.map(r=>r.read('eth_getTransactionReceipt',[b.creationTransactionHash])));
  if(receipts.some(r=>!r||r.status!=='0x1'||r.blockHash?.toLowerCase()!==b.creationBlockHash.toLowerCase()||BigInt(r.blockNumber)!==BigInt(b.deploymentBlock)))throw Error('Previously verified deployment receipt reorg/missing');
 }
}

export async function receiptBindings(c:Config,pair:readonly Rpc[],a:Artifacts,p:Preview,receipt:any,previous:Bindings):Promise<Bindings>{
 if(p.intent.to)return previous;
 if(receipt.status!=='RECEIPT_VERIFIED_POSTSTATE_PENDING'||receipt.address?.toLowerCase()!==getContractAddress({from:p.intent.actor,nonce:p.nonce}).toLowerCase())throw Error('Canonical CREATE address mismatch');
 await historicalAgreement(pair,receipt.block,receipt.blockHash);
 const next={...previous};
 const add=async(name:string,address:Address,expected?:Hex[]|null)=>{
  if(previous[name]&&(previous[name].address.toLowerCase()!==address.toLowerCase()||previous[name].creationTransactionHash.toLowerCase()!==receipt.hash.toLowerCase()))throw Error('Existing deployment cannot be rebound');
  const desc=c.manifest.contracts.find(x=>x.name===name)!;
  const both=await Promise.all(pair.map(r=>r.read('eth_getCode',[address,toHex(receipt.block)])));if(both[0]!==both[1])throw Error('Creation runtime disagreement');
  const words=expected??desc.normalizedRuntime.immutableGroups.map(g=>('0x'+both[0].slice(2+g[0].start*2,2+(g[0].start+32)*2)) as Hex);
  verifyContractEvidence(a[name].abi,both[0],desc,words);
  next[name]={name,address,deploymentBlock:receipt.block.toString(),creationTransactionHash:receipt.hash,creationBlockHash:receipt.blockHash,expectedImmutableWords:words};
 };
 await add(p.intent.contract,receipt.address,p.immutableWords);
 if(p.intent.contract==='SandboxGovernanceBootstrap'){
  const point={block:{number:receipt.block,hash:receipt.blockHash},signingAllowed:false} as any;
  const cfg=boundConfig(c,next);
  for(const [index,name,fn]of [[1,'TimelockController','timelock'],[2,'SandboxGovernanceConfig','config'],[3,'TimelockedProtocolGovernor','governor']]as const){
   const {value}=await verifiedRead(cfg,pair,a,'SandboxGovernanceBootstrap',fn,[],point);
   const expected=getContractAddress({from:receipt.address,nonce:BigInt(index)});
   if(typeof value!=='string'||value.toLowerCase()!==expected.toLowerCase())throw Error('Atomic child CREATE/getter mismatch');
   await add(name,expected);
  }
 }
 return next;
}
