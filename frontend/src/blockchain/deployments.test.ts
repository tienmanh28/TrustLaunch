import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import type {Abi} from 'viem';
import {absentAllowed, buildBundle, DEFAULT_FROM, DEFAULT_OUT, TYPED_ABIS} from '../../scripts/sync-deployments';
import {abiMismatches, currentRelease, MANIFEST_ABI_NAMES, manifestAbi, parseDeploymentBundle, v2Deployment} from './deployments';
import {compiledAbis, V2_TEST_STACK, v2TestBundle} from './deployments.test-support';

const edited = (edit: (bundle: any) => void) => {const bundle = structuredClone(v2TestBundle()) as any; edit(bundle); return () => parseDeploymentBundle(bundle);};
const v2 = (bundle: any) => bundle.chains[11155111].v2;

describe('committed bundle', () => {
  it('is exactly what contracts/deployments produces', () => {
    expect(readFileSync(DEFAULT_OUT, 'utf8')).toBe(buildBundle(DEFAULT_FROM));
  });
  it('agrees with the index about the current release and never invents a v2 deployment', () => {
    const index = JSON.parse(readFileSync(`${DEFAULT_FROM}/index.json`, 'utf8')).chains[11155111];
    expect(currentRelease(11155111)).toBe(index.current);
    expect(v2Deployment(11155111) === null).toBe(index.v2 === null);
    expect(v2Deployment(1)).toBeNull();
    expect(currentRelease(undefined)).toBe('v1');
  });
});

describe('parseDeploymentBundle', () => {
  it('reads every v2 address and block from the manifest', () => {
    const chain = parseDeploymentBundle(v2TestBundle()).get(11155111)!;
    expect(chain.current).toBe('v2');
    expect(chain.v2).toMatchObject({...V2_TEST_STACK, chainId: 11155111, registryBlock: 100n, credentialBlock: 101n});
  });
  it.each<[string, (bundle: any) => void]>([
    ['unknown bundle schema', b => {b.schemaVersion = 2;}],
    ['chain ID that is not a number', b => {b.chains.sepolia = b.chains[11155111];}],
    ['manifest of another chain', b => {v2(b).manifest.chainId = 1;}],
    ['v1-shaped manifest', b => {v2(b).manifest.schemaVersion = 1;}],
    ['missing contract', b => {delete v2(b).manifest.contracts.reviewCoordinator;}],
    ['malformed address', b => {v2(b).manifest.contracts.projectRegistry.address = '0x12';}],
    ['zero address', b => {v2(b).manifest.contracts.projectRegistry.address = `0x${'0'.repeat(40)}`;}],
    ['two contracts at one address', b => {v2(b).manifest.contracts.credentialNFT.address = V2_TEST_STACK.registry;}],
    ['missing block number', b => {v2(b).manifest.contracts.projectRegistry.blockNumber = null;}],
    ['missing initcode hash', b => {v2(b).manifest.contracts.projectRegistry.initcodeKeccak256 = '0x';}],
    ['missing source commit', b => {v2(b).manifest.gitCommit = 'main';}],
    ['missing ABI', b => {delete v2(b).abi.MilestoneEscrow;}],
    ['current v2 without a manifest', b => {b.chains[11155111].v2 = null;}],
    ['unknown current release', b => {b.chains[11155111].current = 'v3';}],
  ])('rejects %s', (_, edit) => {expect(edited(edit)).toThrow('Deployment bundle');});
});

describe('manifest ABIs', () => {
  it.each(MANIFEST_ABI_NAMES)('the compiled %s ABI contains everything the website calls, with the same results', name => {
    expect(abiMismatches(TYPED_ABIS[name], compiledAbis()[name] as Abi, absentAllowed(name))).toEqual([]);
  });
  it('reports a missing function and a changed return type', () => {
    const view = (name: string, type: string) => ({type: 'function', name, stateMutability: 'view', inputs: [], outputs: [{type, name: ''}]}) as const;
    expect(abiMismatches([view('a', 'uint256')], [])).toHaveLength(1);
    expect(abiMismatches([view('a', 'uint256')], [view('a', 'uint64')])).toHaveLength(1);
    expect(abiMismatches([view('a', 'uint256')], [view('a', 'uint256'), view('b', 'bool')])).toEqual([]);
  });
  it('without a v2 manifest the typed ABI is used unchanged', () => {
    const typed = TYPED_ABIS.ProjectRegistry;
    expect(manifestAbi(1, 'ProjectRegistry', typed)).toBe(typed);
  });
});
