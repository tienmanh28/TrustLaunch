import {readFileSync} from 'node:fs';
import {getAddress, type Address, type Hash} from 'viem';
import {describe, expect, it} from 'vitest';
import {credentialConfigFrom, credentialNftAbi, readCredentialStatus, type CredentialConfig, type CredentialReadClient} from './credential';
import type {ReviewerConfig} from './config';

const REGISTRY = getAddress('0xe7f1725e7734ce288f8367e1bb143e90bb3f0512');
const COORDINATOR = getAddress('0x9fe46736679d2d9a65f0992f2272de9f3c7fa6e0');
const NFT = getAddress('0xcf7ed3acca5a467e9e704c703e8d87f634fb0fc9');
const ESCROW = getAddress('0xCafac3dD18aC6c6e92c921884f9E4176737C052c');
const CREATOR = getAddress('0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266');
const PROJECT = '0xee6e17d45243eb0bc303bac577a8f39de01e378b3255ffdac38a5d894e52162e' as Hash;
const reviewer = {chainId: 31337, registryAddress: REGISTRY, coordinatorAddress: COORDINATOR} as unknown as ReviewerConfig;
const config: CredentialConfig = {chainId: 31337, credentialAddress: NFT, registryAddress: REGISTRY, coordinatorAddress: COORDINATOR};

describe('credentialConfigFrom', () => {
  const dev = {dev: true, portfolio: false};
  it('is absent outside development, in Portfolio Public, without reviewer config or without a valid address', () => {
    expect(credentialConfigFrom({...dev, dev: false, address: NFT}, reviewer)).toBeNull(); // production: nothing deployed yet
    expect(credentialConfigFrom({...dev, portfolio: true, address: NFT}, reviewer)).toBeNull();
    expect(credentialConfigFrom({...dev, address: NFT}, null)).toBeNull();
    for (const address of [undefined, '', '  ', 'not-an-address', '0x0000000000000000000000000000000000000000', '0x1234'])
      expect(credentialConfigFrom({...dev, address}, reviewer)).toBeNull();
  });
  it('binds a configured address to the reviewer config Registry and Coordinator', () => {
    expect(credentialConfigFrom({...dev, address: ` ${NFT.toLowerCase()} `}, reviewer))
      .toEqual({chainId: 31337, credentialAddress: NFT, registryAddress: REGISTRY, coordinatorAddress: COORDINATOR});
  });
});

