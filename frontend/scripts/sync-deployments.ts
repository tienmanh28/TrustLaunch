/**
 * Bundles contracts/deployments/index.json, the v2 manifests it names and their ABIs into the one JSON file the
 * website imports (src/blockchain/deploymentBundle.json). Run it after every v2 deployment; --check fails when stale.
 *   bun scripts/sync-deployments.ts [--from <deployments dir>] [--out <file>] [--check]
 */
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {isAbsolute, relative, resolve} from 'node:path';
import type {Abi} from 'viem';
import {typedMilestoneEscrowAbi, milestoneEscrowErrors} from '../src/blockchain/abi';
import {typedCoordinatorAbi} from '../src/blockchain/coordinatorAbi';
import {typedCredentialNftAbi} from '../src/blockchain/credential';
import {abiMismatches, MANIFEST_ABI_NAMES, parseDeploymentBundle, type ManifestAbiName} from '../src/blockchain/deployments';
import {typedProjectRegistryAbi} from '../src/blockchain/registry';
import {typedReviewerStakingAbi} from '../src/blockchain/reviewerAbi';

const ROOT = resolve(import.meta.dirname, '../..');
export const DEFAULT_FROM = resolve(ROOT, 'contracts/deployments');
export const DEFAULT_OUT = resolve(ROOT, 'frontend/src/blockchain/deploymentBundle.json');
export const TYPED_ABIS: Record<ManifestAbiName, Abi> = {ProjectRegistry: typedProjectRegistryAbi, ReviewCoordinator: typedCoordinatorAbi,
  ReviewerStaking: typedReviewerStakingAbi, CredentialNFT: typedCredentialNftAbi, MilestoneEscrow: typedMilestoneEscrowAbi};
// The Registry bubbles these up from the escrow constructor; solc does not list them in the Registry's own ABI.
const escrowErrors = new Set(milestoneEscrowErrors.map(line => line.slice('error '.length, line.indexOf('('))));
export const absentAllowed = (contract: ManifestAbiName) => (name: string, type: string) => contract === 'ProjectRegistry' && type === 'error' && escrowErrors.has(name);

const readJson = (path: string) => JSON.parse(readFileSync(path, 'utf8'));

export function buildBundle(from: string): string {
  const index = readJson(resolve(from, 'index.json'));
  if (index.schemaVersion !== 1) throw Error('index.json: schemaVersion không được hỗ trợ');
  const chains = Object.fromEntries(Object.entries(index.chains as Record<string, {v1: string | null; v2: string | null; current: string}>).map(([chainId, entry]) => {
    if (!entry.v2) return [chainId, {current: entry.current, v1: entry.v1, v2: null}];
    const path = resolve(from, entry.v2), inside = relative(from, path);
    if (inside.startsWith('..') || isAbsolute(inside)) throw Error(`Đường dẫn manifest nằm ngoài thư mục: ${entry.v2}`);
    const abi = Object.fromEntries(MANIFEST_ABI_NAMES.map(name => [name, readJson(resolve(from, chainId, `abi/${name}.json`))]));
    return [chainId, {current: entry.current, v1: entry.v1, v2: {manifest: readJson(path), abi}}];
  }));
  const bundle = {schemaVersion: 1, chains};
  for (const [chainId, chain] of parseDeploymentBundle(bundle)) if (chain.v2) for (const name of MANIFEST_ABI_NAMES) {
    const problems = abiMismatches(TYPED_ABIS[name], chain.v2.abi[name], absentAllowed(name));
    if (problems.length) throw Error(`ABI ${name} của chain ${chainId} không khớp giao diện web:\n${problems.join('\n')}`);
  }
  return `${JSON.stringify(bundle, null, 2)}\n`;
}

if (import.meta.main) {
  const args = process.argv.slice(2), value = (flag: string) => {const i = args.indexOf(flag); return i < 0 ? undefined : args[i + 1];};
  const from = resolve(value('--from') ?? DEFAULT_FROM), out = resolve(value('--out') ?? DEFAULT_OUT), next = buildBundle(from);
  if (args.includes('--check')) {
    if (!existsSync(out) || readFileSync(out, 'utf8') !== next) {console.error(`${out} đã cũ so với ${from}. Chạy: bun run deployments:sync`); process.exit(1);}
    console.log('deploymentBundle.json khớp contracts/deployments.');
  } else {writeFileSync(out, next); console.log(`Đã ghi ${out}`);}
}
