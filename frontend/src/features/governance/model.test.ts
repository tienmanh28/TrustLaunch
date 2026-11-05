import {afterEach,it,expect,vi} from 'vitest';
import {readFileSync} from 'node:fs';import {resolve} from 'node:path';
import {encodeFunctionData,type Address} from 'viem';
import {governanceContracts} from '../../indexer/governance/bindings';
import {validateGovernanceConfig} from './config';
import {GovernanceGateway} from './gateway';
import {allowedPageSize,decodeSandbox,tokenAmount,type Action} from './model';
import {walletBindings} from '../../../scripts/export-governance-wallet-bindings';
const addr=(n:number)=>`0x${String(n).padStart(40,'0')}` as Address;
const manifest={chainId:31337 as const,deploymentBlock:'0',votingAsset:addr(9),contracts:[{kind:'ProtocolGovernor' as const,address:addr(1)},{kind:'TimelockedProtocolGovernor' as const,address:addr(2)},
  {kind:'TimelockController' as const,address:addr(3)},{kind:'SandboxGovernanceConfig' as const,address:addr(4)}]};
function gateway(fetcher:typeof fetch=fetch){vi.stubEnv('VITE_APP_PRESENTATION','full-dapp');return new GovernanceGateway({chainId:31337,rpcUrl:'http://127.0.0.1:8545/',manifest},fetcher);}
afterEach(()=>vi.unstubAllEnvs());
it('uses exact actual fixture ABI/runtime profile and preserves large integer formatting',()=>{
  expect(readFileSync(resolve(import.meta.dirname,'walletBindings.ts'),'utf8')).toBe(walletBindings());
  expect(tokenAmount(123456789012345678901234567890123456789n,18)).toBe('123456789012345678901.234567890123456789');
});
it.each(['0','101','-1','1e2','01','1.5'])('rejects invalid sandbox size %s',value=>expect(()=>allowedPageSize(value)).toThrow());
it('checks exact sandbox address/selector/calldata/value/batch rather than trusting indexed labels',()=>{
  const data=encodeFunctionData({abi:governanceContracts.SandboxGovernanceConfig.abi,functionName:'setDisplayPageSize',args:[30n]});
  expect(decodeSandbox({targets:[addr(4)],values:[0n],calldatas:[data]},addr(4))).toBe(30n);
  for(const bad of [{targets:[addr(1)],values:[0n],calldatas:[data]},{targets:[addr(4)],values:[1n],calldatas:[data]},
    {targets:[addr(4)],values:[0n],calldatas:[`${data}00` as `0x${string}`]},{targets:[addr(4),addr(4)],values:[0n,0n],calldatas:[data,data]}])expect(()=>decodeSandbox(bad,addr(4))).toThrow();
});
it.each(['portfolio-public','','invalid'])('fails closed outside explicit Full DApp: %s',mode=>{
  vi.stubEnv('VITE_APP_PRESENTATION',mode);expect(()=>validateGovernanceConfig({chainId:31337,rpcUrl:'http://127.0.0.1:8545/',manifest})).toThrow();
});
it.each(['https://rpc.example/','http://user:fake@127.0.0.1/','http://127.0.0.1/?token=x'])('rejects nonlocal/credentialed RPC %s',rpcUrl=>{
  vi.stubEnv('VITE_APP_PRESENTATION','full-dapp');expect(()=>validateGovernanceConfig({chainId:31337,rpcUrl,manifest})).toThrow();
});
it('builds only bounded known operations and forbids voting-only execution/arbitrary fields',()=>{
  const g=gateway(),input:Action={kind:'propose',governor:addr(2),size:'30',description:'local test'};
  expect(g.plan(input).target).toBe(addr(2));
  expect(()=>g.plan({...input,target:addr(999)} as Action)).toThrow(/Arbitrary/);
  expect(()=>g.plan({...input,value:1n} as Action)).toThrow(/Arbitrary/);
  expect(()=>g.plan({kind:'execute',governor:addr(1),proposalId:'1',size:'30',description:'test'})).toThrow(/Voting-only/);
  expect(()=>g.plan({kind:'vote',governor:addr(2),proposalId:'1',support:3 as never})).toThrow();
});
it('API503 is unavailable rather than an empty proposal list, before any write',async()=>{
  const g=gateway(async()=>new Response('{}',{status:503}));await expect(g.read(undefined,addr(2))).rejects.toThrow(/unavailable/);
});
it('rejects foreign receipt hash without accepting events or invoking any write',async()=>{
  const g=gateway(),h=`0x${'1'.repeat(64)}` as const,input:Action={kind:'delegate',governor:addr(2),delegate:addr(5)},plan=g.plan(input);
  vi.spyOn(g,'rpcBlock').mockResolvedValue({number:1n,hash:h,parentHash:h,timestamp:1n});
  await expect(g.verify({transactionHash:`0x${'2'.repeat(64)}`,blockNumber:1n,blockHash:h,status:'success',logs:[]} as never,h,
    {input,sender:addr(5),to:plan.target,data:plan.data,blockNumber:'1',blockHash:h})).rejects.toThrow(/Receipt identity/);
});