it('ABI follows CredentialNFT.sol: every custom error and the issue/view signatures', () => {
  const source = readFileSync(new URL('../../../contracts/src/CredentialNFT.sol', import.meta.url), 'utf8');
  const errors = [...source.matchAll(/error (\w+)\(/g)].map(m => m[1]);
  const abiErrors = credentialNftAbi.filter(item => item.type === 'error').map(item => item.name);
  expect(errors.length).toBeGreaterThan(0);
  for (const error of errors) expect(abiErrors).toContain(error);
  const fn = (name: string) => credentialNftAbi.find(item => item.type === 'function' && item.name === name);
  expect(source).toMatch(/function issue\(bytes32 projectId\) external returns \(uint256 tokenId\)/);
  expect(fn('issue')).toMatchObject({inputs: [{type: 'bytes32'}], outputs: [{type: 'uint256'}], stateMutability: 'nonpayable'});
  expect(source).toMatch(/function isIssued\(bytes32 projectId\) external view returns \(bool\)/);
  expect(source).toMatch(/function tokenIdFor\(bytes32 projectId\) public view returns \(uint256\)/);
  expect(source).toMatch(/struct Credential \{\s*bytes32 projectId;\s*address escrow;\s*address creator;\s*uint128 fundingGoal;\s*uint32 milestoneCount;\s*uint64 issuedAtBlock;\s*\}/);
  const tuple = fn('credentialOf');
  expect(tuple && 'outputs' in tuple && tuple.outputs[0].type).toBe('tuple');
});

type Chain = {code?: string; registry?: Address; coordinator?: Address; issued?: boolean; state?: number; reviewer?: Address; credentialEscrow?: Address;
  credentialCreator?: Address; blocks?: (bigint | undefined)[]; latestCalls?: {count: number}};
function fakeClient(chain: Chain): CredentialReadClient {
  return {
    getBlockNumber: async () => {if (chain.latestCalls) chain.latestCalls.count++; return 38n;},
    getCode: (async ({blockNumber}: {blockNumber?: bigint}) => {chain.blocks?.push(blockNumber); return (chain.code ?? '0x6080') as `0x${string}`;}) as unknown as CredentialReadClient['getCode'],
    readContract: (async ({address, functionName, blockNumber}: {address: Address; functionName: string; blockNumber?: bigint}) => {
      chain.blocks?.push(blockNumber);
      if (address === NFT) switch (functionName) {
        case 'registry': return chain.registry ?? REGISTRY;
        case 'coordinator': return chain.coordinator ?? COORDINATOR;
        case 'isIssued': return chain.issued ?? false;
        case 'tokenIdFor': return 99n;
        case 'credentialOf': return {projectId: PROJECT, escrow: chain.credentialEscrow ?? ESCROW, creator: chain.credentialCreator ?? CREATOR, fundingGoal: 100_000_000n, milestoneCount: 2, issuedAtBlock: 38n};
      }
      if (address === ESCROW) switch (functionName) {
        case 'projectState': return chain.state ?? 3;
        case 'reviewer': return chain.reviewer ?? COORDINATOR;
      }
      throw new Error(`unexpected read ${address}.${functionName}`);
    }) as unknown as CredentialReadClient['readContract'],
  };
}
const status = (chain: Chain) => readCredentialStatus(fakeClient(chain), config, PROJECT, ESCROW);

describe('readCredentialStatus', () => {
  it('issued: returns the stored snapshot', async () => {
    expect(await status({issued: true})).toEqual({kind: 'issued', tokenId: 99n, blockNumber: 38n,
      credential: {projectId: PROJECT, escrow: ESCROW, creator: CREATOR, fundingGoal: 100_000_000n, milestoneCount: 2, issuedAtBlock: 38n}});
  });
  it('eligible only when Completed and reviewed by the configured Coordinator', async () => {
    expect(await status({state: 3})).toEqual({kind: 'eligible', tokenId: 99n, blockNumber: 38n});
    expect(await status({state: 3, reviewer: CREATOR})).toEqual({kind: 'ineligible', blockNumber: 38n, reason: 'reviewer-not-coordinator', projectState: 3});
  });
  it.each([[0, 'Funding'], [1, 'Active'], [2, 'Refundable']])('state %i (%s) is ineligible', async state => {
    expect(await status({state})).toEqual({kind: 'ineligible', blockNumber: 38n, reason: 'not-completed', projectState: state});
  });
  it('a non-Completed state is reported before the reviewer check (issue() reverts on either)', async () => {
    expect(await status({state: 1, reviewer: CREATOR})).toEqual({kind: 'ineligible', blockNumber: 38n, reason: 'not-completed', projectState: 1});
  });
  it('unbound when the address has no code, points at another Registry/Coordinator, or the snapshot is for another escrow', async () => {
    expect(await status({code: '0x'})).toEqual({kind: 'unbound'});
    expect(await status({registry: CREATOR})).toEqual({kind: 'unbound'});
    expect(await status({coordinator: CREATOR})).toEqual({kind: 'unbound'});
    expect(await status({issued: true, credentialEscrow: CREATOR})).toEqual({kind: 'unbound'});
  });
});

describe('readCredentialStatus options (dashboard snapshot and creator binding)', () => {
  it('pins every read to the caller block and never asks for the latest block', async () => {
    const chain: Chain = {issued: true, blocks: [], latestCalls: {count: 0}};
    expect(await readCredentialStatus(fakeClient(chain), config, PROJECT, ESCROW, {blockNumber: 7n})).toMatchObject({kind: 'issued', blockNumber: 7n});
    expect(chain.latestCalls!.count).toBe(0);
    expect(chain.blocks!.length).toBeGreaterThan(0);
    expect(chain.blocks!.every(block => block === 7n)).toBe(true);
    const eligible: Chain = {state: 3, blocks: [], latestCalls: {count: 0}};
    expect(await readCredentialStatus(fakeClient(eligible), config, PROJECT, ESCROW, {blockNumber: 9n})).toEqual({kind: 'eligible', tokenId: 99n, blockNumber: 9n});
    expect(eligible.blocks!.every(block => block === 9n)).toBe(true);
  });
  it('accepts an issued snapshot only for the expected creator (case-insensitive) and treats another creator as unbound', async () => {
    expect(await readCredentialStatus(fakeClient({issued: true}), config, PROJECT, ESCROW, {creator: CREATOR.toLowerCase() as Address})).toMatchObject({kind: 'issued'});
    expect(await readCredentialStatus(fakeClient({issued: true, credentialCreator: ESCROW}), config, PROJECT, ESCROW, {creator: CREATOR})).toEqual({kind: 'unbound'});
  });
});
