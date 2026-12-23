import {expect, test} from 'bun:test';
import {Database} from 'bun:sqlite';
import {encodeAbiParameters, encodeEventTopics, parseAbiItem, type Address, type Hex} from 'viem';
import {IndexStore, type ChainLog} from './store';
import {readIndexerResponse} from './apiResponse';
import {syncIndex, type IndexSource} from './sync';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const registry = '0x1111111111111111111111111111111111111111' as Address;
const escrow = '0x2222222222222222222222222222222222222222' as Address;
const creator = '0x3333333333333333333333333333333333333333' as Address;
const id = `0x${'a'.repeat(64)}` as Hex;
const hash5 = `0x${'5'.repeat(64)}` as Hex;
const hash6 = `0x${'6'.repeat(64)}` as Hex;
const tx5 = `0x${'b'.repeat(64)}` as Hex;
const tx6 = `0x${'c'.repeat(64)}` as Hex;
const created = parseAbiItem('event ProjectCreated(bytes32 indexed projectId, address indexed creator, address indexed escrow, bytes32 slugHash, bytes32 metadataHash, string metadataURI)');
const contribution = parseAbiItem('event ContributionReceived(address indexed contributor, uint256 requestedAmount, uint256 receivedAmount)');
const registryLog: ChainLog = {address: registry, blockNumber: 5n, blockHash: hash5, transactionHash: tx5, logIndex: 0,
  topics: encodeEventTopics({abi: [created], eventName: 'ProjectCreated', args: {projectId: id, creator, escrow}}) as ChainLog['topics'],
  data: encodeAbiParameters([{type: 'bytes32'}, {type: 'bytes32'}, {type: 'string'}], [id, id, 'https://example.test/a.json'])};
const escrowLog: ChainLog = {address: escrow, blockNumber: 6n, blockHash: hash6, transactionHash: tx6, logIndex: 1,
  topics: encodeEventTopics({abi: [contribution], eventName: 'ContributionReceived', args: {contributor: creator}}) as ChainLog['topics'],
  data: encodeAbiParameters([{type: 'uint256'}, {type: 'uint256'}], [100n, 100n])};

test('polling catches a new project and its escrow event, then resumes without duplicate rows', async () => {
  const store = new IndexStore(new Database(':memory:'), 31337, registry);
  let head = 5n;
  const hashes = new Map([[5n, hash5], [6n, hash6]]);
  const source: IndexSource = {
    head: async () => head,
    blockHash: async block => hashes.get(block)!,
    registryEvents: async (from, to) => from <= 5n && to >= 5n ? [registryLog] : [],
    escrowEvents: async (addresses, from, to) =>
      addresses.some(address => address.toLowerCase() === escrow.toLowerCase()) && from <= 6n && to >= 6n ? [escrowLog] : [],
  };
  await syncIndex(store, source, 5n);
  expect(store.projectCount()).toEqual(1);
  expect(store.activity().length).toEqual(1);
  expect(store.cursor()).toEqual({block: 5n, hash: hash5});
  head = 6n;
  await syncIndex(store, source, 5n);
  await syncIndex(store, source, 5n);
  expect(store.activity().length).toEqual(2);
  expect(store.cursor()).toEqual({block: 6n, hash: hash6});
});

test('RPC reorg or mixed-fork logs halt before advancing the SQLite cursor', async () => {
  const store = new IndexStore(new Database(':memory:'), 31337, registry);
  let observedHash = hash5;
  const source: IndexSource = {
    head: async () => 5n,
    blockHash: async () => observedHash,
    registryEvents: async () => [registryLog],
    escrowEvents: async () => [],
  };
  observedHash = hash6;
  let failed = false;
  try { await syncIndex(store, source, 5n); } catch { failed = true; }
  expect(failed).toEqual(true);
  expect(store.cursor()).toEqual(null);
  observedHash = hash5;
  await syncIndex(store, source, 5n);
  observedHash = hash6;
  failed = false;
  try { await syncIndex(store, source, 5n); } catch { failed = true; }
  expect(failed).toEqual(true);
  expect(store.cursor()).toEqual({block: 5n, hash: hash5});
});

