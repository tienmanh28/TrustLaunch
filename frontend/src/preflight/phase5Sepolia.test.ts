import {readFileSync} from 'node:fs';import {resolve} from 'node:path';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {keccak256,type Address,type Hex} from 'viem';
import {CANDIDATE,CHAIN,PROFILE,PROPOSED_RPC,READ_METHODS,configure,digest,observeCommonBlock,observeWallet,rpcPair,verifyContractEvidence,verifyWalletContext,walletChecklist,type Config,type Rpc,type ContractDraft} from './phase5Sepolia';
const raw=readFileSync(resolve(import.meta.dirname,'../../../docs/phase5-sepolia-preflight/MANIFEST.proposed.json'),'utf8');
const input={optIn:true,profile:PROFILE,chainId:CHAIN,candidateSHA:CANDIDATE,manifestSHA256:digest(raw),origin:'http://127.0.0.1:4337',maxBlockAgeSeconds:120};
const address=`0x${'1'.repeat(40)}` as Address,h=`0x${'1'.repeat(64)}` as Hex,other=`0x${'2'.repeat(64)}` as Hex;
let config:Config;
beforeEach(()=>{config=configure(raw,input);});
afterEach(()=>vi.useRealTimers());
it('binds exact bytes/candidate/profile and freezes the proposed manifest; never enables signing',()=>{
  expect(config.manifest.contracts).toHaveLength(8);expect(config.signingAllowed).toBe(false);expect(Object.isFrozen(config.manifest.contracts)).toBe(true);expect(Object.isFrozen(READ_METHODS)).toBe(true);expect(Object.isFrozen(PROPOSED_RPC[0])).toBe(true);
  expect(()=>{(config.manifest as any).sourceSHA='bad';}).toThrow();
});
it.each([{optIn:false},{profile:'full-dapp'},{chainId:1},{chainId:31337},{candidateSHA:'0'.repeat(40)},{manifestSHA256:'0'.repeat(64)},{origin:'https://trustlaunch.pages.dev'},{maxBlockAgeSeconds:0}])('fails closed for wrong readiness config: %j',patch=>{
  expect(()=>configure(raw,{...input,...patch})).toThrow();
});
it('missing manifest does not connect a wallet/RPC',()=>expect(()=>configure(undefined,input)).toThrow(/manifest/));
it.each(['network','source','execution','contracts'])('rejects a mismatched internally invalid manifest even with its new byte digest: %s',kind=>{
  const m=JSON.parse(raw);if(kind==='network')m.network.chainId=1;if(kind==='source')m.sourceSHA='bad';if(kind==='execution')m.executionAllowed=true;if(kind==='contracts')m.contracts.pop();const changed=JSON.stringify(m);expect(()=>configure(changed,{...input,manifestSHA256:digest(changed)})).toThrow();
});
it.each([{account:undefined,chainId:CHAIN},{account:address,chainId:31337},{account:`0x${'2'.repeat(40)}` as Address,chainId:CHAIN}])('wrong/disconnected wallet fails closed: %j',session=>{
  expect(()=>verifyWalletContext(config,address,session)).toThrow(/wallet/);
});
it('correct wallet is only a context observation, not authority',()=>expect(verifyWalletContext(config,address,{account:address,chainId:CHAIN}).signingAllowed).toBe(false));
it.each(['eth_sendTransaction','eth_sendRawTransaction','eth_requestAccounts','wallet_switchEthereumChain','anvil_mine','evm_increaseTime'])('cannot dispatch write/prompt/testnet time-warp: %s',async method=>{
  const fetcher=vi.fn(),pair=rpcPair(config,PROPOSED_RPC,fetcher);await expect(pair[0].read(method,[])).rejects.toThrow(/denied/);expect(fetcher).not.toHaveBeenCalled();
});
it('RPC failure causes one request, no retry or fallback to the other provider',async()=>{
  const fetcher=vi.fn().mockRejectedValue(new Error('secret backend URL details'));const pair=rpcPair(config,PROPOSED_RPC,fetcher);await expect(pair[0].read('eth_chainId',[])).rejects.toThrow('RPC publicnode unavailable; no retry/fallback');expect(fetcher).toHaveBeenCalledTimes(1);
});
it.each(['headers','body'])('bounds a stalled RPC %s response, aborts transport and never retries',async phase=>{
 vi.useFakeTimers();const observations:any[]=[];let signal!:AbortSignal,finish!:(v:any)=>void;
 const hung=new Promise<any>(r=>finish=r),fetcher=vi.fn(async(_url,init)=>{signal=init.signal;return phase==='headers'?hung:{ok:true,status:200,json:()=>hung};});
 const task=rpcPair(config,PROPOSED_RPC,fetcher as typeof fetch,observations)[0].read('eth_chainId',[]),rejected=expect(task).rejects.toMatchObject({observation:{provider:'publicnode',classification:'TIMEOUT'}});
 await vi.advanceTimersByTimeAsync(10000);await rejected;expect(signal.aborted).toBe(true);expect(fetcher).toHaveBeenCalledTimes(1);expect(observations).toHaveLength(1);
 finish(phase==='headers'?Response.json({jsonrpc:'2.0',id:1,result:'0xaa36a7'}):{jsonrpc:'2.0',id:1,result:'0xaa36a7'});await vi.advanceTimersByTimeAsync(1000);expect(observations).toHaveLength(1);expect(observations[0].classification).toBe('TIMEOUT');
});
it.each([{sources:[PROPOSED_RPC[0]]},{sources:[PROPOSED_RPC[0],PROPOSED_RPC[0]]},{sources:[{id:'publicnode',url:'http://127.0.0.1/'},PROPOSED_RPC[1]]}])('requires two explicit reviewed providers, no unverified URL',({sources})=>expect(()=>rpcPair(config,sources)).toThrow(/providers|URL/));
it('rejects mismatched JSON-RPC response identity',async()=>{
  const fetcher=vi.fn().mockResolvedValue(Response.json({jsonrpc:'2.0',id:999,result:'0xaa36a7'}));await expect(rpcPair(config,PROPOSED_RPC,fetcher)[0].read('eth_chainId',[])).rejects.toThrow(/unavailable/);
});
function pair(patch:Record<string,unknown>={}):Rpc[]{return ['publicnode','tenderly'].map(id=>({id,read:vi.fn(async(method:string,params:readonly unknown[])=>{
  if(method==='eth_blockNumber')return '0xa';
  if(method==='eth_chainId')return id==='tenderly'&&patch.wrongChain?'0x1':'0xaa36a7';
  if(method==='eth_getBlockByNumber')return {number:'0xa',hash:id==='tenderly'&&patch.fork?other:h,parentHash:h,timestamp:patch.stale?'0x1':'0x384'};
  if(method==='eth_getBalance')return '0x64';if(method==='eth_getTransactionCount')return patch.pending&&params[1]==='pending'?'0x1':'0x0';throw Error('Unexpected RPC method');
})}));}
it('dual RPC agrees on a fresh common block and rechecks it, without claiming finality or signing',async()=>{
  const r=await observeCommonBlock(config,pair(),1000n);expect(r.block.number).toBe(10n);expect(r.finalized).toBe(false);expect(r.signingAllowed).toBe(false);
});
it.each([{wrongChain:true},{fork:true},{stale:true}])('chain/fork/stale mismatch rejects: %j',async p=>await expect(observeCommonBlock(config,pair(p),1000n)).rejects.toThrow());
it('a reorg after the first shared block is rejected',async()=>{
  const r=pair();let n=0;const read=r[1].read;r[1].read=async(m,p)=>{const x=await read(m,p);if(m==='eth_getBlockByNumber'&&++n===3)return {...x,hash:other};return x;};await expect(observeCommonBlock(config,r,1000n)).rejects.toThrow(/Reorg/);
});
it('missing Owner wallet is UNKNOWN and does not make up an address or query nonce',async()=>{
  const r=pair();expect((await observeWallet(config,r,{number:10n,hash:h},undefined,undefined)).status).toBe('UNKNOWN');expect(r[0].read).not.toHaveBeenCalled();
});
it('nonce/balance observations require pending reconciliation and an approved ceiling',async()=>{
  expect((await observeWallet(config,pair(),{number:10n,hash:h},address,undefined)).status).toBe('UNKNOWN');
  await expect(observeWallet(config,pair({pending:true}),{number:10n,hash:h},address,1n)).rejects.toThrow(/Pending/);
  await expect(observeWallet(config,pair(),{number:10n,hash:h},address,101n)).rejects.toThrow(/Insufficient/);
  expect((await observeWallet(config,pair(),{number:10n,hash:h},address,50n)).signingAllowed).toBe(false);
});
it('ABI/runtime mismatch and missing/wrong immutable witnesses fail closed',()=>{
  const abi=[{type:'function',name:'fixture'}],word=`0x${'1'.repeat(64)}` as Hex,code=`0x60${word.slice(2)}00` as Hex;
  const c:ContractDraft={name:'unit fixture',address,abiSHA256:digest(JSON.stringify(abi)),normalizedRuntime:{bytes:34,immutableGroups:[[{start:1,length:32}]],keccak256:keccak256(`0x60${'0'.repeat(64)}00`)}};
  expect(verifyContractEvidence(abi,code,c,[word]).runtime).toBe(true);
  expect(()=>verifyContractEvidence([],code,c,[word])).toThrow(/ABI/);expect(()=>verifyContractEvidence(abi,'0x00',c,[word])).toThrow(/Runtime/);
  expect(()=>verifyContractEvidence(abi,code,c,[])).toThrow(/witness/);expect(()=>verifyContractEvidence(abi,code,c,[other])).toThrow(/binding/);
  expect(()=>verifyContractEvidence(abi,code,{...c,normalizedRuntime:{...c.normalizedRuntime,keccak256:h}},[word])).toThrow(/template/);
});

