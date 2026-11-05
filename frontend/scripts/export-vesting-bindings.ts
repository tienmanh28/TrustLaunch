import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {keccak256, type Hex} from 'viem';

type Artifact = {abi: {type: string; name?: string}[]; deployedBytecode: {
  object: Hex; immutableReferences: Record<string, {start: number; length: number}[]>;
}};
const root = resolve(import.meta.dirname, '../..');
function load(name: string): Artifact {
  return JSON.parse(readFileSync(resolve(root, `contracts/out/${name}.sol/${name}.json`), 'utf8'));
}
function profile(artifact: Artifact) {
  const groups = Object.values(artifact.deployedBytecode.immutableReferences);
  const ranges = groups.flat().sort((a, b) => a.start - b.start);
  if (!groups.length || ranges.some(x => x.length !== 32)) throw new Error('Unexpected immutable reference layout.');
  let code = artifact.deployedBytecode.object.slice(2);
  for (const {start, length} of ranges) code = code.slice(0, start * 2) + '0'.repeat(length * 2) + code.slice((start + length) * 2);
  return {bytes: code.length / 2, ranges, groups, hash: keccak256(`0x${code}`)};
}
export function generatedVestingBindings() {
  const vault = load('ProjectVestingVault'), token = load('ProjectToken');
  const tokenReads = new Set(['name', 'symbol', 'decimals', 'balanceOf']);
  return '// Generated from Foundry artifacts by scripts/export-vesting-bindings.ts. Do not edit.\n'
    + `export const vestingVaultAbi = ${JSON.stringify(vault.abi, null, 2)} as const;\n`
    + `export const vestingTokenAbi = ${JSON.stringify(token.abi.filter(x => x.type === 'error' || x.type === 'function' && tokenReads.has(x.name!)), null, 2)} as const;\n`
    + `export const vestingVaultRuntime = ${JSON.stringify(profile(vault), null, 2)} as const;\n`
    + `export const vestingTokenRuntime = ${JSON.stringify(profile(token), null, 2)} as const;\n`;
}
if (import.meta.main) {
  const path = resolve(root, 'frontend/src/features/vesting/bindings.ts');
  const source = generatedVestingBindings();
  if (process.argv.includes('--check')) {
    if (readFileSync(path, 'utf8') !== source) throw new Error('Vesting bindings differ from compiled contracts; regenerate after forge build.');
    console.log('PASS: vesting ABI and immutable-aware runtime profiles match Foundry artifacts.');
  } else writeFileSync(path, source);
}
