/** Read-only publication proof. No wallet, signing, broadcast or deployment. */
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createPublicClient, getAddress, http, keccak256, type Address, type Hex} from 'viem';
import {sepolia} from 'viem/chains';
import canonical from '../src/blockchain/phase3Deployment.json';

const root = resolve(import.meta.dirname, '../..');
const option = (name: string) => {const i = process.argv.indexOf(name); return i === -1 ? undefined : process.argv[i + 1];};
const evidence = resolve(option('--evidence-dir') ?? resolve(root, '.verification/credential-publication'));
const phase3 = resolve(option('--phase3-artifacts') ?? resolve(evidence, 'phase3-no-remappings/out'));
mkdirSync(evidence, {recursive: true});
const endpoints = ['https://ethereum-sepolia-rpc.publicnode.com', 'https://sepolia.gateway.tenderly.co'];
const clients = endpoints.map(url => createPublicClient({chain: sepolia, transport: http(url, {timeout: 20_000, retryCount: 0})}));
const addresses = {
  credential: getAddress('0xF4AC81A27e1112130D11d332b80D065742deC9a5'),
  registry: getAddress(canonical.registry.address), coordinator: getAddress(canonical.reviewCoordinator.address),
  staking: getAddress(canonical.reviewerStaking.address), token: getAddress(canonical.fundingToken),
};
type Artifact = {abi: any[]; deployedBytecode: {object: Hex; immutableReferences: Record<string, {start: number; length: number}[]>}};
const artifacts = Object.fromEntries(Object.entries({credential: 'CredentialNFT', registry: 'ProjectRegistry', coordinator: 'ReviewCoordinator', staking: 'ReviewerStaking'})
  .map(([kind, name]) => [kind, JSON.parse(readFileSync(resolve(kind === 'credential' ? root+'/contracts/out' : phase3, `${name}.sol/${name}.json`), 'utf8')) as Artifact])) as Record<string, Artifact>;
const fail = (message: string): never => {throw new Error(message);};
if ((await Promise.all(clients.map(c => c.getChainId()))).some(id => id !== 11155111)) fail('Wrong RPC chain');
const finals = await Promise.all(clients.map(c => c.getBlock({blockTag: 'finalized'})));
const blockNumber = finals.reduce((n, b) => b.number < n ? b.number : n, finals[0].number);
const blocks = await Promise.all(clients.map(c => c.getBlock({blockNumber})));
if (!blocks[0].hash || blocks.some(b => b.hash !== blocks[0].hash)) fail('RPCs disagree on common finalized block');

async function view(kind: string, name: string): Promise<unknown> {
  const values = await Promise.all(clients.map(c => c.readContract({address: addresses[kind as keyof typeof addresses], abi: artifacts[kind].abi, functionName: name, blockNumber})));
  if (String(values[0]).toLowerCase() !== String(values[1]).toLowerCase()) fail('RPC binding disagreement: '+kind+'.'+name);
  return values[0];
}
for (const [kind, name, expected] of [
  ['credential','registry',addresses.registry], ['credential','coordinator',addresses.coordinator],
  ['registry','fundingToken',addresses.token], ['coordinator','registry',addresses.registry],
  ['coordinator','token',addresses.token], ['coordinator','staking',addresses.staking],
  ['staking','token',addresses.token], ['staking','coordinator',addresses.coordinator],
] as const) if (String(await view(kind,name)).toLowerCase() !== expected.toLowerCase()) fail('Binding mismatch: '+kind+'.'+name);
const policyHash = String(await view('coordinator','policyHash')) as Hex;
const word = (value: string) => value.replace(/^0x/, '').toLowerCase().padStart(64, '0');
const immutableWords: Record<string, string[]> = {
  credential: [addresses.registry, addresses.coordinator], registry: [addresses.token],
  coordinator: [addresses.registry, addresses.token, addresses.staking, policyHash], staking: [addresses.token, addresses.coordinator],
};
const contracts: Record<string, {address: Address; runtimeKeccak: Hex; runtimeBytes: number}> = {};
const observations: unknown[] = [];
for (const kind of ['credential','registry','coordinator','staking']) {
  const address = addresses[kind as keyof typeof addresses];
  const codes = await Promise.all(clients.map(c => c.getCode({address, blockNumber})));
  if (!codes[0] || codes[0] === '0x' || codes[0] !== codes[1]) fail('Missing/different runtime: '+kind);
  const actual = codes[0]!.slice(2).toLowerCase(), built = artifacts[kind].deployedBytecode.object.slice(2).toLowerCase();
  if (actual.length !== built.length) fail('Runtime length mismatch: '+kind);
  const masked = new Set<number>(), observed: string[] = [];
  for (const refs of Object.values(artifacts[kind].deployedBytecode.immutableReferences)) {
    let group: string | undefined;
    for (const {start,length} of refs) {
      if (length !== 32) fail('Unexpected immutable width');
      const value = actual.slice(start*2,(start+length)*2);
      if (group !== undefined && value !== group) fail('Inconsistent immutable references');
      group = value;
      for (let i=start*2;i<(start+length)*2;i++) {if (masked.has(i)) fail('Overlapping immutable'); masked.add(i);}
    }
    if (group) observed.push(group);
  }
  if (observed.sort().join(',') !== immutableWords[kind].map(word).sort().join(',')) fail('Immutable binding values mismatch: '+kind);
  for (let i=0;i<actual.length;i++) if (!masked.has(i) && actual[i] !== built[i]) fail(`Runtime mismatch outside immutable: ${kind}, byte ${Math.floor(i/2)}`);
  contracts[kind] = {address, runtimeKeccak: keccak256(codes[0]!), runtimeBytes: actual.length/2};
  observations.push({kind, address, runtimeKeccak: contracts[kind].runtimeKeccak, fullRuntimeIncludingMetadataMatched: true, expectedImmutables: immutableWords[kind], compilerProfile: kind === 'credential' ? 'default remappings, solc0.8.30/prague/optimizer200' : 'documented Phase3 no-remappings reproduction, same source/compiler'});
}
const profile = {schemaVersion: 1, verified: true, chainId: 11155111, credential: contracts.credential, registry: contracts.registry, coordinator: contracts.coordinator, staking: contracts.staking, fundingToken: addresses.token, policyHash,
  verifiedAtBlock: blockNumber.toString(), verifiedBlockHash: blocks[0].hash};
writeFileSync(resolve(evidence, 'CREDENTIAL_PRODUCTION_PROOF.json'), JSON.stringify({status:'PASS', recordedAt: new Date().toISOString(), endpoints, blockNumber: blockNumber.toString(), blockHash: blocks[0].hash, contracts: observations, bindings: 'all eight checks agree across two independent RPCs', signingOrBroadcast:false},null,2)+'\n');
if (process.argv.includes('--write-profile')) writeFileSync(resolve(root,'frontend/src/features/publication/credentialPublication.json'),JSON.stringify(profile,null,2)+'\n');
console.log(JSON.stringify({status:'PASS',chainId:11155111,blockNumber:blockNumber.toString(),contracts:Object.keys(contracts),fullRuntimeAndBindingsVerified:true,signingOrBroadcast:false},null,2));
