import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {once} from 'node:events';
import {Database} from 'bun:sqlite';
import {encodeFunctionData,zeroAddress} from 'viem';
import {startGovernanceFixture} from './governance-anvil-fixture';
import {GovernanceStore} from '../src/indexer/governance/store';
import {GovernanceRpcSource} from '../src/indexer/governance/source';
import {GovernanceIndexer} from '../src/indexer/governance/sync';
import {governanceServer} from '../src/indexer/governance/api';

const f=await startGovernanceFixture();
await f.write(f.asset,'GovernanceVotesFixture','delegate',[zeroAddress]); // UI must self-delegate real local votes.
const db=new Database(':memory:'),index=new GovernanceIndexer(new GovernanceStore(db,f.manifest),new GovernanceRpcSource(f.manifest,[f.data.rpcUrl]));
const api=governanceServer(index);api.listen(0,'127.0.0.1');await once(api,'listening');
const apiTarget=`http://127.0.0.1:${(api.address() as {port:number}).port}/`;
const out=resolve(import.meta.dirname,'../../.verification/p5-08');mkdirSync(out,{recursive:true});
const p=f.payload(30n),selectors={
  [f.asset.toLowerCase()]:[encodeFunctionData({abi:f.artifact('GovernanceVotesFixture').abi,functionName:'delegate',args:[f.data.deployer]}).slice(0,10)],
  [f.data.vault.toLowerCase()]:[encodeFunctionData({abi:f.vaultAbi,functionName:'claim'}).slice(0,10)],
  ...Object.fromEntries([f.voting,f.timed].map(g=>[g.toLowerCase(),['propose','castVote','queue','execute'].map(name=>encodeFunctionData({abi:f.artifact('TimelockedProtocolGovernor').abi,functionName:name,
    args:name==='castVote'?[0n,1]:name==='propose'?[p.targets,p.values,p.data,'fixture']:[p.targets,p.values,p.data,'0x'+'0'.repeat(64)]}).slice(0,10))]))};
writeFileSync(resolve(out,'browser-fixture.json'),JSON.stringify({rpcUrl:f.data.rpcUrl,manifest:f.manifest,deployer:f.data.deployer,caller:f.data.caller,asset:f.asset,
  voting:f.voting,timed:f.timed,timelock:f.timelock,config:f.config,bootstrap:f.bootstrap,vesting:f.data,selectors},null,2)+'\n');
const vite=spawn('bun',['run','dev','--host','127.0.0.1','--port','4336','--strictPort'],{cwd:resolve(import.meta.dirname,'..'),stdio:['ignore','pipe','pipe'],env:{...process.env,
  VITE_ONCHAIN_CHAIN_ID:'31337',VITE_GOVERNANCE_MANIFEST:JSON.stringify(f.manifest),VITE_GOVERNANCE_RPC_URL:f.data.rpcUrl,GOVERNANCE_API_TARGET:apiTarget,
  VITE_VESTING_RPC_URL:f.data.rpcUrl,VITE_VESTING_VAULT_ADDRESS:f.data.vault}});
vite.stdout.pipe(process.stdout);vite.stderr.pipe(process.stderr);let stopping=false;
async function stop(){if(stopping)return;stopping=true;vite.kill('SIGTERM');await new Promise<void>(r=>api.close(()=>r()));db.close();await f.stop();}
for(const s of ['SIGINT','SIGTERM'] as const)process.on(s,()=>{void stop().then(()=>process.exit(0));});
vite.on('exit',code=>{void stop().then(()=>{process.exitCode=code??1;});});vite.on('error',()=>{void stop().then(()=>{process.exitCode=1;});});
