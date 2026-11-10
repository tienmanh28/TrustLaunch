// Readiness-only command: no wallet transport, transaction builder, signer or broadcast implementation.
import {readFileSync,writeFileSync} from 'node:fs';
import {toHex,zeroAddress} from 'viem';
import {CANDIDATE,CHAIN,PROFILE,configure,observeCommonBlock,observeWallet,rpcPair,RpcReadError,walletChecklist,type RpcObservation} from '../src/preflight/phase5Sepolia';
import {historicalAgreement,observeFees} from '../src/preflight/phase5Readiness';
const args=process.argv.slice(2),value=(name:string)=>{const n=args.indexOf(name);return n<0?undefined:args[n+1];};
let out:string|undefined;
const rpcObservations:RpcObservation[]=[];
try{
  if(process.env.NODE_ENV==='production')throw Error('Development/test readiness only; production runtime denied');
  const booleanFlags=new Set(['--opt-in','--read-network']),valueFlags=new Set(['--manifest','--profile','--chain-id','--candidate-sha','--manifest-sha256','--origin','--out']),seen=new Set<string>();
  for(let i=0;i<args.length;++i){const flag=args[i];if(seen.has(flag)||!booleanFlags.has(flag)&&!valueFlags.has(flag))throw Error('Unknown or duplicate readiness flag');seen.add(flag);
    if(valueFlags.has(flag)&&(!args[++i]||args[i].startsWith('--')))throw Error('Missing readiness flag value');}
  out=value('--out');
  const path=value('--manifest');if(!path)throw Error('--manifest required');const raw=readFileSync(path,'utf8'),draft=JSON.parse(raw);
  const config=configure(raw,{optIn:args.includes('--opt-in'),profile:value('--profile')??'',chainId:Number(value('--chain-id')),candidateSHA:value('--candidate-sha')??'',
    manifestSHA256:value('--manifest-sha256')??'',origin:value('--origin')??'',maxBlockAgeSeconds:120});
  const report:any={status:'PROPOSED_CONFIGURATION_VALIDATED',profile:PROFILE,chainId:CHAIN,candidateSHA:CANDIDATE,manifestSHA256:config.manifestSHA256,observedUTC:new Date().toISOString(),
    scopeApproved:draft.sandboxConfigurationApproval?.status==='APPROVED_TEST_CONFIGURATION_ONLY',signingAllowed:false,executionAllowed:false,ownerApproval:null,schedule:{status:draft.window.status,chosenWindowStartUTC:draft.window.chosenWindowStartUTC,exactDatesBound:false},network:'NOT TESTED',contracts:config.manifest.contracts.map(c=>({name:c.name,status:c.address?'NOT VERIFIED':'UNKNOWN_NOT_DEPLOYED',address:c.address})),wallets:Object.fromEntries(Object.entries(draft.wallets).map(([role,v])=>[role,{status:'UNKNOWN',address:(v as {address:unknown}).address,reason:'Owner wallet/budget/RPC evidence incomplete'}])),P510Execution:'BLOCKED'};
  report.walletChecklist=walletChecklist(Object.fromEntries(Object.entries(draft.wallets).map(([role,v])=>[role,(v as {address:string|null}).address])));
  if(args.includes('--read-network')){
    const pair=rpcPair(config,[draft.network.rpcA,draft.network.rpcB],undefined,rpcObservations);
    const observation=await observeCommonBlock(config,pair);report.network={status:'READ_ONLY_SAMPLE',...observation};
    const code=await Promise.all(pair.map(r=>r.read('eth_getCode',[zeroAddress,toHex(observation.block.number)])));
    if(code.some(c=>c!=='0x'))throw Error('Protocol zero-sentinel code disagreement');
    const recheck=await Promise.all(pair.map(r=>r.read('eth_getBlockByNumber',[toHex(observation.block.number),false])));
    if(recheck.some(b=>b?.hash?.toLowerCase()!==observation.block.hash||b?.number!==toHex(observation.block.number)))throw Error('Reorg during code capability check');
    report.historicalAnchor=await historicalAgreement(pair,12070535n,'0x60a79b7123c3d7f8d34138ff1b11bbb69fecb14928825dd649cd0d62ff8bc152');
    report.liveFees=await observeFees(config,pair);
    report.network.codeCapability={status:'VERIFIED_READ_METHOD',protocolZeroSentinel:true,result:'0x',notWalletAssignmentOrDeployedContractVerification:true};
    for(const [role,entry]of Object.entries(draft.wallets) as [string,{address:any}][])report.wallets[role]=await observeWallet(config,pair,observation.block,entry.address??undefined,undefined);
  }
  report.rpcObservations=rpcObservations;
  const json=JSON.stringify(report,(_,v)=>typeof v==='bigint'?v.toString():v,2)+'\n';if(out)writeFileSync(out,json);process.stdout.write(json);
}catch(e){const result=JSON.stringify({status:'BLOCKED',message:e instanceof Error?e.message:'Invalid readiness input',rpcDiagnostic:e instanceof RpcReadError?e.observation:undefined,rpcObservations,signingAllowed:false,executionAllowed:false,observedUTC:new Date().toISOString()},null,2)+'\n';if(out)writeFileSync(out,result);process.stderr.write(result);process.exitCode=1;}
