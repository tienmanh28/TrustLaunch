import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {keccak256} from 'viem';
export function walletBindings() {
  const a=JSON.parse(readFileSync(resolve(import.meta.dirname,'../../contracts/out/GovernanceVotesFixture.sol/GovernanceVotesFixture.json'),'utf8'));
  const groups=(Object.values(a.deployedBytecode.immutableReferences) as {start:number;length:number}[][])
    .map(g=>g.sort((a,b)=>a.start-b.start)).sort((a,b)=>a[0].start-b[0].start);
  let code=a.deployedBytecode.object.slice(2);
  for(const r of groups.flat())code=code.slice(0,r.start*2)+'0'.repeat(r.length*2)+code.slice((r.start+r.length)*2);
  return '// Generated from actual local GovernanceVotesFixture artifact. Do not edit.\nexport const votingAssetBinding = '+JSON.stringify({abi:a.abi,profile:{bytes:code.length/2,groups,hash:keccak256(`0x${code}`)}},null,2)+' as const;\n';
}
if(import.meta.main) {
  const path=resolve(import.meta.dirname,'../src/features/governance/walletBindings.ts'),source=walletBindings();
  if(process.argv.includes('--check')){if(readFileSync(path,'utf8')!==source)throw new Error('Voting bindings mismatch');console.log('PASS governance voting ABI/runtime bindings');}
  else{mkdirSync(resolve(path,'..'),{recursive:true});writeFileSync(path,source);}
}
