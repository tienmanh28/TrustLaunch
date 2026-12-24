import {Database} from 'bun:sqlite';
import type {ReviewerHistoryIdentity} from '../src/blockchain/reviewerHistory';
import reviewerPin from '../src/blockchain/reviewerHistoryPin.json';
const reviewerEnabled = process.env.INDEX_REVIEWER_HISTORY === '1';
import {createServer} from 'node:http';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {isAddress, type Address, type Hex} from 'viem';
import {v2Deployment} from '../src/blockchain/deployments';
import {IndexStore} from '../src/indexer/store';
import {sendJson as json, withRequestBoundary} from '../src/indexer/httpBoundary';
import {readIndexerResponse} from '../src/indexer/apiResponse';
import {loadMetadata, MAX_METADATA_BYTES, MetadataValidationError, saveMetadata} from '../src/indexer/metadataStore';

async function main(): Promise<void> {
const chainId = Number(process.env.INDEX_CHAIN_ID);
const registry = process.env.INDEX_REGISTRY_ADDRESS as Address | undefined;
const dbPath = process.env.INDEX_DB_PATH;
const portInput = process.env.INDEX_API_PORT || '8787';
const port = Number(portInput);
const metadataDir = process.env.METADATA_DIR;
if (!Number.isSafeInteger(chainId) || !registry || !isAddress(registry) || !dbPath
  || !/^\d+$/.test(portInput) || !Number.isSafeInteger(port) || port < 1 || port > 65535) {
  throw new Error('Set INDEX_CHAIN_ID, INDEX_REGISTRY_ADDRESS, INDEX_DB_PATH and optional INDEX_API_PORT.');
}
if (reviewerEnabled && (chainId !== reviewerPin.identity.chainId
  || registry.toLowerCase() !== reviewerPin.identity.registry.toLowerCase())) {
  throw new Error('Reviewer API requires the pinned active deployment.');
}
if (metadataDir && chainId !== 31337) throw new Error('Local metadata upload is allowed only for Anvil chain 31337.');
const v2 = v2Deployment(chainId);
if (chainId === 11155111 && registry.toLowerCase() !== v2?.registry.toLowerCase()) {
  const path = resolve(import.meta.dirname, reviewerEnabled ? '../src/blockchain/phase3Deployment.json' : '../../contracts/deployments/sepolia/registry-manifest.json');
  if (!existsSync(path)) throw new Error('Verified Sepolia Registry manifest is missing; do not serve guessed indexer data.');
  const manifest = JSON.parse(readFileSync(path, 'utf8')) as {
    schemaVersion: number; network: string; chainId: number; registry: {address: Address};
  };
  if (manifest.schemaVersion !== 1 || manifest.network !== 'sepolia' || manifest.chainId !== chainId
    || !isAddress(manifest.registry?.address ?? '') || manifest.registry.address.toLowerCase() !== registry.toLowerCase()) {
    throw new Error('Sepolia API config differs from verified Registry manifest.');
  }
}
if (!existsSync(dbPath)) throw new Error('Indexer database does not exist; run reindex:registry first.');
const db = new Database(dbPath);
let store: IndexStore;
try {store = new IndexStore(db, chainId, registry, reviewerEnabled ? reviewerPin.identity as ReviewerHistoryIdentity : undefined);}
catch (cause) {db.close(); throw cause;}
const server = createServer(withRequestBoundary(async (req, res) => {
  if (!req.url) return json(res, 400, {error: 'Missing URL'});
  let url: URL;
  try {
    const host = req.headers.host || 'localhost';
    // Host is an authority, not a URL. WHATWG parsing alone normalizes spaces,
    // credentials and path delimiters instead of rejecting all malformed Hosts.
    if (/[\s\\/?#@]/.test(host)) throw new Error('Invalid Host authority');
    const origin = new URL(`http://${host}`);
    if (!origin.hostname) throw new Error('Missing hostname');
    url = new URL(req.url, origin);
  }
  catch {return json(res, 400, {error: 'Invalid URL or Host'});}
  if (url.pathname === '/api/metadata' && req.method === 'POST') {
    if (!metadataDir) return json(res, 503, {error: 'Metadata store is not configured'});
    if (req.headers['content-type'] !== 'application/json') return json(res, 415, {error: 'JSON required'});
    const chunks: Uint8Array[] = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_METADATA_BYTES) return json(res, 413, {error: 'Metadata too large'});
      chunks.push(chunk);
    }
    let hash: Hex;
    try {hash = await saveMetadata(metadataDir, Buffer.concat(chunks));}
    catch (cause) {
      if (!(cause instanceof MetadataValidationError)) throw cause;
      return json(res, 400, {error: cause.message});
    }
    return json(res, 201, {hash, path: `/api/metadata/${hash}.json`});
  }

  const metadataMatch = /^\/api\/metadata\/(0x[0-9a-fA-F]{64})\.json$/.exec(url.pathname);
  if (metadataMatch && req.method === 'GET') {
    if (!metadataDir) return json(res, 503, {error: 'Metadata store is not configured'});
    let bytes: Uint8Array;
    try {bytes = await loadMetadata(metadataDir, metadataMatch[1] as Hex);}
    catch (cause) {
      if (!(cause instanceof Error) || !('code' in cause && cause.code === 'ENOENT')
        && cause.message !== 'Stored metadata hash mismatch') throw cause;
      return json(res, 404, {error: 'Metadata not found or hash mismatch'});
    }
    res.writeHead(200, {'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=31536000, immutable'});
    res.end(bytes);
    return;
  }
  if (req.method !== 'GET') return json(res, 405, {error: 'GET required'});
  const response = readIndexerResponse(store, url);
  return json(res, response.status, response.body);
})).listen(port, '127.0.0.1', () => console.log(`Indexer API listening on 127.0.0.1:${port}`));

server.once('error', () => {
  console.error('Indexer API could not listen; verify local binding and database configuration.');
  db.close();
  process.exitCode = 1;
});

// Stop accepting requests and release the connection after active requests finish.
process.once('SIGTERM', () => server.close(() => db.close()));

}
void main().catch(() => {
  // Startup failures must not print environment values or raw native errors.
  console.error('Indexer API startup failed; verify configuration and database identity.');
  process.exitCode = 1;
});
