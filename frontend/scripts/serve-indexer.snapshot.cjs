// Local-only integration test. Separate API process and SQLite writer connection.
// Startup uses stdout acknowledgement; lock/read phases use awaited request batches.
const {Database} = require('bun:sqlite');
const {spawn} = require('node:child_process');
const {mkdtempSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const net = require('node:net');
const assert = require('node:assert/strict');
const {encodeAbiParameters, encodeEventTopics, parseAbiItem} = require('viem');
const registry = '0x'+'1'.repeat(40), creator = '0x'+'2'.repeat(40);
const digest = n => '0x'+n.toString(16).padStart(64, '0');
const event = parseAbiItem('event ProjectCreated(bytes32 indexed projectId, address indexed creator, address indexed escrow, bytes32 slugHash, bytes32 metadataHash, string metadataURI)');
function project(n) {
  return {address: registry, blockNumber: BigInt(n), blockHash: digest(n), transactionHash: digest(100+n), logIndex: 0,
    topics: encodeEventTopics({abi: [event], eventName: 'ProjectCreated', args: {projectId: digest(n), creator, escrow: '0x'+(100+n).toString(16).padStart(40,'0')}}),
    data: encodeAbiParameters([{type:'bytes32'},{type:'bytes32'},{type:'string'}],[digest(n),digest(n),'https://example.test/p.json'])};
}
async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => {server.once('error', reject); server.listen(0, '127.0.0.1', resolve);});
  const port = server.address().port; await new Promise(resolve => server.close(resolve)); return port;
}
async function run(mode) {
  const folder = mkdtempSync(join(tmpdir(), 'trustlaunch-snapshot-http-')), path = join(folder, 'index.sqlite');
  const db = new Database(path, {create: true}); db.exec(`PRAGMA journal_mode=${mode}; PRAGMA busy_timeout=0`);
  const store = new IndexStore(db, 31337, registry); store.applyPage([project(1)], 1n, digest(1));
  const port = await freePort();
  const env = {...process.env, INDEX_CHAIN_ID:'31337', INDEX_REGISTRY_ADDRESS: registry, INDEX_DB_PATH:path, INDEX_API_PORT:String(port), INDEX_REVIEWER_HISTORY:'0'};
  delete env.METADATA_DIR;
  const child = spawn('bun', ['scripts/serve-indexer.ts'], {cwd: join(__dirname, '..'), env, stdio: 'pipe'});
  let logs = '';
  const exited = new Promise(resolve => child.once('exit', resolve));
  const ready = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('API startup timeout: '+logs)), 10000);
    child.once('error', reject); child.once('exit', code => {clearTimeout(timer); reject(new Error('API exited: '+code+' '+logs));});
    child.stderr.on('data', bytes => logs += bytes);
    child.stdout.on('data', bytes => {logs += bytes; if (logs.includes(`listening on 127.0.0.1:${port}`)) {clearTimeout(timer); resolve();}});
  });
  let locked = false, requests = 0;
  const read = async (route = '/api/indexer/projects') => {
    const r = await fetch(`http://127.0.0.1:${port}${route}`, {signal: AbortSignal.timeout(5000)}); requests++;
    assert.equal(r.headers.get('cache-control'), 'no-store'); return {status:r.status, body:await r.json()};
  };
  const check = r => {
    assert.equal(r.status, 200); const n = Number(r.body.indexedBlock);
    assert.equal(r.body.total, n); assert.equal(r.body.projects.length, n);
    assert(r.body.projects.every(row => row.block_number <= n));
  };
  try {
    await ready;
    check(await read());
    db.exec('BEGIN EXCLUSIVE'); locked = true;
    db.query('UPDATE index_meta SET value=? WHERE key=?').run(JSON.stringify({block:'999',hash:digest(999)}),'cursor');
    for (const r of await Promise.all(Array.from({length:12}, () => read()))) {
      if (mode === 'DELETE') assert.deepEqual(r, {status:503,body:{error:'Indexer database is busy; retry the read request.'}});
      else {check(r); assert.equal(r.body.indexedBlock,'1');}
    }
    db.exec('ROLLBACK'); locked = false;
    store.applyPage([project(2)], 2n, digest(2));
    for (const r of await Promise.all(Array.from({length:12}, () => read()))) {check(r); assert.equal(r.body.indexedBlock,'2');}
    // Readers race a real external commit; either committed snapshot is allowed.
    const pending = Promise.all(Array.from({length:12}, () => read()));
    let writerBusy = false;
    try {store.applyPage([project(3)], 3n, digest(3));}
    catch (error) {if (mode !== 'DELETE' || error.code !== 'SQLITE_BUSY') throw error; writerBusy = true;}
    for (const r of await pending) {
      // A DELETE writer can temporarily deny new readers during commit.
      if (r.status === 503) {assert.equal(mode, 'DELETE'); continue;}
      check(r); assert(['2','3'].includes(r.body.indexedBlock));
    }
    if (writerBusy) {
      assert.equal(store.cursor().block, 2n); assert.equal(store.projectCount(), 2);
      // Explicit test barrier: all reads have finished. Retry the rolled-back
      // page once, as the existing watch loop does on its next iteration.
      store.applyPage([project(3)], 3n, digest(3));
    }
    check(await read());
    assert.equal((await read('/api/indexer/projects?start=3')).body.projects.length, 0);
    assert.equal((await read('/api/indexer/projects?limit=0')).status, 400);
    check(await read());
    return {mode, requests, result:'PASS', database:path, processRecoveredAfterLock:true, writerBusyDuringRace:writerBusy, productionPerformanceClaim:false};
  } finally {
    if (locked) db.exec('ROLLBACK');
    child.kill('SIGTERM'); await exited; db.close();
  }
}
// These modules load their texts first, so they are imported, not required.
let IndexStore;
(async () => {({IndexStore} = await import('../src/indexer/store.ts'));const results = []; for (const mode of ['DELETE','WAL']) results.push(await run(mode)); console.log(JSON.stringify({network:'loopback only', results}, null, 2));})().catch(error => {console.error(error); process.exitCode=1;});
