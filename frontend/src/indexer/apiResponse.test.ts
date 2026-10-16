import {test} from 'bun:test';
import {Database} from 'bun:sqlite';
import assert from 'node:assert/strict';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {encodeAbiParameters, encodeEventTopics, parseAbiItem, getAddress} from 'viem';
import {IndexStore, type ChainLog} from './store';
import {readIndexerResponse} from './apiResponse';
import {address, digest, historyIdentity, historyLog, historyFlow, reviewer, creator} from '../blockchain/reviewerHistory.test-support';
const created = parseAbiItem('event ProjectCreated(bytes32 indexed projectId, address indexed creator, address indexed escrow, bytes32 slugHash, bytes32 metadataHash, string metadataURI)');
const contribution = parseAbiItem('event ContributionReceived(address indexed contributor, uint256 requestedAmount, uint256 receivedAmount)');
function projectLog(n: number): ChainLog {
  return {address: historyIdentity.registry, blockNumber: BigInt(n), blockHash: digest(n), transactionHash: digest(1000+n), logIndex: 0,
    topics: encodeEventTopics({abi: [created], eventName: 'ProjectCreated', args: {projectId: digest(n), creator, escrow: address(100+n)}}) as ChainLog['topics'],
    data: encodeAbiParameters([{type: 'bytes32'}, {type: 'bytes32'}, {type: 'string'}], [digest(n), digest(n), 'https://example.test/project.json'])};
}
function stake(n: number, who = reviewer): ChainLog {
  const log = historyLog('ReviewerStaked', {reviewer: who, amount: 1n}, n);
  return {...log, blockNumber: BigInt(log.blockNumber), topics: log.topics as ChainLog['topics']};
}
function payment(n: number): ChainLog {
  return {address: address(101), blockNumber: BigInt(n), blockHash: digest(n), transactionHash: digest(2000+n), logIndex: 0,
    topics: encodeEventTopics({abi: [contribution], eventName: 'ContributionReceived', args: {contributor: creator}}) as ChainLog['topics'],
    data: encodeAbiParameters([{type: 'uint256'}, {type: 'uint256'}], [3n, 3n])};
}
// All response values originate in real SQLite; the cast is just the JSON envelope.
const response = (store: IndexStore, path: string) => readIndexerResponse(store, new URL(path, 'http://localhost')) as {status: number; body: any};
const historyPath = `/api/indexer/reviewer-history?reviewer=${reviewer}`;
function fixture(mode: 'DELETE' | 'WAL', review = false) {
  const path = join(mkdtempSync(join(tmpdir(), 'trustlaunch-snapshot-')), 'index.sqlite');
  const writerDb = new Database(path, {create: true});
  writerDb.exec(`PRAGMA journal_mode=${mode}; PRAGMA busy_timeout=0`);
  const writer = new IndexStore(writerDb, 31337, historyIdentity.registry, review ? historyIdentity : undefined);
  const readerDb = new Database(path); readerDb.exec('PRAGMA busy_timeout=0');
  const reader = new IndexStore(readerDb, 31337, historyIdentity.registry, review ? historyIdentity : undefined);
  return {path, writer, reader, writerDb, readerDb, close() {readerDb.close(); writerDb.close();}};
}
// Deterministic barrier after an actual SELECT; never replace SQL results or sleep.
function afterCursor(store: IndexStore, barrier: () => void) {
  const original = store.cursor.bind(store);
  store.cursor = () => {const result = original(); store.cursor = original; barrier(); return result;};
}
function afterCount(store: IndexStore, review: boolean, barrier: () => void) {
  if (review) {
    const index = store.reviewer!, original = index.count.bind(index);
    index.count = who => {const result = original(who); index.count = original; barrier(); return result;};
  } else {
    const original = store.projectCount.bind(store);
    store.projectCount = () => {const result = original(); store.projectCount = original; barrier(); return result;};
  }
}
for (const mode of ['DELETE', 'WAL'] as const) {
  for (const route of ['projects', 'activity', 'reviewer-history'] as const) {
    for (const boundary of route === 'activity' ? ['cursor'] : ['cursor', 'count']) {
      test(`${mode} ${route}: writer at ${boundary} cannot tear cursor/count/page`, () => {
        const review = route === 'reviewer-history', f = fixture(mode, review);
        try {
          const second = review ? stake(2) : route === 'activity' ? payment(2) : projectLog(2);
          f.writer.applyPage([review ? stake(1) : projectLog(1)], 1n, digest(1));
          let blocked = false;
          const write = () => f.writer.applyPage([second], 2n, digest(2));
          const barrier = () => {if (mode === 'WAL') write(); else {assert.throws(write, /locked/); blocked = true;}};
          if (boundary === 'cursor') afterCursor(f.reader, barrier); else afterCount(f.reader, review, barrier);
          const path = review ? historyPath : route === 'activity' ? `/api/indexer/activity?projectId=${digest(1)}` : '/api/indexer/projects';
          const old = response(f.reader, path);
          assert.equal(old.status, 200); assert.equal(old.body.indexedBlock, '1');
          assert.equal((old.body.projects ?? old.body.history ?? old.body.activity).length, 1);
          if (route !== 'activity') assert.equal(old.body.total, 1);
          if (review) assert.equal(old.body.indexedBlockHash, digest(1));
          if (mode === 'DELETE') {assert(blocked); write();}
          const fresh = response(f.reader, path);
          assert.equal(fresh.body.indexedBlock, '2');
          assert.equal((fresh.body.projects ?? fresh.body.history ?? fresh.body.activity).length, 2);
          if (route !== 'activity') assert.equal(fresh.body.total, 2);
          f.writer.applyPage([second], 2n, digest(2));
          assert.deepEqual(response(f.reader, path), fresh);
        } finally {f.close();}
      });
    }
  }
  test(`${mode}: COUNT, pagination, empty pages and cursor progression`, () => {
    const f = fixture(mode);
    try {
      assert.deepEqual(response(f.reader, '/api/indexer/projects').body, {schemaVersion: 1, chainId: 31337, registry: historyIdentity.registry, indexedBlock: null, total: 0, projects: []});
      f.writer.applyPage(Array.from({length: 41}, (_, i) => projectLog(i+1)), 41n, digest(41));
      const rows: any[] = [];
      for (const start of [0, 20, 40, 41, 100]) {
        const r = response(f.reader, `/api/indexer/projects?start=${start}&limit=20`);
        assert.equal(r.status, 200); assert.equal(r.body.indexedBlock, '41'); assert.equal(r.body.total, 41);
        assert.equal(r.body.projects.length, start < 41 ? Math.min(20, 41-start) : 0); rows.push(...r.body.projects);
      }
      assert.equal(new Set(rows.map(row => row.project_id)).size, 41); assert.equal(rows.length, 41);
      const empty = response(f.reader, `/api/indexer/activity?projectId=${digest(99)}`);
      assert.equal(empty.body.indexedBlock, '41'); assert.deepEqual(empty.body.activity, []);
      f.writer.applyPage([], 42n, digest(42));
      assert.equal(response(f.reader, '/api/indexer/projects?start=100').body.indexedBlock, '42');
      assert.equal(f.writer.projectCount(), 41);
    } finally {f.close();}
  });
  test(`${mode}: reviewer COUNT, ownership predicate and pagination`, () => {
    const f = fixture(mode, true);
    try {
      const flow = historyFlow(digest(7), address(7), 0n, 1, reviewer, 4).map(log => ({...log, blockNumber: BigInt(log.blockNumber), topics: log.topics as ChainLog['topics']}));
      f.writer.applyPage(flow, 4n, digest(4));
      f.writer.applyPage(Array.from({length: 41}, (_, i) => stake(i+5)), 45n, digest(45));
      f.writer.applyPage([stake(46, address(99))], 46n, digest(46));
      for (const who of [reviewer, creator, address(99), address(100)]) {
        const expected = f.writer.reviewer!.forAccount(who, 0, 20), all: any[] = [], total = f.writer.reviewer!.count(who);
        for (let start=0; start<=total+20; start+=20) {
          const r = response(f.reader, `/api/indexer/reviewer-history?reviewer=${who}&start=${start}&limit=20`);
          assert.equal(r.status, 200); assert.equal(r.body.total, total); assert.equal(r.body.indexedBlock, '46');
          assert.equal(r.body.indexedBlockHash, digest(46)); assert.deepEqual(r.body.identity, historyIdentity);
          assert.equal(r.body.reviewer, who.toLowerCase()); if (start === 0) assert.deepEqual(r.body.history, expected);
          all.push(...r.body.history);
        }
        assert.equal(all.length, total); assert.equal(new Set(all.map(row => row.id)).size, total);
      }
      assert(f.writer.reviewer!.count(creator) > 0, 'beneficiary-owned slashing history must be visible');
      const mixed = address(0xabcdef); f.writer.applyPage([stake(47, mixed)], 47n, digest(47));
      assert.deepEqual(response(f.reader, `/api/indexer/reviewer-history?reviewer=${getAddress(mixed)}`), response(f.reader, `/api/indexer/reviewer-history?reviewer=${mixed}`));
    } finally {f.close();}
  });
  test(`${mode}: busy response and recovery release the transaction`, () => {
    const f = fixture(mode);
    try {
      f.writer.applyPage([projectLog(1)], 1n, digest(1)); f.writerDb.exec('BEGIN EXCLUSIVE');
      try {
        const r = response(f.reader, '/api/indexer/projects');
        if (mode === 'DELETE') assert.deepEqual(r, {status: 503, body: {error: 'Indexer database is busy; retry the read request.'}});
        else {assert.equal(r.status, 200); assert.equal(r.body.indexedBlock, '1');}
      } finally {f.writerDb.exec('ROLLBACK');}
      f.readerDb.exec('BEGIN'); f.readerDb.exec('ROLLBACK');
      f.writer.applyPage([projectLog(2)], 2n, digest(2));
      assert.equal(response(f.reader, '/api/indexer/projects').body.total, 2);
    } finally {f.close();}
  });
  test(`${mode}: unexpected SELECT failure propagates and releases locks`, () => {
    const f = fixture(mode);
    try {
      const error = new Error('controlled SELECT failure'), original = f.reader.projectPage.bind(f.reader);
      f.reader.projectPage = () => {throw error;};
      assert.throws(() => response(f.reader, '/api/indexer/projects'), caught => caught === error);
      f.reader.projectPage = original; f.readerDb.exec('BEGIN'); f.readerDb.exec('ROLLBACK');
      f.writer.applyPage([projectLog(1)], 1n, digest(1));
      assert.equal(response(f.reader, '/api/indexer/projects').body.total, 1);
    } finally {f.close();}
  });
  test(`${mode}: overlapping API readers have independent snapshots`, () => {
    const f = fixture(mode), secondDb = new Database(f.path), second = new IndexStore(secondDb, 31337, historyIdentity.registry);
    try {
      f.writer.applyPage([projectLog(1)], 1n, digest(1));
      afterCursor(f.reader, () => {
        if (mode === 'WAL') f.writer.applyPage([projectLog(2)], 2n, digest(2));
        const r = response(second, '/api/indexer/projects');
        assert.equal(r.body.indexedBlock, mode === 'WAL' ? '2' : '1'); assert.equal(r.body.total, mode === 'WAL' ? 2 : 1);
      });
      const r = response(f.reader, '/api/indexer/projects');
      assert.equal(r.body.total, 1); assert.equal(r.body.projects.length, 1); assert.equal(r.body.indexedBlock, '1');
    } finally {secondDb.close(); f.close();}
  });
}
test('API validation and response keys retain existing semantics', () => {
  const f = fixture('WAL');
  try {
    for (const query of ['limit=0', 'limit=21', 'start=-1', 'limit=1.5', 'start=9007199254740992']) assert.equal(response(f.reader, `/api/indexer/projects?${query}`).status, 400);
    assert.equal(response(f.reader, '/missing').status, 404);
    assert.equal(response(f.reader, '/api/indexer/activity?projectId=0x12').status, 400);
    assert.equal(response(f.reader, '/api/indexer/reviewer-history?reviewer=no').status, 400);
    assert.deepEqual(response(f.reader, historyPath), {status: 503, body: {error: 'Reviewer history not configured'}});
    assert.deepEqual(Object.keys(response(f.reader, `/api/indexer/activity?projectId=${digest(1)}`).body).sort(), ['schemaVersion', 'chainId', 'registry', 'indexedBlock', 'projectId', 'activity'].sort());
    assert.equal(response(f.reader, '/api/indexer/projects?start=000&limit=01').status, 200);
  } finally {f.close();}
});
