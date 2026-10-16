import {test} from 'bun:test';
import assert from 'node:assert/strict';
import {Database} from 'bun:sqlite';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parseStoredCursor} from './storedCursor';
import {cursorCases, cursorHash} from './storedCursor.test-support';
import {IndexStore} from './store';
import {readIndexerResponse} from './apiResponse';
import {syncIndex} from './sync';
const registry = `0x${'1'.repeat(40)}` as const;
for (const fixture of cursorCases) test(`lossless cursor: ${fixture.name}`, () => {
  if (fixture.block === undefined) assert.throws(() => parseStoredCursor(fixture.raw), {message: 'Invalid stored indexer cursor'});
  else assert.deepEqual(parseStoredCursor(fixture.raw), {block: BigInt(fixture.block), hash: cursorHash});
});
test('lossless cursor rejects a literal BOM in parser input', () => {
  assert.throws(() => parseStoredCursor('\ufeff'+cursorCases[0].raw), {message:'Invalid stored indexer cursor'});
});
test('lossless cursor rejects non-text persisted values before any object coercion', () => {
  for (const value of [null, false, 0, [], Buffer.from(cursorCases[0].raw), {toString() {throw new Error('must not coerce');}}]) {
    assert.throws(() => parseStoredCursor(value), {message: 'Invalid stored indexer cursor'});
  }
});
for (const mode of ['DELETE', 'WAL']) test(`${mode}: all lossless failures preserve cursor/rows, rollback and permit repair`, async () => {
  const path = join(mkdtempSync(join(tmpdir(), 'fix02d-cursor-')), 'db.sqlite');
  const db = new Database(path, {create: true}); db.exec(`PRAGMA journal_mode=${mode}; PRAGMA busy_timeout=0`);
  const store = new IndexStore(db, 31337, registry), writer = new Database(path);
  const healthy = JSON.stringify({block:'1', hash:cursorHash});
  try {
    assert.equal(store.cursor(), null);
    store.applyPage([], 1n, cursorHash as `0x${string}`);
    for (const fixture of cursorCases) {
      writer.query("UPDATE index_meta SET value=? WHERE key='cursor'").run(fixture.raw);
      if (fixture.block === undefined) {
        for (const route of ['projects','activity?projectId=0x'+'2'.repeat(64),'reviewer-history?reviewer='+registry]) {
          assert.throws(() => readIndexerResponse(store, new URL('http://localhost/api/indexer/'+route)), fixture.name+' '+route);
          assert.equal((db as Database & {inTransaction:boolean}).inTransaction, false);
        }
        assert.throws(() => store.applyPage([], 2n, cursorHash as `0x${string}`));
        let calls = 0;
        await assert.rejects(() => syncIndex(store, {head:async()=>{calls++;return 2n;},blockHash:async()=>{calls++;return cursorHash as `0x${string}`;},registryEvents:async()=>[],escrowEvents:async()=>[]},0n));
        assert.equal(calls, 0);
      } else assert.equal(store.cursor()?.block.toString(), fixture.block);
      assert.deepEqual(db.query("SELECT value FROM index_meta WHERE key='cursor'").get(), {value:fixture.raw});
      assert.equal(store.projectCount(), 0); assert.deepEqual(store.activity(), []);
      writer.query("UPDATE index_meta SET value=? WHERE key='cursor'").run(healthy);
      assert.equal(readIndexerResponse(store, new URL('http://localhost/api/indexer/projects')).status, 200);
    }
  } finally {writer.close(); db.close();}
});
