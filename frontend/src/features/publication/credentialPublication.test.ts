import {afterEach, expect, it, vi} from 'vitest';
import {keccak256, type Address, type Hash} from 'viem';
import {executeIssue, readCredentialStatus, type CredentialConfig, type CredentialReadClient, type CredentialSnapshot} from '../../blockchain/credential';
import {parseCredentialMetadata, readPublishedCredentialConfig} from './credentialPublication';
import profile from './credentialPublication.json';
const addr = (n: number) => `0x${n.toString().padStart(40, '0')}` as Address;
const project = `0x${'a'.repeat(64)}` as Hash;
const snapshot: CredentialSnapshot = {projectId: project, escrow: addr(5), creator: addr(6), fundingGoal: 100n, milestoneCount: 1, issuedAtBlock: 25n};
const config: CredentialConfig = {chainId: 11155111, credentialAddress: addr(1), registryAddress: addr(2), coordinatorAddress: addr(3), readOnly: true,
  runtimeHashes: [1, 2, 3, 4].map(n => ({address: addr(n), hash: keccak256('0x6080')}))};
function fake({chain = 11155111, wrongCode = false, wrongBinding = false} = {}) {
  const blocks: bigint[] = [];
  const readContract = vi.fn(async ({functionName, blockNumber}: {functionName: string; blockNumber: bigint}) => {
    blocks.push(blockNumber);
    if (functionName === 'registry') return wrongBinding ? addr(99) : config.registryAddress;
    if (functionName === 'coordinator') return config.coordinatorAddress;
    if (functionName === 'isIssued') return true;
    if (functionName === 'tokenIdFor') return 77n;
    if (functionName === 'credentialOf') return snapshot;
    throw new Error('Unexpected contract read');
  });
  const getCode = vi.fn(async ({address, blockNumber}: {address: Address; blockNumber: bigint}) => {blocks.push(blockNumber); return wrongCode && address === addr(4) ? '0x6001' : '0x6080';});
  return {blocks, readContract, getCode, getChainId: vi.fn(async () => chain), getBlockNumber: vi.fn(async () => 30n)};
}
afterEach(() => vi.unstubAllEnvs());
it('opens only the sealed owner read profile and retains the independent mint gate', () => {
  vi.stubEnv('VITE_APP_PRESENTATION', 'portfolio-public'); expect(readPublishedCredentialConfig()).toBeNull();
  vi.stubEnv('VITE_APP_PRESENTATION', 'full-dapp'); expect(readPublishedCredentialConfig()).toBeNull();
  vi.stubEnv('VITE_APP_PRESENTATION', 'owner-review'); expect(readPublishedCredentialConfig()).toMatchObject({readOnly: true, chainId: 11155111});
});
it('verifies all four runtime hashes at the caller snapshot before showing an issued badge', async () => {
  const client = fake();
  expect(await readCredentialStatus(client as unknown as CredentialReadClient, config, project, snapshot.escrow, {blockNumber: 28n, creator: snapshot.creator})).toMatchObject({kind: 'issued', tokenId: 77n, blockNumber: 28n});
  expect(client.getCode).toHaveBeenCalledTimes(5); expect(new Set(client.blocks)).toEqual(new Set([28n])); expect(client.getBlockNumber).not.toHaveBeenCalled();
});
it.each([{wrongCode: true}, {wrongBinding: true}])('fails closed on altered stack or issuer %j', async options => {
  expect(await readCredentialStatus(fake(options) as unknown as CredentialReadClient, config, project, snapshot.escrow)).toEqual({kind: 'unbound'});
});
it('rejects wrong RPC chain, missing profile and RPC errors without an eligibility claim', async () => {
  for (const [client, c] of [[fake({chain: 1}), config], [fake(), {...config, runtimeHashes: []}]] as const)
    await expect(readCredentialStatus(client as unknown as CredentialReadClient, c, project, snapshot.escrow)).rejects.toThrow(/chain|bytecode/);
  const client = fake(); client.getCode.mockRejectedValue(new Error('RPC unavailable'));
  await expect(readCredentialStatus(client as unknown as CredentialReadClient, config, project, snapshot.escrow)).rejects.toThrow(/RPC unavailable/);
});
it('denies readonly issue before touching client, provider or simulation', async () => {
  const client = new Proxy({}, {get() {throw new Error('must not access client');}});
  await expect(executeIssue(client as never, config, undefined as never, addr(6), project, addr(5), vi.fn())).rejects.toThrow(/chỉ đọc/);
});
const metadata = () => ({name: 'TrustLaunch Project Completion', description: '<script>text only</script>', registry: profile.registry.address,
  projectId: project, escrow: snapshot.escrow, creator: snapshot.creator, fundingGoal: '100', milestoneCount: '1', issuedAtBlock: '25'});
it('checks bounded v1 inline metadata against all snapshot fields', () => {
  const uri = (m: unknown) => 'data:application/json;utf8,' + JSON.stringify(m);
  expect(parseCredentialMetadata(uri(metadata()), snapshot).description).toBe('<script>text only</script>');
  for (const key of ['registry', 'projectId', 'escrow', 'creator', 'fundingGoal', 'milestoneCount', 'issuedAtBlock'])
    expect(() => parseCredentialMetadata(uri({...metadata(), [key]: 'wrong'}), snapshot)).toThrow(/không khớp/);
  for (const bad of ['https://metadata.invalid', 'data:application/json;base64,e30=', 'data:application/json;utf8,{', uri(null), uri({}), uri({...metadata(), description: 'x'.repeat(40_000)})])
    expect(() => parseCredentialMetadata(bad, snapshot)).toThrow();
});