for(const fault of ['foreign registry','removed','before deployment','foreign escrow'])test('audit: malformed source '+fault+' cannot silently advance cursor',async()=>{
 const store=new IndexStore(new Database(':memory:'),31337,registry);
 const bad={...registryLog,...(fault==='foreign registry'?{address:escrow}:fault==='removed'?{removed:true}:fault==='before deployment'?{blockNumber:4n,blockHash:hash6}:{})};
 const source:IndexSource={head:async()=>6n,blockHash:async n=>n===5n?hash5:hash6,registryEvents:async()=>[bad],escrowEvents:async()=>fault==='foreign escrow'?[{...escrowLog,address:creator}]:[]};
 await expect(syncIndex(store,source,5n)).rejects.toThrow();expect(store.cursor()).toBeNull();expect(store.projectCount()).toEqual(0);
});
test('audit: cursor fork during page reads is rejected before committing appended rows',async()=>{
 const store=new IndexStore(new Database(':memory:'),31337,registry);store.applyPage([registryLog],5n,hash5);let cursorReads=0;
 const source:IndexSource={head:async()=>6n,blockHash:async n=>n===5n?(++cursorReads===1?hash5:hash6):hash6,registryEvents:async()=>[],escrowEvents:async()=>[escrowLog]};
 await expect(syncIndex(store,source,5n)).rejects.toThrow();expect(store.cursor()).toEqual({block:5n,hash:hash5});expect(store.activity().length).toEqual(1);
});
test('audit: a log block changing before page commit cannot form a mixed-fork page',async()=>{
 const store=new IndexStore(new Database(':memory:'),31337,registry);let reads=0;
 const source:IndexSource={head:async()=>6n,blockHash:async n=>n===5n?(++reads===1?hash5:hash6):hash6,registryEvents:async()=>[registryLog],escrowEvents:async()=>[]};
 await expect(syncIndex(store,source,5n)).rejects.toThrow();expect(store.cursor()).toBeNull();expect(store.projectCount()).toEqual(0);
});

test('post-audit: an empty old-fork response cannot skip new-fork events', async () => {
  const store = new IndexStore(new Database(':memory:'), 31337, registry);
  let fork = false;
  const source: IndexSource = {
    head: async () => 5n,
    blockHash: async () => fork ? hash6 : hash5,
    registryEvents: async () => { fork = true; return []; },
    escrowEvents: async () => [],
  };
  await expect(syncIndex(store, source, 5n)).rejects.toThrow();
  expect(store.cursor()).toBeNull();
  // A clean replay must read the newly canonical event instead of starting at 6.
  fork = false;
  source.registryEvents = async () => [registryLog];
  await syncIndex(store, source, 5n);
  expect(store.projectCount()).toBe(1);
});

test('post-audit: page two failure retains page one and resumes without skipping', async () => {
  const store = new IndexStore(new Database(':memory:'), 31337, registry);
  let failed = true;
  const source: IndexSource = {head: async () => 505n, blockHash: async () => hash5,
    registryEvents: async from => {if (from === 505n && failed) throw Error('RPC timeout'); return [];}, escrowEvents: async () => []};
  await expect(syncIndex(store, source, 5n)).rejects.toThrow('RPC timeout');
  expect(store.cursor()).toEqual({block: 504n, hash: hash5});
  failed = false;
  await syncIndex(store, source, 5n);
  expect(store.cursor()).toEqual({block: 505n, hash: hash5});
});

for (const invalid of [null, '', '0x', `0x${'z'.repeat(64)}`]) test(`post-audit: invalid empty-page anchor ${invalid} never advances`, async () => {
  const store = new IndexStore(new Database(':memory:'), 31337, registry);
  const source: IndexSource = {head: async () => 5n, blockHash: async () => invalid as Hex,
    registryEvents: async () => [], escrowEvents: async () => []};
  await expect(syncIndex(store, source, 5n)).rejects.toThrow();
  expect(store.cursor()).toBeNull();
});

test('post-audit: stable empty page pins metadata before logs and commits its exact range', async () => {
  const store = new IndexStore(new Database(':memory:'), 31337, registry), calls: string[] = [];
  const source: IndexSource = {head: async () => 6n,
    blockHash: async block => {calls.push(`hash:${block}`); return hash6;},
    registryEvents: async (from, to) => {calls.push(`logs:${from}-${to}`); return [];}, escrowEvents: async () => []};
  await syncIndex(store, source, 5n);
  expect(calls).toEqual(['hash:6', 'logs:5-6', 'hash:6']);
  expect(store.cursor()).toEqual({block:6n, hash:hash6});
});

test('post-audit: reorg before any page read indexes the already stable new fork', async () => {
  const store = new IndexStore(new Database(':memory:'), 31337, registry);
  const source: IndexSource = {head:async()=>5n, blockHash:async()=>hash6,
    registryEvents:async()=>[{...registryLog, blockHash:hash6}], escrowEvents:async()=>[]};
  await syncIndex(store, source, 5n);
  expect(store.projectCount()).toBe(1);
  expect(store.cursor()).toEqual({block:5n, hash:hash6});
});

test('post-audit: missing or reverted RPC log query cannot be treated as empty success', async () => {
  const store = new IndexStore(new Database(':memory:'), 31337, registry);
  const source: IndexSource = {head:async()=>5n, blockHash:async()=>hash5,
    registryEvents:async()=>{throw Error('RPC timeout');}, escrowEvents:async()=>[]};
  await expect(syncIndex(store, source, 5n)).rejects.toThrow('RPC timeout');
  expect(store.cursor()).toBeNull();
});

