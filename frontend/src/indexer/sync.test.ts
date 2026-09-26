import {expect, test} from 'bun:test';
import {Database} from 'bun:sqlite';
import {encodeAbiParameters, encodeEventTopics, parseAbiItem, type Address, type Hex} from 'viem';
import {IndexStore, type ChainLog} from './store';
import {syncIndex, type IndexSource} from './sync';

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
