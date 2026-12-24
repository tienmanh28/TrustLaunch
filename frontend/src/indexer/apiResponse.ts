import {isAddress, isHex, type Address, type Hex} from 'viem';
import {releaseInfo, reviewerTrust} from '../blockchain/releases';
import {IndexStore, INDEX_SCHEMA_VERSION} from './store';

export interface IndexerResponse {status: number; body: unknown}
const reply = (status: number, body: unknown): IndexerResponse => ({status, body});
function pageNumber(value: string | null, fallback: number, max: number): number | null {
  if (value === null) return fallback;
  if (!/^\d+$/.test(value)) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) && n <= max ? n : null;
}

// One deferred, read-only transaction per response. All rows are materialized
// before returning; JSON encoding and socket writes happen after COMMIT.
// This is an intra-response SQLite snapshot, not cross-request or chain finality.
export function readIndexerResponse(store: IndexStore, url: URL): IndexerResponse {
  const base = {schemaVersion: INDEX_SCHEMA_VERSION, chainId: store.chainId, registry: store.registry.toLowerCase()};
  try {
    return store.db.transaction(() => {
      const start = pageNumber(url.searchParams.get('start'), 0, Number.MAX_SAFE_INTEGER);
      const limit = pageNumber(url.searchParams.get('limit'), 20, 20);
      if (start === null || limit === null || limit < 1) return reply(400, {error: 'Invalid page'});
      const cursor = store.cursor();
      if (cursor && (cursor.block < 0n || typeof cursor.hash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(cursor.hash))) {
        throw new Error('Invalid stored indexer cursor');
      }
      const common = {...base, indexedBlock: cursor?.block.toString() ?? null};
      if (url.pathname === '/api/indexer/reviewer-history') {
        const reviewer = url.searchParams.get('reviewer');
        if (!reviewer || !isAddress(reviewer)) return reply(400,{error:'Invalid reviewer'});
        if (!store.reviewer) return reply(503,{error:'Reviewer history not configured'});
        return reply(200,{...common,indexedBlockHash:cursor?.hash??null,identity:store.reviewer.identity,reviewer:reviewer.toLowerCase(),total:store.reviewer.count(reviewer),history:store.reviewer.forAccount(reviewer,start,limit)});
      }
      if (url.pathname === '/api/indexer/projects') {
        // Same F8 rule as the website: both addresses must be TrustLaunch's pair, anything unread is 'unknown'.
        const stack = releaseInfo({chainId: store.chainId, registryAddress: store.registry});
        const projects = (store.projectPage(start, limit) as {reviewer: Address | null; enrollment_registry: Address | null}[]).map(row => ({...row,
          reviewer_trust: reviewerTrust(row.reviewer ? {reviewer: row.reviewer, enrollmentRegistry: row.enrollment_registry} : {}, stack)}));
        return reply(200, {...common, total: store.projectCount(), projects});
      }
      if (url.pathname === '/api/indexer/activity') {
        const projectId = url.searchParams.get('projectId');
        if (!projectId || !isHex(projectId, {strict: true}) || projectId.length !== 66) return reply(400, {error: 'Invalid project ID'});
        return reply(200, {...common, projectId: projectId.toLowerCase(), activity: store.activityPage(projectId as Hex, start, limit)});
      }
      return reply(404, {error: 'Not found'});
    })();
  } catch (cause) {
    const code = cause instanceof Error && 'code' in cause ? cause.code : undefined;
    if (typeof code === 'string' && /^SQLITE_(?:BUSY|LOCKED)(?:_|$)/.test(code)) {
      // No retry loop: the caller can retry this read; no indexer write is sent.
      return reply(503, {error: 'Indexer database is busy; retry the read request.'});
    }
    throw cause;
  }
}