test('post-audit: persisted cursor resumes after a failed page without duplicates', async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'trustlaunch-index-restart-')), 'index.sqlite');
  let db = new Database(file), store = new IndexStore(db, 31337, registry), unstable = true;
  store.applyPage([registryLog], 5n, hash5);
  const source: IndexSource = {head:async()=>6n, blockHash:async n=>n===5n?hash5:hash6,
    registryEvents:async()=>[], escrowEvents:async()=>{if(unstable)throw Error('RPC unavailable');return [escrowLog,escrowLog];}};
  await expect(syncIndex(store,source,5n)).rejects.toThrow();
  db.close(); db=new Database(file); store=new IndexStore(db,31337,registry); unstable=false;
  await syncIndex(store,source,5n);
  await syncIndex(store,source,5n);
  expect(store.projectCount()).toBe(1); expect(store.activity().length).toBe(2);
  expect(store.cursor()).toEqual({block:6n,hash:hash6}); db.close();
});

test('post-audit: forked persisted cursor requires a fresh replay, preserving old data', async () => {
  const store = new IndexStore(new Database(':memory:'),31337,registry);
  store.applyPage([registryLog],5n,hash5);
  const source: IndexSource = {head:async()=>5n, blockHash:async()=>hash6,
    registryEvents:async()=>[{...registryLog,blockHash:hash6}],escrowEvents:async()=>[]};
  await expect(syncIndex(store,source,5n)).rejects.toThrow('Reorg');
  expect(store.cursor()).toEqual({block:5n,hash:hash5}); expect(store.projectCount()).toBe(1);
  const replay=new IndexStore(new Database(':memory:'),31337,registry);
  await syncIndex(replay,source,5n);
  expect(replay.projectCount()).toBe(1); expect(replay.cursor()).toEqual({block:5n,hash:hash6});
});

for (const transactionHash of ['0x', 'not-a-hash', `0x${'z'.repeat(64)}`]) test('post-audit: malformed transaction identity '+transactionHash+' cannot enter history', async () => {
  const store = new IndexStore(new Database(':memory:'),31337,registry);
  const source: IndexSource = {head:async()=>5n, blockHash:async()=>hash5,
    registryEvents:async()=>[{...registryLog, transactionHash:transactionHash as Hex}],escrowEvents:async()=>[]};
  await expect(syncIndex(store,source,5n)).rejects.toThrow();
  expect(store.cursor()).toBeNull(); expect(store.projectCount()).toBe(0);
});

test('F8: stores reviewer and enrollmentRegistry once, retries a failed read, and the API applies the website rule', async () => {
  const v1 = '0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547' as Address, coordinator = '0x7526bDd1F33f98fb30FA60eaeA404A2023713555' as Address;
  const run = async (binding: () => Promise<{reviewer: Address; enrollmentRegistry: Address | null}>) => {
    const store = new IndexStore(new Database(':memory:'), 11155111, v1);
    let reads = 0;
    const source: IndexSource = {head: async () => 5n, blockHash: async () => hash5, registryEvents: async () => [{...registryLog, address: v1}], escrowEvents: async () => [],
      reviewerBinding: async () => {reads++; return binding();}};
    const row = () => (readIndexerResponse(store, new URL('http://localhost/api/indexer/projects')).body as {projects: Record<string, unknown>[]}).projects[0]!;
    return {store, source, row, reads: () => reads};
  };
  const good = await run(async () => ({reviewer: coordinator, enrollmentRegistry: v1}));
  await syncIndex(good.store, good.source, 5n);
  await syncIndex(good.store, good.source, 5n);
  expect(good.reads()).toEqual(1);
  expect(good.row().reviewer).toEqual(coordinator.toLowerCase());
  expect(good.row().enrollment_registry).toEqual(v1.toLowerCase());
  expect(good.row().reviewer_trust).toEqual('trusted');

  const wallet = await run(async () => ({reviewer: coordinator, enrollmentRegistry: null}));
  await syncIndex(wallet.store, wallet.source, 5n);
  expect(wallet.row().reviewer_trust).toEqual('untrusted');

  let down = true;
  const flaky = await run(async () => {if (down) throw new Error('RPC timeout'); return {reviewer: coordinator, enrollmentRegistry: v1};});
  let failed = false;
  try { await syncIndex(flaky.store, flaky.source, 5n); } catch { failed = true; }
  expect(failed).toEqual(true);
  expect(flaky.row().reviewer_trust).toEqual('unknown');
  down = false;
  await syncIndex(flaky.store, flaky.source, 5n);
  expect(flaky.row().reviewer_trust).toEqual('trusted');
});
