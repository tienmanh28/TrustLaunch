import {Database} from 'bun:sqlite';
import {createPublicClient, http, parseAbiItem, type Address} from 'viem';
import {chainForId} from '../src/blockchain/config';
import {IndexStore, type ChainLog} from '../src/indexer/store';

const rpcUrl = process.env.INDEX_RPC_URL;
const chainId = Number(process.env.INDEX_CHAIN_ID);
const registry = process.env.INDEX_REGISTRY_ADDRESS as Address | undefined;
const deploymentBlock = BigInt(process.env.INDEX_DEPLOYMENT_BLOCK || '0');
const dbPath = process.env.INDEX_DB_PATH || './trustlaunch-index.sqlite';
if (!rpcUrl || !Number.isSafeInteger(chainId) || !registry || !/^0x[0-9a-fA-F]{40}$/.test(registry)) {
  throw new Error('Set INDEX_RPC_URL, INDEX_CHAIN_ID, INDEX_REGISTRY_ADDRESS, INDEX_DEPLOYMENT_BLOCK and optional INDEX_DB_PATH.');
}
const client = createPublicClient({chain: chainForId(chainId), transport: http(rpcUrl, {timeout: 15_000, retryCount: 0})});
if (await client.getChainId() !== chainId) throw new Error('RPC chain differs from INDEX_CHAIN_ID');
const db = new Database(dbPath, {create: true});
const store = new IndexStore(db, chainId, registry);
const cursor = store.cursor();
if (cursor) {
  const block = await client.getBlock({blockNumber: BigInt(cursor.block)});
  if (block.hash?.toLowerCase() !== cursor.hash.toLowerCase()) throw new Error('Reorg detected at cursor; replay into a new database.');
}
const head = await client.getBlockNumber();
const createdEvent = parseAbiItem('event ProjectCreated(bytes32 indexed projectId, address indexed creator, address indexed escrow, bytes32 slugHash, bytes32 metadataHash, string metadataURI)');
let next = cursor ? BigInt(cursor.block) + 1n : deploymentBlock;
while (next <= head) {
  const end = next + 499n < head ? next + 499n : head;
  const [created, block] = await Promise.all([
    client.getLogs({address: registry, event: createdEvent, fromBlock: next, toBlock: end}),
    client.getBlock({blockNumber: end}),
  ]);
  // Registry events are fetched first, so newly created escrows are known for this block range.
  const known = new Set((store.projects() as {escrow: Address}[]).map(project => project.escrow.toLowerCase()));
  for (const log of created) known.add(log.args.escrow!.toLowerCase());
  const escrowLogs = known.size ? await client.getLogs({address: [...known] as Address[], fromBlock: next, toBlock: end}) : [];
  const logs = [...created, ...escrowLogs].sort((a, b) => Number(a.blockNumber! - b.blockNumber!) || a.logIndex! - b.logIndex!) as ChainLog[];
  if (!block.hash) throw new Error('Block has no hash');
  store.applyPage(logs, end, block.hash);
  next = end + 1n;
}
console.log(JSON.stringify({chainId, registry, head: head.toString(), projects: store.projects().length, activity: store.activity().length, dbPath}));
db.close();
