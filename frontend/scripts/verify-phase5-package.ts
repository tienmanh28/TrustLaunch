// Offline, unsigned artifact/dependency review. Produces no encodable deployment transaction.
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {keccak256,type Hex} from 'viem';
import {CANDIDATE,CHAIN,PROFILE,configure,digest} from '../src/preflight/phase5Sepolia';
const sha=(b:string|Uint8Array)=>createHash('sha256').update(b).digest('hex');
try{
  const [file,reviewedSHA]=process.argv.slice(2);if(!file||!reviewedSHA||process.argv.length!==4)throw Error('Explicit manifest and reviewed SHA required');
  const raw=readFileSync(file,'utf8'),m=JSON.parse(raw);configure(raw,{optIn:true,profile:PROFILE,chainId:CHAIN,candidateSHA:CANDIDATE,manifestSHA256:reviewedSHA,origin:'http://127.0.0.1:4337',maxBlockAgeSeconds:120});
  const root=resolve(import.meta.dirname,'../..'),unsigned=[];
  for(const c of m.contracts){const a=JSON.parse(readFileSync(resolve(root,`contracts/out/${c.name}.sol/${c.name}.json`),'utf8'));
    if(sha(readFileSync(resolve(root,c.source)))!==c.sourceSHA256||digest(JSON.stringify(a.abi))!==c.abiSHA256||keccak256(a.bytecode.object as Hex)!==c.creationBytecodeKeccak256)throw Error('Source/ABI/creation identity mismatch: '+c.name);
    if(a.metadata.compiler.version!==m.compiler.version||JSON.stringify(a.metadata.settings.optimizer)!==JSON.stringify(m.compiler.optimizer)||a.metadata.settings.evmVersion!==m.compiler.evmVersion||JSON.stringify(a.metadata.settings.metadata)!==JSON.stringify(m.compiler.metadata))throw Error('Compiler settings mismatch');
    const groups=Object.values(a.deployedBytecode.immutableReferences??{}) as {start:number;length:number}[][];
    groups.sort((a,b)=>a[0].start-b[0].start);if(JSON.stringify(groups)!==JSON.stringify(c.normalizedRuntime.immutableGroups))throw Error('Immutable references mismatch');
    let code=a.deployedBytecode.object.slice(2);for(const g of groups)for(const r of g)code=code.slice(0,r.start*2)+'0'.repeat(r.length*2)+code.slice((r.start+r.length)*2);
    if(code.length!==c.normalizedRuntime.bytes*2||keccak256(('0x'+code) as Hex)!==c.normalizedRuntime.keccak256)throw Error('Runtime template mismatch');
    for(const name of c.expectedEvents)if(!a.abi.some((x:any)=>x.type==='event'&&x.name===name))throw Error('Expected event missing: '+name);
    const ctor=a.abi.find((x:any)=>x.type==='constructor');const refs=m.constructorArgumentBindings[c.name];
    if(c.deployment.separateTransaction&&(!refs||refs.length!==(ctor?.inputs.length??0)))throw Error('Constructor bindings mismatch');
    unsigned.push({name:c.name,source:c.source,ABI:'VERIFIED_LOCAL',runtimeTemplate:'VERIFIED_LOCAL_NOT_ONCHAIN',immutableWitnesses:c.expectedImmutableWords,constructor:ctor?.inputs??[],argumentReferences:refs??'Atomic child created inside bootstrap; never separate external transaction',address:c.address,deployment:c.deployment,transaction:null,missing:'Actual addresses, exact timestamps, nonce, approved fees/manifest/transactions'});
  }
  console.log(JSON.stringify({status:'OFFLINE_PACKAGE_VERIFIED',sourceSHA:CANDIDATE,manifestSHA256:reviewedSHA,compiler:m.compiler,contracts:unsigned,separateDeploymentTransactions:unsigned.filter(x=>x.deployment.separateTransaction).length,signingAllowed:false,executionAllowed:false,ownerApproval:null},null,2));
}catch(e){console.error(e instanceof Error?e.message:'Package invalid');process.exitCode=1;}
