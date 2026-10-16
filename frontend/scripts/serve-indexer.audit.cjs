const {spawn, execFileSync} = require('node:child_process');
const {mkdtempSync} = require('node:fs');
const {tmpdir} = require('node:os');
const {join} = require('node:path');
const net = require('node:net');
const assert = require('node:assert/strict');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
async function freePort() {
  const server = net.createServer();
  await new Promise((resolve, reject) => {server.once('error', reject); server.listen(0, '127.0.0.1', resolve);});
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}
(async () => {
  const folder = mkdtempSync(join(tmpdir(), 'trustlaunch-api-audit-')), db = join(folder, 'index.sqlite');
  execFileSync('bun', ['-e', `import {Database} from 'bun:sqlite';new Database(${JSON.stringify(db)},{create:true}).close();`], {timeout: 10000});
  const port = await freePort();
  const env = {...process.env, INDEX_CHAIN_ID:'31337', INDEX_REGISTRY_ADDRESS:'0x1111111111111111111111111111111111111111',
    INDEX_DB_PATH:db, INDEX_API_PORT:String(port), INDEX_REVIEWER_HISTORY:'0'};
  delete env.METADATA_DIR;
  const child = spawn('bun', ['scripts/serve-indexer.ts'], {cwd:join(__dirname, '..'), env, stdio:'pipe'});
  let logs = '', spawnError;
  child.stdout.on('data', bytes => logs += bytes);
  child.stderr.on('data', bytes => logs += bytes);
  child.on('error', error => spawnError = error);
  const exited = new Promise(resolve => child.once('exit', resolve));
  const request = (host, path='/api/indexer/projects', method='GET') => new Promise((resolve, reject) => {
    let data = '';
    const socket = net.connect({host:'127.0.0.1', port}, () => socket.write(`${method} ${path} HTTP/1.1\r\nHost: ${host}\r\nConnection: close\r\n\r\n`));
    socket.setTimeout(3000, () => socket.destroy(new Error('request timeout')));
    socket.on('data', bytes => data += bytes);
    socket.on('end', () => resolve(data));
    socket.on('error', reject);
  });
  const results = [];
  try {
    for (let i=0; i<250 && !logs.includes(`listening on 127.0.0.1:${port}`) && child.exitCode === null && !spawnError; i++) await delay(20);
    assert(!spawnError && child.exitCode === null && logs.includes(`listening on 127.0.0.1:${port}`), `API failed to start: ${spawnError || logs}`);
    for (const host of ['[', 'localhost:99999', 'user@localhost', 'localhost/path', 'localhost?x=1', 'localhost#fragment', 'local host', 'localhost\\path']) {
      const response = await request(host);
      assert.match(response, /^HTTP\/1\.1 400/, `Invalid Host ${host} must get 400`);
      results.push({host, status:400});
    }
    for (const host of ['localhost', '127.0.0.1:8787', '[::1]:8787']) {
      const response = await request(host);
      assert.match(response, /^HTTP\/1\.1 200/); assert(response.includes('"projects":[]'));
      results.push({host, status:200});
    }
    assert.match(await request('localhost', '/api/indexer/projects?limit=0'), /^HTTP\/1\.1 400/);
    assert.match(await request('localhost', '/api/indexer/projects', 'POST'), /^HTTP\/1\.1 405/);
    console.log(JSON.stringify({status:'PASS_LOCAL_API_HOST_RECOVERY', results, additionalRequests:2, network:'loopback only', database:folder, productionDataModified:false}));
  } catch (error) {
    console.error(JSON.stringify({status:'FAIL', error:error.message, childOutput:logs})); process.exitCode=1;
  } finally {
    child.kill('SIGTERM');
    await Promise.race([exited, delay(3000)]);
    if (child.exitCode === null && child.signalCode === null) {child.kill('SIGKILL'); await exited;}
  }
})().catch(error => {console.error(error.message); process.exitCode=1;});
