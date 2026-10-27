import {expect, test} from 'bun:test';
import {Database} from 'bun:sqlite';
import {encodeAbiParameters, encodeEventTopics, parseAbiItem, type Address, type Hex} from 'viem';
import {IndexStore, type ChainLog} from './store';

const registry = '0x1111111111111111111111111111111111111111' as Address;
const escrow = '0x2222222222222222222222222222222222222222' as Address;
const creator = '0x3333333333333333333333333333333333333333' as Address;
const id = `0x${'a'.repeat(64)}` as Hex;
const hash = `0x${'b'.repeat(64)}` as Hex;
const tx = `0x${'c'.repeat(64)}` as Hex;
const blockHash = `0x${'d'.repeat(64)}` as Hex;
const created = parseAbiItem('event ProjectCreated(bytes32 indexed projectId, address indexed creator, address indexed escrow, bytes32 slugHash, bytes32 metadataHash, string metadataURI)');
const contribution = parseAbiItem('event ContributionReceived(address indexed contributor, uint256 requestedAmount, uint256 receivedAmount)');
const logs: ChainLog[] = [
  {
    address: registry, blockNumber: 5n, blockHash, transactionHash: tx, logIndex: 0,
    topics: encodeEventTopics({abi: [created], eventName: 'ProjectCreated', args: {projectId: id, creator, escrow}}) as ChainLog['topics'],
    data: encodeAbiParameters([{type: 'bytes32'}, {type: 'bytes32'}, {type: 'string'}], [hash, hash, 'https://example.test/a.json']),
  },
  {
    address: escrow, blockNumber: 6n, blockHash, transactionHash: hash, logIndex: 1,
    topics: encodeEventTopics({abi: [contribution], eventName: 'ContributionReceived', args: {contributor: creator}}) as ChainLog['topics'],
    data: encodeAbiParameters([{type: 'uint256'}, {type: 'uint256'}], [100n, 100n]),
  },
];

test('replaying identical events into a fresh database reconstructs the same projection', () => {
  const a = new IndexStore(new Database(':memory:'), 31337, registry);
  a.applyPage(logs, 6n, blockHash);
  const expected = {projects: a.projects(), activity: a.activity()};
  a.applyPage(logs, 6n, blockHash);
  expect({projects: a.projects(), activity: a.activity()}).toEqual(expected);
  const b = new IndexStore(new Database(':memory:'), 31337, registry);
  b.applyPage(logs, 6n, blockHash);
  expect({projects: b.projects(), activity: b.activity()}).toEqual(expected);
  expect(a.cursor()).toEqual({block: 6n, hash: blockHash});
});

test('database rejects wrong chain and conflicting replay cursor', () => {
  const db = new Database(':memory:');
  const store = new IndexStore(db, 31337, registry);
  store.applyPage(logs, 6n, blockHash);
  expect(() => new IndexStore(db, 11155111, registry)).toThrow();
  expect(() => store.applyPage([], 6n, tx)).toThrow();
});

test('replay rejects changed Registry or escrow event payload at an existing log key', () => {
  const store = new IndexStore(new Database(':memory:'), 31337, registry);
  store.applyPage(logs, 6n, blockHash);
  const original = {projects: store.projects(), activity: store.activity(), cursor: store.cursor()};
  const changedProject = {...logs[0], data: encodeAbiParameters(
    [{type: 'bytes32'}, {type: 'bytes32'}, {type: 'string'}], [hash, hash, 'https://example.test/changed.json'])};
  expect(() => store.applyPage([changedProject], 6n, blockHash)).toThrow();
  const changedActivity = {...logs[1], data: encodeAbiParameters(
    [{type: 'uint256'}, {type: 'uint256'}], [100n, 99n])};
  expect(() => store.applyPage([changedActivity], 6n, blockHash)).toThrow();
  expect({projects: store.projects(), activity: store.activity(), cursor: store.cursor()}).toEqual(original);
});

test('page rejects future logs and conflicting end-block hash without advancing cursor', () => {
  const store = new IndexStore(new Database(':memory:'), 31337, registry);
  expect(() => store.applyPage([{...logs[1], blockNumber: 7n}], 6n, blockHash)).toThrow();
  expect(() => store.applyPage([{...logs[1], blockHash: tx}], 6n, blockHash)).toThrow();
  expect(store.cursor()).toEqual(null);
  expect(store.projectCount()).toEqual(0);
});

