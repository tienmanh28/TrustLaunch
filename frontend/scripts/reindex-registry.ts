import {Database} from 'bun:sqlite';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createPublicClient, http, isAddress, parseAbiItem, type Address} from 'viem';
import {chainForId} from '../src/blockchain/config';
import {projectRegistryAbi} from '../src/blockchain/registry';
import {IndexStore, type ChainLog} from '../src/indexer/store';
import {syncIndex, type IndexSource} from '../src/indexer/sync';

const rpcUrl = process.env.INDEX_RPC_URL;
const chainId = Number(process.env.INDEX_CHAIN_ID);
const registry = process.env.INDEX_REGISTRY_ADDRESS as Address | undefined;
const deploymentBlockInput = process.env.INDEX_DEPLOYMENT_BLOCK;
const dbPath = process.env.INDEX_DB_PATH || './trustlaunch-index.sqlite';
const watch = process.argv.includes('--watch');
const interval = Number(process.env.INDEX_POLL_INTERVAL_MS || '10000');
if (!rpcUrl || !Number.isSafeInteger(chainId) || !registry || !isAddress(registry)
  || !deploymentBlockInput || !/^\d+$/.test(deploymentBlockInput)
  || watch && (!Number.isSafeInteger(interval) || interval < 1000 || interval > 60000)) {
  throw new Error('Set INDEX_RPC_URL, INDEX_CHAIN_ID, INDEX_REGISTRY_ADDRESS, INDEX_DEPLOYMENT_BLOCK and optional INDEX_DB_PATH.');
}
const deploymentBlock = BigInt(deploymentBlockInput);
let expectedFundingToken: Address | undefined;
if (chainId === 11155111) {
  const root = resolve(import.meta.dirname, '../..');
  const manifestPath = resolve(root, 'contracts/deployments/sepolia/registry-manifest.json');
  if (!existsSync(manifestPath)) throw new Error('Verified Sepolia Registry manifest is missing; do not index a guessed address.');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
    schemaVersion: number; network: string; chainId: number; fundingToken: Address;
    registry: {address: Address; blockNumber: number};
  };
  const phase1 = JSON.parse(readFileSync(resolve(root, 'contracts/deployments/sepolia/manifest.json'), 'utf8')) as {
    contracts: {mockUSDC: {address: Address}};
  };
  expectedFundingToken = phase1.contracts.mockUSDC.address;
  if (manifest.schemaVersion !== 1 || manifest.network !== 'sepolia' || manifest.chainId !== chainId
    || !isAddress(manifest.registry?.address ?? '') || !isAddress(manifest.fundingToken ?? '')
    || !isAddress(expectedFundingToken ?? '')
    || manifest.registry.address.toLowerCase() !== registry.toLowerCase()
    || !Number.isSafeInteger(manifest.registry.blockNumber)
    || BigInt(manifest.registry.blockNumber) !== deploymentBlock
    || manifest.fundingToken.toLowerCase() !== expectedFundingToken.toLowerCase()) {
    throw new Error('Sepolia indexer config differs from verified Registry or Phase 1 token manifest.');
  }
}
const client = createPublicClient({chain: chainForId(chainId), transport: http(rpcUrl, {timeout: 15_000, retryCount: 0})});
if (await client.getChainId() !== chainId) throw new Error('RPC chain differs from INDEX_CHAIN_ID');
const [registryCode, liveToken] = await Promise.all([
  client.getCode({address: registry}),
  client.readContract({address: registry, abi: projectRegistryAbi, functionName: 'fundingToken'}),
]);
if (!registryCode || registryCode === '0x') throw new Error('Registry has no code on indexer RPC');
if (expectedFundingToken && liveToken.toLowerCase() !== expectedFundingToken.toLowerCase()) {
  throw new Error('Live Registry funding token differs from Phase 1 Sepolia token');
}
const db = new Database(dbPath, {create: true});
const store = new IndexStore(db, chainId, registry);
const createdEvent = parseAbiItem('event ProjectCreated(bytes32 indexed projectId, address indexed creator, address indexed escrow, bytes32 slugHash, bytes32 metadataHash, string metadataURI)');
const source: IndexSource = {
  head: () => client.getBlockNumber(),
  blockHash: async blockNumber => {
    const block = await client.getBlock({blockNumber});
    if (!block.hash) throw new Error('Block has no hash');
    return block.hash;
  },
  registryEvents: async (fromBlock, toBlock) => client.getLogs({address: registry, event: createdEvent, fromBlock, toBlock}) as Promise<ChainLog[]>,
  escrowEvents: async (addresses, fromBlock, toBlock) => client.getLogs({address: addresses, fromBlock, toBlock}) as Promise<ChainLog[]>,
};
try {
  let lastReportedBlock: bigint | null = null;
  do {
    try {
      const result = await syncIndex(store, source, deploymentBlock);
      if (!watch || result.indexedBlock !== lastReportedBlock) {
        console.log(JSON.stringify({chainId, registry, head: result.head.toString(), indexedBlock: result.indexedBlock?.toString() ?? null,
          projects: store.projectCount(), activity: store.activity().length, dbPath}));
        lastReportedBlock = result.indexedBlock;
      }
    } catch (cause) {
      if (!watch || cause instanceof Error && /reorg|conflicting|cursor|indexer page|unmined|unexpected registry/i.test(cause.message)) throw cause;
      console.error(`Indexer poll failed; retrying: ${cause instanceof Error ? cause.message : String(cause)}`);
    }
    if (watch) await new Promise(resolve => setTimeout(resolve, interval));
  } while (watch);
} finally {
  db.close();
}
