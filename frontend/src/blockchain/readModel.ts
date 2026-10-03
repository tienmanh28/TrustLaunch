import {loadHistoricalSnapshot, type HistoricalSnapshot} from './historicalSnapshot';
import type {Address, Hex} from 'viem';
import type {RegistryConfig} from './config';
import type {RegistryGateway, RegistryProjectPage} from './registryGateway';

export interface IndexedProject {
  projectId: Hex;
  creator: Address;
  escrow: Address;
  metadataHash: Hex;
  metadataURI: string;
  blockNumber: number;
}
export interface IndexedActivity {
  txHash: Hex;
  logIndex: number;
  blockNumber: number;
  eventName: string;
  args: Record<string, unknown>;
}
export type DiscoveryResult = {
  page: RegistryProjectPage;
  projects: IndexedProject[];
  source: 'snapshot' | 'rpc';
  notice: string;
};

type Fetcher = typeof fetch;

export function historicalDiscovery(snapshot: HistoricalSnapshot, start: bigint): DiscoveryResult {
  const projects = snapshot.projects.slice(Number(start), Number(start + 20n));
  return {source: 'snapshot', page: {projectIds: projects.map(p => p.record.projectId),
    total: BigInt(snapshot.projects.length), snapshotBlock: snapshot.throughBlock},
    projects: projects.map(({record, createdBlock}) => ({...record, blockNumber: Number(createdBlock)})),
    notice: `Historical indexed snapshot through block ${snapshot.throughBlock}. Live Sepolia unavailable; newer projects may be missing.`};
}

export {boundedMap} from './readBatch';

// Registry count/IDs are always live. A snapshot cannot hide post-snapshot creations.
// No polling, no browser log replay, and no runtime indexer API.
export async function discoverProjects(gateway: RegistryGateway, start: bigint, fetcher: Fetcher = fetch): Promise<DiscoveryResult> {
  if (start < 0n || start > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Trang dự án không hợp lệ.');
  const historical = loadHistoricalSnapshot(gateway.config, fetcher).catch(() => undefined);
  try {
    const page = await gateway.listProjectIds(start);
    return {page, projects: [], source: 'rpc', notice: 'Live from Sepolia'};
  } catch (rpcError) {
    const snapshot = await historical;
    if (snapshot) return historicalDiscovery(snapshot, start);
    throw rpcError;
  }
}

export async function indexedActivity(config: RegistryConfig, projectId: Hex, fetcher: Fetcher = fetch): Promise<{items: IndexedActivity[]; indexedBlock: bigint; afterSnapshot: boolean}> {
  const snapshot = await loadHistoricalSnapshot(config, fetcher);
  const afterSnapshot = !snapshot.projects.some(p => p.record.projectId.toLowerCase() === projectId.toLowerCase());
  const items = snapshot.activity.filter(row => row.project_id.toLowerCase() === projectId.toLowerCase())
    .sort((a,b) => b.block_number - a.block_number || b.log_index - a.log_index).slice(0, 20)
    .map(row => ({txHash: row.tx_hash, logIndex: row.log_index, blockNumber: row.block_number,
      eventName: row.event_name, args: JSON.parse(row.args_json)}));
  return {items, indexedBlock: snapshot.throughBlock, afterSnapshot};
}