test('R4 equal IDs remain isolated by registry database and cannot share a database', () => {
  const oldDb = new Database(':memory:');
  const newDb = new Database(':memory:');
  const oldStore = new IndexStore(oldDb, 11155111, registry);
  const nextRegistry = '0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547' as const;
  const newStore = new IndexStore(newDb, 11155111, nextRegistry);
  oldStore.applyPage(logs, 6n, blockHash);
  newStore.applyPage([{...logs[0], address: nextRegistry}], 6n, blockHash);
  expect(oldStore.projectCount()).toEqual(1);
  expect(newStore.projectCount()).toEqual(1);
  expect(() => new IndexStore(oldDb, 11155111, nextRegistry)).toThrow();
  expect(() => new IndexStore(newDb, 1, nextRegistry)).toThrow();
  oldDb.close(); newDb.close();
});

// Fix 02C: raw persisted JSON must be checked before any numeric conversion.
const invalidBlocks: unknown[] = [[], [1], '', ' ', false, true, null, -1, '-1', 1.5, '1.5',
  'NaN', 'Infinity', Number.MAX_SAFE_INTEGER + 1, '9007199254740992', {}, {valueOf: 0},
  '+1', '0x1', '0b1', '0o1', ' 1', '1 ', '1e0'];
const invalidCursors = ['{broken', '{"block":NaN}', '{"block":Infinity}', 'null', '[]', 'false', '1', '"1"',
  '{}', JSON.stringify({hash}), JSON.stringify({block: '1'}), JSON.stringify({block: '1', hash: null}),
  JSON.stringify({block: '1', hash: '0x12'}), JSON.stringify({block: '1', hash, extra: true}),
  ...invalidBlocks.map(block => JSON.stringify({block, hash}))];

for (const mode of ['DELETE', 'WAL']) {
  test(`Fix02C ${mode}: corrupted cursor throws, rolls back reads and cannot reset/advance data`, async () => {
    const {mkdtempSync} = await import('node:fs');
    const {tmpdir} = await import('node:os');
    const {join} = await import('node:path');
    const {readIndexerResponse} = await import('./apiResponse');
    const {syncIndex} = await import('./sync');
    const path = join(mkdtempSync(join(tmpdir(), 'fix02c-cursor-')), 'db.sqlite');
    const db = new Database(path, {create: true});
    db.exec(`PRAGMA journal_mode=${mode}; PRAGMA busy_timeout=0`);
    const store = new IndexStore(db, 31337, registry);
    store.applyPage(logs, 6n, blockHash);
    const rows = {projects: store.projects(), activity: store.activity()};
    const writer = new Database(path);
    const valid = JSON.stringify({block: '6', hash: blockHash});
    try {
      for (const raw of invalidCursors) {
        writer.query("UPDATE index_meta SET value=? WHERE key='cursor'").run(raw);
        expect(() => store.cursor()).toThrow();
        for (const route of ['projects', `activity?projectId=${id}`, `reviewer-history?reviewer=${creator}`]) {
          expect(() => readIndexerResponse(store, new URL(`http://localhost/api/indexer/${route}`))).toThrow();
          expect((db as Database & {inTransaction: boolean}).inTransaction).toBe(false);
        }
        expect(() => store.applyPage([], 7n, blockHash)).toThrow();
        let sourceCalls = 0;
        await expect(syncIndex(store, {head: async () => {sourceCalls++; return 7n;},
          blockHash: async () => {sourceCalls++; return blockHash;},
          registryEvents: async () => {sourceCalls++; return [];}, escrowEvents: async () => []}, 0n)).rejects.toThrow();
        expect(sourceCalls).toBe(0);
        expect(db.query("SELECT value FROM index_meta WHERE key='cursor'").get()).toEqual({value: raw});
        expect({projects: store.projects(), activity: store.activity()}).toEqual(rows);
        // An independent writer can repair the fixture immediately after errors.
        writer.query("UPDATE index_meta SET value=? WHERE key='cursor'").run(valid);
        expect(readIndexerResponse(store, new URL('http://localhost/api/indexer/projects')).status).toBe(200);
      }
    } finally {writer.close(); db.close();}
  });
}

test('Fix02C: missing cursor and valid historical decimal/numeric representations retain their meaning', () => {
  const db = new Database(':memory:');
  const store = new IndexStore(db, 31337, registry);
  try {
    expect(store.cursor()).toBeNull();
    for (const block of ['0', 0, '1', 1, '0001', '0000', '12345678', 12345678,
      Number.MAX_SAFE_INTEGER, '9007199254740991', '0009007199254740991']) {
      db.query('INSERT OR REPLACE INTO index_meta VALUES (?, ?)').run('cursor', JSON.stringify({block, hash}));
      expect(store.cursor()).toEqual({block: BigInt(block), hash});
    }
    store.applyPage([], BigInt(Number.MAX_SAFE_INTEGER), hash);
    expect(store.cursor()?.block).toBe(BigInt(Number.MAX_SAFE_INTEGER));
  } finally {db.close();}
});
