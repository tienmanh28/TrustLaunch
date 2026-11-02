import {afterEach,describe,it,expect} from 'vitest';
import {mkdtempSync,writeFileSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {liveCriteriaFixture} from './fixtures/liveCriteriaFixture';

const directories:string[]=[];
afterEach(()=>{for(const path of directories.splice(0))rmSync(path,{recursive:true,force:true});});
function invoke(mutate?:(f:ReturnType<typeof liveCriteriaFixture>)=>void){
  const dir=mkdtempSync(join(tmpdir(),'trustlaunch-phase4-offline-'));directories.push(dir);
  const f=liveCriteriaFixture();mutate?.(f);
  const inputs={bundle:f.bundle,policy:f.p,record:f.record,timestamps:f.timestamps},args:string[]=[],before=new Map<string,string>();
  for(const [name,value] of Object.entries(inputs)){
    const path=join(dir,name+'.json'),body=JSON.stringify(value);writeFileSync(path,body);before.set(path,body);args.push('--'+name,path);
  }
  const result=spawnSync('bun',[resolve('scripts/phase4-verify-offline.ts'),...args],{cwd:resolve('.'),encoding:'utf8',timeout:10000});
  expect(result.error).toBeUndefined();for(const [path,body] of before)expect(readFileSync(path,'utf8')).toBe(body);
  return result;
}
function v2(f:ReturnType<typeof liveCriteriaFixture>){
  const p=f.p as any;
  p.resolverSelection={decisionId:'P4-SEPOLIA-SIX-NEW-20261028-v2',source:'SYNTHETIC UNIT FIXTURE ONLY',model:'SIX_NEW_OWNER_CONTROLLED_TESTNET',historicalC2R2ReuseAllowed:false,independenceClaim:false};
  p.resolverFunding.initialTargetWei='6000000000000000';
  for(const tier of ['primary','backup'] as const)p.resolvers[tier].forEach((r:any,i:number)=>{
    r.slot=(tier==='primary'?'P':'B')+(i+1);r.identity='TL-P4-Resolver-'+r.slot;r.classification='OWNER_CONTROLLED_TESTNET';
  });
}
describe('read-only Phase4 supplied-record CLI',()=>{
  it('reports offline checks without asserting LIVE authenticity or acceptance',()=>{
    const r=invoke();expect(r.status).toBe(0);expect(JSON.parse(r.stdout)).toMatchObject({status:'OFFLINE_SUPPLIED_RECORD_CHECKS_PASS',offlineOnly:true,liveAcceptance:'NOT_ASSESSED',independentRpcOrReceiptAuthenticityVerified:false,reviews:6});
  });
  it('returns a blocking exit code for incomplete LIVE cases',()=>{
    const r=invoke(f=>{delete (f.record.cases as any).backup;});expect(r.status).toBe(1);expect(r.stdout).toBe('');expect(JSON.parse(r.stderr).status).toBe('BLOCKED_INVALID_SUPPLIED_RECORDS');
  });
  it('fails a corrupted credit payload without changing any supplied file',()=>{
    const r=invoke(f=>{const log=f.bundle.logs.find(l=>l.data.length>2)!;log.data='0x';});expect(r.status).toBe(1);expect(r.stdout).toBe('');expect(JSON.parse(r.stderr).liveAcceptance).toBe('NOT_ASSESSED');
  });
  it('keeps mandatory sender-code validation enabled',()=>{
    const r=invoke(f=>{f.p.accountExecution.expectedCodeByAddress={};});
    expect(r.status).toBe(1);expect(JSON.parse(r.stderr).error).toContain('Sender code binding required');
  });
  it('accepts a complete synthetic V2 policy without claiming LIVE acceptance',()=>{
    const r=invoke(v2);expect(r.status).toBe(0);expect(JSON.parse(r.stdout).liveAcceptance).toBe('NOT_ASSESSED');
  });
  it('rejects V2 resolver identity violations despite the shared V1 schema',()=>{
    const r=invoke(f=>{v2(f);f.p.resolvers.primary[0].identity='WRONG_DEDICATED_LABEL';});
    expect(r.status).toBe(1);expect(r.stdout).toBe('');expect(JSON.parse(r.stderr).error).toContain('Exact dedicated resolver slot');
  });
  it('rejects V2 funding plans exceeding the existing six-wallet constraints',()=>{
    const r=invoke(f=>{v2(f);(f.p.resolverFunding as any).initialTargetWei='7000000000000000';});
    expect(r.status).toBe(1);expect(r.stdout).toBe('');expect(JSON.parse(r.stderr).error).toContain('Six-wallet funding plan');
  });
  it('does not downgrade a null V2 resolver selection to legacy validation',()=>{
    const r=invoke(f=>{v2(f);(f.p as any).resolverSelection=null;});
    expect(r.status).toBe(1);expect(r.stdout).toBe('');expect(JSON.parse(r.stderr).error).toContain('Six new Owner-controlled');
  });
});