it('preserves the actual Anvil-only config path and rejects Sepolia through those existing guards',async()=>{
  const {validateVestingConfig}=await import('../features/vesting/config');const {validateGovernanceConfig}=await import('../features/governance/config');
  vi.stubEnv('VITE_APP_PRESENTATION','full-dapp');
  try{
    expect(validateVestingConfig({chainId:31337,rpcUrl:'http://127.0.0.1:8545/',vault:address}).chainId).toBe(31337);
    expect(()=>validateVestingConfig({chainId:11155111 as never,rpcUrl:'http://127.0.0.1:8545/',vault:address})).toThrow();
    const local={chainId:31337 as const,deploymentBlock:'0',votingAsset:address,contracts:[{kind:'TimelockedProtocolGovernor' as const,address:`0x${'2'.repeat(40)}` as Address},{kind:'TimelockController' as const,address:`0x${'3'.repeat(40)}` as Address},{kind:'SandboxGovernanceConfig' as const,address:`0x${'4'.repeat(40)}` as Address}]};
    expect(validateGovernanceConfig({chainId:31337,rpcUrl:'http://127.0.0.1:8545/',manifest:local}).chainId).toBe(31337);
    expect(()=>validateGovernanceConfig({chainId:11155111 as never,rpcUrl:'http://127.0.0.1:8545/',manifest:local})).toThrow();
  }finally{vi.unstubAllEnvs();}
});
it('wallet RPC chain is checked even if the caller supplies an expected-chain session',async()=>{
  await expect(observeWallet(config,pair({wrongChain:true}),{number:10n,hash:h},address,1n)).rejects.toThrow(/Wrong RPC chain/);
});
it('wallet balance disagreement and block reorg cannot be reported as a verified sample',async()=>{
  const r=pair(),original=r[1].read;r[1].read=async(m,p)=>m==='eth_getBalance'?'0x63':original(m,p);
  await expect(observeWallet(config,r,{number:10n,hash:h},address,1n)).rejects.toThrow(/disagreement/);
  const changed=pair();changed[1].read=async(m,p)=>m==='eth_getBlockByNumber'?{number:'0xa',hash:other,parentHash:h,timestamp:'0x384'}:original(m,p);
  await expect(observeWallet(config,changed,{number:10n,hash:h},address,1n)).rejects.toThrow(/reorg/);
});

