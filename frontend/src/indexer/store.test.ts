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
