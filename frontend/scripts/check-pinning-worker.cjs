// Usage: node scripts/check-pinning-worker.cjs <temporary tooling root> <dry-run bundle>
// Wrangler/Miniflare stay outside the app dependency tree. No real credentials or network uploads.
const assert = require('node:assert/strict');
const {createRequire} = require('node:module');
const {resolve} = require('node:path');
const {readFileSync} = require('node:fs');
const {keccak256} = require('viem');
const [toolRoot, bundle] = process.argv.slice(2);
if (!toolRoot || !bundle) throw new Error('Provide tooling root and Wrangler dry-run worker.js path');
const {Miniflare} = createRequire(resolve(toolRoot, 'package.json'))('miniflare');
const config = readFileSync(resolve(__dirname, '../cloudflare/pinning/wrangler.toml'), 'utf8');
const compatibilityDate = config.match(/compatibility_date\s*=\s*"([^"]+)"/)[1];
assert(!config.includes('compatibility_flags'), 'Run without Node compatibility flags');
const metadata = JSON.stringify({version: 1, title: 'Runtime', description: 'Exact bytes ✓', milestones: [{criteria: 'Ship'}]});
const size = Buffer.byteLength(metadata);
const cid = `b${'a'.repeat(58)}`;
const bindings = {PINATA_JWT: 'test-only-worker-jwt', UPLOAD_ACCESS_TOKEN: 'test-only-access-token'.repeat(2), UPLOAD_ALLOWED_ORIGIN: 'https://trustlaunch.example'};
const mockScript = `let uploads = 0; export default {async fetch(request) {
  if (++uploads > 1) return new Response('unexpected duplicate upload', {status:409});
  if (request.url !== 'https://uploads.pinata.cloud/v3/files' || request.method !== 'POST'
    || request.headers.get('authorization') !== 'Bearer test-only-worker-jwt') return new Response('bad upstream request', {status:400});
  const form = await request.formData();
  const file = form.get('file');
  if (form.get('network') !== 'public' || file.type !== 'application/json'
    || await file.text() !== ${JSON.stringify(metadata)} || file.size !== ${size}) return new Response('bad multipart bytes', {status:400});
  return Response.json({data:{cid:${JSON.stringify(cid)}, id:'runtime-file', size:${size}, number_of_files:1}});
}};`;
const mf = new Miniflare({workers: [
  {name: 'pinning', modules: true, script: readFileSync(resolve(bundle), 'utf8'), compatibilityDate, bindings, outboundService: 'mock-pinata'},
  {name: 'mock-pinata', modules: true, script: mockScript, compatibilityDate, outboundService: {network: {deny: ['0.0.0.0/0', '::/0']}}},
]});
const request = (path = '/v1/pins', method = 'POST', body = metadata, extra = {}) => mf.dispatchFetch(`https://pins.example${path}`, {
  method, headers: {origin: bindings.UPLOAD_ALLOWED_ORIGIN, authorization: `Bearer ${bindings.UPLOAD_ACCESS_TOKEN}`,
    'content-type': 'application/json', ...extra}, ...(method === 'POST' ? {body} : {}),
});
(async () => {
  try {
    assert.equal((await request('/unknown')).status, 404);
    assert.equal((await request('/v1/pins', 'GET')).status, 405);
    const preflight = await request('/v1/pins', 'OPTIONS');
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), bindings.UPLOAD_ALLOWED_ORIGIN);
    assert.equal((await request('/v1/pins', 'POST', metadata, {authorization: ''})).status, 401);
    assert.equal((await request('/v1/pins', 'POST', metadata, {origin: 'https://evil.example'})).status, 403);
    assert.equal((await request('/v1/pins', 'POST', '{}')).status, 400);
    assert.equal((await request('/v1/pins', 'POST', 'x'.repeat(65537))).status, 413);
    const responses = await Promise.all([request(), request()]);
    for (const response of responses) {
      assert.equal(response.status, 201);
      const result = await response.json();
      assert.equal(result.uri, `ipfs://${cid}`);
      assert.equal(result.fileId, 'runtime-file');
      assert.equal(result.size, size);
      assert.equal(result.hash, keccak256(new Uint8Array(Buffer.from(metadata))));
      assert(!JSON.stringify(result).includes(bindings.PINATA_JWT));
    }
    for (let i = 0; i < 6; i++) assert.equal((await request()).status, 201);
    assert.equal((await request()).status, 429);
    console.log(`PASS: workerd ${compatibilityDate}, no nodejs_compat; routing/CORS/auth/body bounds, exact multipart upload, concurrent requests, retained rate window. No live upload/deploy.`);
  } finally { await mf.dispose(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