it('RPC source override cannot bypass the exact pinned manifest selection',()=>{
  const fetcher=vi.fn();expect(()=>rpcPair(config,[PROPOSED_RPC[1],PROPOSED_RPC[0]],fetcher)).toThrow(/pinned manifest/);expect(fetcher).not.toHaveBeenCalled();
  const changed=JSON.parse(raw);changed.network.rpcB={id:'alchemy',url:'https://eth-sepolia.g.alchemy.com/v2/demo'};const text=JSON.stringify(changed);
  expect(()=>configure(text,{...input,manifestSHA256:digest(text)})).toThrow(/RPC selection/);
});
it.each([{status:429,classification:'RATE_LIMITING'},{status:401,classification:'CREDENTIAL_OR_ACCESS_POLICY_REJECTED'},{status:403,classification:'CREDENTIAL_OR_ACCESS_POLICY_REJECTED'},{status:400,classification:'UNSUPPORTED_REQUEST_OR_ENDPOINT'},{status:503,classification:'PROVIDER_ERROR_RESPONSE'}])('keeps safe diagnostic status $status without retrying or revealing response bodies',async sample=>{
  const observations:any[]=[],fetcher=vi.fn().mockResolvedValue(new Response('untrusted response details',{status:sample.status}));const r=rpcPair(config,PROPOSED_RPC,fetcher,observations);
  await expect(r[0].read('eth_chainId',[])).rejects.toThrow(/unavailable; no retry/);expect(fetcher).toHaveBeenCalledTimes(1);
  expect(observations).toHaveLength(1);expect(observations[0].classification).toBe(sample.classification);expect(observations[0].httpStatus).toBe(sample.status);expect(JSON.stringify(observations)).not.toContain('untrusted response');
});
it('records JSON-RPC unsupported-method error separately from provider downtime',async()=>{
  const observations:any[]=[],fetcher=vi.fn().mockImplementation(async(_u,request)=>{const b=JSON.parse(request.body);return Response.json({jsonrpc:'2.0',id:b.id,error:{code:-32601,message:'untrusted message'}});});
  await expect(rpcPair(config,PROPOSED_RPC,fetcher,observations)[0].read('eth_blockNumber',[])).rejects.toThrow();expect(observations[0].classification).toBe('UNSUPPORTED_METHOD');expect(observations[0].rpcErrorCode).toBe(-32601);
});
it('different latest heights are valid when the common pinned block agrees',async()=>{
  const r=pair(),read=r[1].read;r[1].read=async(m,p)=>m==='eth_blockNumber'?'0xb':m==='eth_getBlockByNumber'&&p[0]==='latest'?{number:'0xb',hash:other,parentHash:h,timestamp:'0x38a'}:read(m,p);
  const observed=await observeCommonBlock(config,r,1000n);expect(observed.latest).toEqual([10n,11n]);expect(observed.block.number).toBe(10n);expect(observed.block.hash).toBe(h);expect(observed.signingAllowed).toBe(false);
});
it('a provider cannot report a head then return a shorter latest header',async()=>{
  const r=pair(),read=r[1].read;r[1].read=async(m,p)=>m==='eth_blockNumber'?'0xb':read(m,p);await expect(observeCommonBlock(config,r,1000n)).rejects.toThrow(/shorter latest/);
});

it('address-only wallet checklist keeps missing Owner assignments pending without requests or signing',()=>{
  const r=walletChecklist({D:null,B:null,V:null});expect(r.status).toBe('PENDING');expect(r.roles.every(x=>x.address===null)).toBe(true);expect(r.signingAllowed).toBe(false);expect(r.noRealFinancialAssetsAttestation).toBe('PENDING_OWNER_ATTESTATION');
});
it.each([{'D':'bad'},{D:'0x0000000000000000000000000000000000000000'},{D:address,B:address}])('invalid or shared wallet roles are rejected',assignments=>expect(()=>walletChecklist(assignments)).toThrow(/address|separation/));
it('valid distinct test-fixture addresses verify format/separation only, never wallet ownership or authority',()=>{
  const r=walletChecklist({D:address,B:`0x${'2'.repeat(40)}`,V:`0x${'3'.repeat(40)}`});expect(r.status).toBe('ADDRESS_FORMAT_AND_SEPARATION_VERIFIED');expect(r.walletSessionChain).toBe('PENDING');expect(r.testETHBudget).toBe('PENDING');expect(r.signingAllowed).toBe(false);
});
