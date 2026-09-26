import {isAddress, isHex, type Address, type Hex} from 'viem';
import {milestoneEscrowAbi} from './abi';
import type {RegistryConfig} from './config';
import {projectRegistryAbi} from './registry';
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
  source: 'indexer' | 'indexer-unverified' | 'rpc';
  notice: string;
};

type Fetcher = typeof fetch;
const timeout = 4000;
const knownEvents = new Set<string>([...projectRegistryAbi, ...milestoneEscrowAbi]
  .filter(item => item.type === 'event').map(item => item.name));
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Indexer response không hợp lệ.');
  return value as Record<string, unknown>;
}
function nonnegative(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
function identity(value: Record<string, unknown>, config: RegistryConfig): bigint {
  if (value.schemaVersion !== 1 || value.chainId !== config.chainId
    || typeof value.registry !== 'string' || value.registry.toLowerCase() !== config.registryAddress.toLowerCase()) {
    throw new Error('Indexer không khớp chain hoặc Registry.');
  }
  if (typeof value.indexedBlock !== 'string' || !/^\d+$/.test(value.indexedBlock)) throw new Error('Indexer chưa có block đồng bộ.');
  return BigInt(value.indexedBlock);
}
async function getJson(path: string, fetcher: Fetcher): Promise<Record<string, unknown>> {
  const response = await fetcher(path, {signal: AbortSignal.timeout(timeout)});
  if (!response.ok) throw new Error(`Indexer API HTTP ${response.status}`);
  return object(await response.json());
}
function projectRow(value: unknown, indexedBlock: bigint, deploymentBlock: bigint): IndexedProject {
  const row = object(value);
  if (typeof row.project_id !== 'string' || !isHex(row.project_id, {strict: true}) || row.project_id.length !== 66
    || typeof row.creator !== 'string' || !isAddress(row.creator)
    || typeof row.escrow !== 'string' || !isAddress(row.escrow)
    || typeof row.metadata_hash !== 'string' || !isHex(row.metadata_hash, {strict: true}) || row.metadata_hash.length !== 66
    || typeof row.metadata_uri !== 'string' || !nonnegative(row.block_number)
    || BigInt(row.block_number as number) < deploymentBlock
    || BigInt(row.block_number as number) > indexedBlock) throw new Error('Indexer project row không hợp lệ.');
  return {projectId: row.project_id, creator: row.creator, escrow: row.escrow,
    metadataHash: row.metadata_hash, metadataURI: row.metadata_uri, blockNumber: row.block_number};
}

export async function discoverProjects(gateway: RegistryGateway, start: bigint, fetcher: Fetcher = fetch): Promise<DiscoveryResult> {
  if (start < 0n || start > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Trang dự án không hợp lệ.');
  let indexed: {projects: IndexedProject[]; total: bigint; indexedBlock: bigint} | undefined;
  let indexerError = '';
  try {
    const payload = await getJson(`/api/indexer/projects?start=${start}&limit=20`, fetcher);
    const indexedBlock = identity(payload, gateway.config);
    if (!nonnegative(payload.total) || !Array.isArray(payload.projects) || payload.projects.length > 20) throw new Error('Indexer page không hợp lệ.');
    const projects = payload.projects.map(row => projectRow(row, indexedBlock, gateway.config.registryDeploymentBlock));
    if (new Set(projects.map(project => project.projectId.toLowerCase())).size !== projects.length) throw new Error('Indexer trả project ID trùng.');
    indexed = {projects, total: BigInt(payload.total), indexedBlock};
  } catch (cause) { indexerError = cause instanceof Error ? cause.message : String(cause); }

  try {
    const page = await gateway.listProjectIds(start);
    if (indexed && indexed.total === page.total && indexed.indexedBlock <= page.snapshotBlock
      && indexed.projects.length === page.projectIds.length
      && indexed.projects.every((project, index) => project.projectId.toLowerCase() === page.projectIds[index].toLowerCase())) {
      const records = await Promise.all(page.projectIds.map(id => gateway.readProject(id)));
      if (records.every((record, index) => record.creator.toLowerCase() === indexed.projects[index].creator.toLowerCase()
        && record.escrow.toLowerCase() === indexed.projects[index].escrow.toLowerCase()
        && record.metadataHash.toLowerCase() === indexed.projects[index].metadataHash.toLowerCase()
        && record.metadataURI === indexed.projects[index].metadataURI)) {
        return {page, projects: indexed.projects, source: 'indexer', notice: ''};
      }
    }
    return {page, projects: [], source: 'rpc', notice: indexed
      ? 'Indexer đang đồng bộ hoặc khác Registry; danh sách tạm đọc trực tiếp từ Registry.'
      : `Indexer không khả dụng (${indexerError}); danh sách đọc trực tiếp từ Registry.`};
  } catch (rpcError) {
    if (indexed) return {page: {projectIds: indexed.projects.map(project => project.projectId), total: indexed.total,
      snapshotBlock: indexed.indexedBlock}, projects: indexed.projects, source: 'indexer-unverified',
      notice: 'RPC đang lỗi. Danh sách indexer chỉ để khám phá; mở chi tiết cần xác minh lại từ chain.'};
    throw rpcError;
  }
}

export async function indexedActivity(config: RegistryConfig, projectId: Hex, fetcher: Fetcher = fetch): Promise<{items: IndexedActivity[]; indexedBlock: bigint}> {
  const payload = await getJson(`/api/indexer/activity?projectId=${projectId}&start=0&limit=20`, fetcher);
  const indexedBlock = identity(payload, config);
  if (payload.projectId !== projectId.toLowerCase() || !Array.isArray(payload.activity) || payload.activity.length > 20) {
    throw new Error('Indexer activity không khớp project.');
  }
  const items = payload.activity.map(value => {
    const row = object(value);
    if (typeof row.tx_hash !== 'string' || !isHex(row.tx_hash, {strict: true}) || row.tx_hash.length !== 66
      || !nonnegative(row.log_index) || !nonnegative(row.block_number)
      || BigInt(row.block_number as number) < config.registryDeploymentBlock
      || BigInt(row.block_number as number) > indexedBlock
      || typeof row.event_name !== 'string' || !knownEvents.has(row.event_name)
      || typeof row.args_json !== 'string') throw new Error('Indexer activity row không hợp lệ.');
    return {txHash: row.tx_hash, logIndex: row.log_index, blockNumber: row.block_number,
      eventName: row.event_name, args: object(JSON.parse(row.args_json))};
  });
  if (new Set(items.map(item => `${item.txHash.toLowerCase()}:${item.logIndex}`)).size !== items.length) {
    throw new Error('Indexer activity trùng transaction/log index.');
  }
  return {items, indexedBlock};
}
