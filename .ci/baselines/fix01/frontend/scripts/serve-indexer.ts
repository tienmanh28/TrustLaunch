import {Database} from 'bun:sqlite';
import type {ReviewerHistoryIdentity} from '../src/blockchain/reviewerHistory';
import reviewerPin from '../src/blockchain/reviewerHistoryPin.json';
const reviewerEnabled = process.env.INDEX_REVIEWER_HISTORY === '1';
import {createServer} from 'node:http';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {isAddress, isHex, type Address, type Hex} from 'viem';
import {IndexStore, INDEX_SCHEMA_VERSION} from '../src/indexer/store';
import {loadMetadata, MAX_METADATA_BYTES, saveMetadata} from '../src/indexer/metadataStore';

const chainId = Number(process.env.INDEX_CHAIN_ID);
const registry = process.env.INDEX_REGISTRY_ADDRESS as Address | undefined;
const dbPath = process.env.INDEX_DB_PATH;
const port = Number(process.env.INDEX_API_PORT || '8787');
const metadataDir = process.env.METADATA_DIR;
if (!Number.isSafeInteger(chainId) || !registry || !isAddress(registry) || !dbPath
  || !Number.isSafeInteger(port) || port < 1 || port > 65535) {
  throw new Error('Set INDEX_CHAIN_ID, INDEX_REGISTRY_ADDRESS, INDEX_DB_PATH and optional INDEX_API_PORT.');
}
if (metadataDir && chainId !== 31337) throw new Error('Local metadata upload is allowed only for Anvil chain 31337.');
if (chainId === 11155111) {
  const path = resolve(import.meta.dirname, reviewerEnabled ? './r4-indexer.local.json' : '../../contracts/deployments/sepolia/registry-manifest.json');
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
const store = new IndexStore(db, chainId, registry, reviewerEnabled ? reviewerPin.identity as ReviewerHistoryIdentity : undefined);
const base = {schemaVersion: INDEX_SCHEMA_VERSION, chainId, registry: registry.toLowerCase()};
function pageNumber(value: string | null, fallback: number, max: number): number | null {
  if (value === null) return fallback;
  if (!/^\d+$/.test(value)) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) && n <= max ? n : null;
}
function json(res: import('node:http').ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'});
  res.end(JSON.stringify(body));
}
createServer((req, res) => {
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
    void (async () => {
      const chunks: Uint8Array[] = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_METADATA_BYTES) return json(res, 413, {error: 'Metadata too large'});
        chunks.push(chunk);
      }
      try {
        const hash = await saveMetadata(metadataDir, Buffer.concat(chunks));
        json(res, 201, {hash, path: `/api/metadata/${hash}.json`});
      } catch (cause) { json(res, 400, {error: cause instanceof Error ? cause.message : 'Invalid metadata'}); }
    })().catch(() => json(res, 500, {error: 'Metadata storage failed'}));
    return;
  }
  const metadataMatch = /^\/api\/metadata\/(0x[0-9a-fA-F]{64})\.json$/.exec(url.pathname);
  if (metadataMatch && req.method === 'GET') {
    if (!metadataDir) return json(res, 503, {error: 'Metadata store is not configured'});
    void loadMetadata(metadataDir, metadataMatch[1] as Hex).then(bytes => {
      res.writeHead(200, {'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=31536000, immutable'});
      res.end(bytes);
    }).catch(() => json(res, 404, {error: 'Metadata not found or hash mismatch'}));
    return;
  }
  if (req.method !== 'GET') return json(res, 405, {error: 'GET required'});
  const start = pageNumber(url.searchParams.get('start'), 0, Number.MAX_SAFE_INTEGER);
  const limit = pageNumber(url.searchParams.get('limit'), 20, 20);
  if (start === null || limit === null || limit < 1) return json(res, 400, {error: 'Invalid page'});
  const cursor = store.cursor();
  const common = {...base, indexedBlock: cursor?.block.toString() ?? null};
  if (url.pathname === '/api/indexer/reviewer-history') {
    const reviewer = url.searchParams.get('reviewer');
    if (!reviewer || !isAddress(reviewer)) return json(res,400,{error:'Invalid reviewer'});
    if (!store.reviewer) return json(res,503,{error:'Reviewer history not configured'});
    return json(res,200,{...common,indexedBlockHash:cursor?.hash??null,identity:store.reviewer.identity,reviewer:reviewer.toLowerCase(),total:store.reviewer.count(reviewer),history:store.reviewer.forAccount(reviewer,start,limit)});
  }
  if (url.pathname === '/api/indexer/projects') {
    return json(res, 200, {...common, total: store.projectCount(), projects: store.projectPage(start, limit)});
  }
  if (url.pathname === '/api/indexer/activity') {
    const projectId = url.searchParams.get('projectId');
    if (!projectId || !isHex(projectId, {strict: true}) || projectId.length !== 66) return json(res, 400, {error: 'Invalid project ID'});
    return json(res, 200, {...common, projectId: projectId.toLowerCase(), activity: store.activityPage(projectId as Hex, start, limit)});
  }
  return json(res, 404, {error: 'Not found'});
}).listen(port, '127.0.0.1', () => console.log(`Indexer API listening on 127.0.0.1:${port}`));
