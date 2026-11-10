import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {keccak256, type Hex} from 'viem';

export function governanceBindings() {
  const bindings: Record<string, unknown> = {};
  for (const name of ['ProtocolGovernor', 'TimelockedProtocolGovernor', 'TimelockController', 'SandboxGovernanceConfig']) {
    const a = JSON.parse(readFileSync(resolve(import.meta.dirname, `../../contracts/out/${name}.sol/${name}.json`), 'utf8'));
    const groups = (Object.values(a.deployedBytecode.immutableReferences ?? {}) as {start: number; length: number}[][])
      .map(group=>group.sort((a,b)=>a.start-b.start)).sort((a,b)=>a[0].start-b[0].start);
    let code = a.deployedBytecode.object.slice(2) as string;
    for (const r of groups.flat()) code = code.slice(0, r.start * 2) + '0'.repeat(r.length * 2) + code.slice((r.start + r.length) * 2);
    bindings[name] = {abi: a.abi, profile: {bytes: code.length / 2, groups, hash: keccak256(`0x${code}` as Hex)}};
  }
  return '// Generated from actual Foundry artifacts; do not edit.\nexport const governanceContracts = ' + JSON.stringify(bindings, null, 2) + ' as const;\n';
}
if (import.meta.main) {
  const path = resolve(import.meta.dirname, '../src/indexer/governance/bindings.ts');
  const source = governanceBindings();
  if (process.argv.includes('--check')) {
    if (readFileSync(path, 'utf8') !== source) throw new Error('Governance bindings differ from compiled artifacts.');
    console.log('PASS: governance ABI/runtime profiles match Foundry artifacts');
  } else {mkdirSync(resolve(path, '..'), {recursive: true}); writeFileSync(path, source);}
}
