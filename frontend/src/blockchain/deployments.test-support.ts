import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import type {ManifestAbiName} from './deployments';

// Type-only import: this file is loaded by the mock of deploymentBundle.json, which deployments.ts itself imports.
const ABI_NAMES: Record<ManifestAbiName, true> = {ProjectRegistry: true, MilestoneEscrow: true, ReviewCoordinator: true, ReviewerStaking: true, CredentialNFT: true};

/** A well-formed v2 bundle around the compiled ABIs, for tests that need a chain where v2 is current. */
export const V2_TEST_STACK = {fundingToken: '0xB6e887c91aEE5bF543545ccdF2Df717844ECd609', registry: '0x1111111111111111111111111111111111111111', coordinator: '0x2222222222222222222222222222222222222222',
  staking: '0x3333333333333333333333333333333333333333', credential: '0x4444444444444444444444444444444444444444'} as const;
export function v2TestManifest(chainId = 11155111) {
  const contract = (address: string, blockNumber: number) => ({address, blockNumber, initcodeKeccak256: `0x${'ab'.repeat(32)}`});
  return {schemaVersion: 2, protocolVersion: 'v2', chainId, gitCommit: 'a'.repeat(40), fundingToken: V2_TEST_STACK.fundingToken as string,
    contracts: {projectRegistry: contract(V2_TEST_STACK.registry, 100), reviewCoordinator: contract(V2_TEST_STACK.coordinator, 100),
      reviewerStaking: contract(V2_TEST_STACK.staking, 100), credentialNFT: contract(V2_TEST_STACK.credential, 101)}};
}
// Resolved from the working directory: Vite rewrites `new URL(..., import.meta.url)` in browser-like test environments.
export const compiledAbis = () => Object.fromEntries(Object.keys(ABI_NAMES).map(name => [name,
  (JSON.parse(readFileSync(resolve(process.cwd(), '../contracts/out', `${name}.sol`, `${name}.json`), 'utf8')) as {abi: unknown[]}).abi]));
export const v2TestBundle = (chainId = 11155111) => ({schemaVersion: 1, chains: {[chainId]: {current: 'v2', v1: 'sepolia/manifest.json', v2: {manifest: v2TestManifest(chainId), abi: compiledAbis()}}}});
/** The index as it was while v1 was current. For tests of v1's own behaviour, so recording a v2 deployment does not change what they check. */
export const v1TestBundle = (chainId = 11155111) => ({schemaVersion: 1, chains: {[chainId]: {current: 'v1', v1: 'sepolia/manifest.json', v2: null}}});
