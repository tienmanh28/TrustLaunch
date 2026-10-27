import {test} from 'bun:test';
import {EventEmitter} from 'node:events';
import assert from 'node:assert/strict';
import type {IncomingMessage, ServerResponse} from 'node:http';
import {Database} from 'bun:sqlite';
import {IndexStore} from './store';
import {readIndexerResponse} from './apiResponse';
import {sendJson, withRequestBoundary} from './httpBoundary';
const flush = () => new Promise<void>(resolve => setImmediate(resolve));
class Response extends EventEmitter {
  headersSent = false; writableEnded = false; destroyed = false;
  heads: number[] = []; raw?: string;
  writeHead(status: number) {assert(!this.headersSent); this.heads.push(status); this.headersSent = true;}
  end(raw: string) {this.raw = raw; this.writableEnded = true;}
  destroy() {this.destroyed = true;}
}
function context() {
  const req = new EventEmitter() as IncomingMessage, res = new Response();
  return {req, res, native: res as unknown as ServerResponse};
}
async function quiet(fn: () => Promise<void>) {
  const original = console.error, logs: unknown[][] = [];
  console.error = (...args) => {logs.push(args);};
  try {await fn(); assert(logs.every(args => args.length === 1 && args[0] === 'Indexer request failed'));}
  finally {console.error = original;}
}
for (const asyncFailure of [false, true]) test(`boundary catches ${asyncFailure ? 'Promise rejection' : 'synchronous throw'}`, () => quiet(async () => {
  const c = context();
  const handler = asyncFailure ? () => Promise.reject(new Error('secret cursor/path')) : () => {throw new Error('secret cursor/path');};
  withRequestBoundary(handler)(c.req, c.native); await flush();
  assert.deepEqual(c.res.heads, [500]); assert.deepEqual(JSON.parse(c.res.raw!), {error: 'Internal server error'});
}));
for (const body of [undefined, 1n, (() => {const a: any = {}; a.self = a; return a;})()]) test(`JSON encoding failure precedes success headers: ${typeof body}`, () => quiet(async () => {
  const c = context(); withRequestBoundary((_req, res) => sendJson(res, 200, body))(c.req, c.native); await flush();
  assert.deepEqual(c.res.heads, [500]); assert.equal(JSON.parse(c.res.raw!).error, 'Internal server error');
}));
for (const asyncFailure of [false, true]) test(`already-started response is aborted, no second headers (${asyncFailure})`, () => quiet(async () => {
  const c = context(); withRequestBoundary((_req, res) => {
    res.writeHead(200); if (asyncFailure) return Promise.reject(new Error('late failure')); throw new Error('late failure');
  })(c.req, c.native); await flush();
  assert.deepEqual(c.res.heads, [200]); assert(c.res.destroyed); assert.equal(c.res.raw, undefined);
}));
test('end failure after headers aborts instead of a second response', () => quiet(async () => {
  const c = context(); c.res.end = () => {throw new Error('socket write failed');};
  withRequestBoundary((_req, res) => sendJson(res, 200, {ok: true}))(c.req, c.native); await flush();
  assert.deepEqual(c.res.heads, [200]); assert(c.res.destroyed);
}));
test('request and response error events are contained once', () => quiet(async () => {
  const c = context(); withRequestBoundary(() => {})(c.req, c.native);
  c.req.emit('error', new Error('aborted')); c.res.emit('error', new Error('second failure')); await flush();
  assert.deepEqual(c.res.heads, [500]);
}));
test('error-response transport failure cannot escape the boundary', () => quiet(async () => {
  const c = context(); c.res.writeHead = () => {throw new Error('closed socket');};
  withRequestBoundary(() => {throw new Error('initial');})(c.req, c.native); await flush(); assert(c.res.destroyed);
}));
test('logging failure cannot escape the boundary', async () => {
  const c = context(), old = console.error; console.error = () => {throw new Error('logger failed');};
  try {withRequestBoundary(() => {throw new Error('initial');})(c.req, c.native); await flush(); assert.deepEqual(c.res.heads, [500]);}
  finally {console.error = old;}
});
test('valid synchronous and asynchronous responses keep their JSON/status', async () => {
  for (const asyncHandler of [false, true]) {
    const c = context(), reply = (_req: IncomingMessage, res: ServerResponse) => sendJson(res, 200, {total: 0, projects: []});
    withRequestBoundary(asyncHandler ? async (req, res) => reply(req, res) : reply)(c.req, c.native); await flush();
    assert.deepEqual(c.res.heads, [200]); assert.deepEqual(JSON.parse(c.res.raw!), {total: 0, projects: []});
  }
});
const registry = `0x${'1'.repeat(40)}` as const, hash = `0x${'2'.repeat(64)}` as const;
for (const value of ['{broken', '{"block":', '"unsupported"', '[]', '{}', '{"hash":"x"}', '{"block":"1"}', JSON.stringify({block: '-1', hash}), JSON.stringify({block: '1', hash: 'not-a-hash'})]) {
  test(`malformed stored cursor fails without a leaked transaction: ${value}`, () => quiet(async () => {
    const db = new Database(':memory:'), store = new IndexStore(db, 31337, registry);
    try {
      db.query('INSERT INTO index_meta(key,value) VALUES (?,?)').run('cursor', value);
      const c = context(); withRequestBoundary((_req, res) => {
        const r = readIndexerResponse(store, new URL('http://localhost/api/indexer/projects')); sendJson(res, r.status, r.body);
      })(c.req, c.native); await flush();
      assert.deepEqual(c.res.heads, [500]); assert.equal((db as Database & {readonly inTransaction: boolean}).inTransaction, false);
      db.query('UPDATE index_meta SET value=? WHERE key=?').run(JSON.stringify({block: '1', hash}), 'cursor');
      const r = readIndexerResponse(store, new URL('http://localhost/api/indexer/projects')) as any;
      assert.equal(r.status, 200); assert.equal(r.body.indexedBlock, '1');
      assert.equal((db as Database & {readonly inTransaction: boolean}).inTransaction, false);
    } finally {db.close();}
  }));
}
