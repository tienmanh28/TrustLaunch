// READ ONLY: real Sepolia replay into isolated SQLite; exact finalized-block reads.
import {Database} from 'bun:sqlite';
import {readFileSync, mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {parseAbiItem, type Address, type Hex} from 'viem';
import {RegistryGateway} from '../src/blockchain/registryGateway';
import {SepoliaGateway} from '../src/blockchain/gateway';
import {escrowConfigForProject} from '../src/blockchain/config';
import {projectRegistryAbi} from '../src/blockchain/registry';
import {encodeSnapshot, decodeSnapshot, snapshotDigest, validateSnapshot, type HistoricalSnapshot} from '../src/blockchain/historicalSnapshot';
import {SEPOLIA_RPC_ENDPOINTS} from '../src/blockchain/rpcTransport';
import {IndexStore, INDEX_SCHEMA_VERSION, type ChainLog} from '../src/indexer/store';
import {syncIndex} from '../src/indexer/sync';
const root = resolve(import.meta.dirname, '../..');
// --v2 replays the v2 Registry into its own file and pin; without it the script works on the v1 file as before.
const v2 = process.argv.includes('--v2');
const readManifest = (path: string) => JSON.parse(readFileSync(resolve(root, 'contracts/deployments', path), 'utf8'));
const manifest = readManifest(v2 ? '11155111/v2.json' : 'sepolia/registry-manifest.json');
const registry = v2 ? manifest.contracts.projectRegistry : manifest.registry;
const config = {chainId: 11155111 as const, registryAddress: registry.address as Address,
  registryDeploymentBlock: BigInt(registry.blockNumber), mockUSDCAddress: manifest.fundingToken as Address};
const gateway = new RegistryGateway(config); const client = gateway.publicClient;
const path = resolve(root, `frontend/public/historical/sepolia-${v2 ? 'v2' : 'v1'}.json`);
const pinPath = resolve(root, `frontend/src/blockchain/${v2 ? 'snapshotPinV2' : 'snapshotPin'}.json`);
const verify = process.argv.includes('--verify');
let snapshot: HistoricalSnapshot | undefined;
if (verify) {
  const bytes = readFileSync(path, 'utf8');
  const pin = JSON.parse(readFileSync(pinPath, 'utf8'));
  if (snapshotDigest(bytes) !== pin.digest) throw new Error('Snapshot digest mismatch');
  snapshot = validateSnapshot(decodeSnapshot(bytes), config);
}
const finalized = await client.getBlock({blockTag: 'finalized'});
const throughBlock = snapshot?.throughBlock ?? finalized.number!;
if (throughBlock > finalized.number!) throw new Error('Snapshot cutoff is not finalized');
const block = await client.getBlock({blockNumber: throughBlock});
const db = new Database(':memory:'); const store = new IndexStore(db, config.chainId, config.registryAddress);
const logs: ChainLog[] = []; const blockHashes: Record<string, Hex> = {};
const createdEvent = parseAbiItem('event ProjectCreated(bytes32 indexed projectId, address indexed creator, address indexed escrow, bytes32 slugHash, bytes32 metadataHash, string metadataURI)');
await syncIndex(store, {
  head: async () => throughBlock,
  blockHash: async blockNumber => {
    const hash = (await client.getBlock({blockNumber})).hash!; blockHashes[blockNumber.toString()] = hash; return hash;
  },
  registryEvents: async (fromBlock, toBlock) => {
    const result = await client.getLogs({address: config.registryAddress, event: createdEvent, fromBlock, toBlock}) as ChainLog[];
    logs.push(...result); return result;
  },
  escrowEvents: async (addresses, fromBlock, toBlock) => {
    const result = await client.getLogs({address: addresses, fromBlock, toBlock}) as ChainLog[];
    logs.push(...result); return result;
  },
}, config.registryDeploymentBlock);
if (store.cursor()?.hash !== block.hash) throw new Error('Replay cutoff changed');
const rows = store.projects() as {project_id: Hex; block_number: number}[];
const total = await client.readContract({address: config.registryAddress, abi: projectRegistryAbi,
  functionName: 'projectCount', blockNumber: throughBlock});
if (total !== BigInt(rows.length)) throw new Error('Replay count differs from Registry');
const projects: HistoricalSnapshot['projects'] = [];
for (const [index, row] of rows.entries()) {
  const id = await client.readContract({address: config.registryAddress, abi: projectRegistryAbi,
    functionName: 'projectIdAt', args: [BigInt(index)], blockNumber: throughBlock});
  if (id.toLowerCase() !== row.project_id.toLowerCase()) throw new Error('Replay Registry ordering mismatch');
  const record = await gateway.readProject(id, throughBlock);
  const projected = (store.projects() as Record<string, unknown>[])[index];
  if (record.creator.toLowerCase() !== projected.creator || record.escrow.toLowerCase() !== projected.escrow
    || record.metadataHash.toLowerCase() !== projected.metadata_hash || record.slugHash.toLowerCase() !== projected.slug_hash
    || record.metadataURI !== projected.metadata_uri) throw new Error('Replay record differs from Registry');
  const state = await new SepoliaGateway(escrowConfigForProject(config, record.escrow)).read(undefined, throughBlock);
  projects.push({record, state, createdBlock: BigInt(row.block_number)});
}
const result: HistoricalSnapshot = {schemaVersion: 1, chainId: 11155111, registry: config.registryAddress,
  fundingToken: config.mockUSDCAddress, deploymentBlock: config.registryDeploymentBlock, throughBlock,
  throughBlockHash: block.hash!, generatedAt: snapshot?.generatedAt ?? new Date().toISOString(),
  provenance: {kind: 'sepolia-rpc-replay', generator: 'frontend/scripts/historical-snapshot.ts', indexSchemaVersion: INDEX_SCHEMA_VERSION,
    abiVersion: 1, finality: 'finalized', rpcProviders: [...SEPOLIA_RPC_ENDPOINTS]},
  projects, activity: store.activity() as HistoricalSnapshot['activity'], replay: {logs, blockHashes}};
validateSnapshot(result, config);
if ((await client.getBlock({blockNumber: throughBlock})).hash !== result.throughBlockHash) throw new Error('Cutoff reorg during generation');
if (verify) {
  const canonical = (s: HistoricalSnapshot) => encodeSnapshot({projects: s.projects, activity: s.activity,
    logs: [...s.replay.logs].sort((a: any,b: any) => Number(a.blockNumber - b.blockNumber) || a.logIndex - b.logIndex),
    blockHashes: s.replay.blockHashes, throughBlockHash: s.throughBlockHash});
  if (canonical(result) !== canonical(snapshot!)) throw new Error('Independent RPC replay differs from snapshot');
} else {
  const bytes = encodeSnapshot(result);
  mkdirSync(resolve(path, '..'), {recursive: true}); writeFileSync(path, bytes);
  writeFileSync(pinPath, JSON.stringify({...(v2 && {registry: config.registryAddress}), digest: snapshotDigest(bytes)}, null, 2) + '\n');
}
db.close();
console.log(JSON.stringify({status: 'VERIFIED_REAL_SEPOLIA_REPLAY', mode: verify ? 'verify' : 'generate',
  throughBlock: throughBlock.toString(), blockHash: block.hash, projects: rows.length, events: result.activity.length}));
