import {isAddress, isHex, keccak256, toBytes, type Hex} from 'viem';
import type {RegistryConfig} from './config';
import type {RegistryProject} from './registryGateway';
import type {OnchainSnapshot} from './types';
import pin from './snapshotPin.json';
import pinV2 from './snapshotPinV2.json';
export interface HistoricalSnapshot {
  schemaVersion: 1; chainId: 11155111; registry: string; fundingToken: string;
  deploymentBlock: bigint; throughBlock: bigint; throughBlockHash: Hex; generatedAt: string;
  provenance: {kind: 'sepolia-rpc-replay'; generator: string; indexSchemaVersion: number; abiVersion: number;
    finality: 'finalized'; rpcProviders: string[]};
  projects: {record: RegistryProject; state: OnchainSnapshot; createdBlock: bigint}[];
  activity: {project_id: string; tx_hash: Hex; log_index: number; block_number: number; event_name: string; args_json: string}[];
  replay: {logs: unknown[]; blockHashes: Record<string, Hex>};
}
export function encodeSnapshot(value: unknown): string {
  return JSON.stringify(value, (_, item) => typeof item === 'bigint' ? {__bigint: item.toString()} : item);
}
export function decodeSnapshot(value: string): unknown {
  return JSON.parse(value, (_, item) => item && typeof item === 'object' && Object.keys(item).length === 1
    && typeof item.__bigint === 'string' && /^\d+$/.test(item.__bigint) ? BigInt(item.__bigint) : item);
}
export function snapshotDigest(bytes: string): Hex { return keccak256(toBytes(bytes)); }
/**
 * A well-formed snapshot of another Sepolia registry: it does not apply to this
 * registry, which is not a fault. On the load path the bytes already matched the
 * pinned digest, so the registry field cannot have been altered in transit.
 */
export class SnapshotNotApplicableError extends Error {
  readonly snapshotRegistry: string;
  constructor(snapshotRegistry: string, configuredRegistry: string) {
    super(`Historical snapshot identity invalid: snapshot is for registry ${snapshotRegistry}, not ${configuredRegistry}`);
    this.name = 'SnapshotNotApplicableError';
    this.snapshotRegistry = snapshotRegistry;
  }
}
export function isSnapshotNotApplicable(error: unknown): error is SnapshotNotApplicableError {
  return error instanceof SnapshotNotApplicableError;
}
export function validateSnapshot(value: unknown, config: RegistryConfig): HistoricalSnapshot {
  const s = value as HistoricalSnapshot;
  if (s && s.schemaVersion === 1 && s.chainId === 11155111 && typeof s.registry === 'string' && isAddress(s.registry)
    && s.registry.toLowerCase() !== config.registryAddress.toLowerCase()) throw new SnapshotNotApplicableError(s.registry, config.registryAddress);
  const hash = (v: unknown) => typeof v === 'string' && isHex(v, {strict: true}) && v.length === 66;
  if (!s || s.schemaVersion !== 1 || s.chainId !== 11155111 || s.chainId !== config.chainId
    || s.registry?.toLowerCase() !== config.registryAddress.toLowerCase()
    || s.fundingToken?.toLowerCase() !== config.mockUSDCAddress.toLowerCase()
    || s.deploymentBlock !== config.registryDeploymentBlock || typeof s.throughBlock !== 'bigint'
    || s.throughBlock < s.deploymentBlock || !hash(s.throughBlockHash)
    || !Number.isFinite(Date.parse(s.generatedAt)) || s.provenance?.kind !== 'sepolia-rpc-replay'
    || s.provenance.finality !== 'finalized' || s.provenance.indexSchemaVersion !== 1 || s.provenance.abiVersion !== 1
    || !Array.isArray(s.provenance.rpcProviders) || !s.provenance.rpcProviders.length
    || !Array.isArray(s.projects) || !Array.isArray(s.activity) || !Array.isArray(s.replay?.logs)
    || s.replay.blockHashes?.[s.throughBlock.toString()] !== s.throughBlockHash) throw new Error('Historical snapshot provenance/identity invalid');
  const ids = new Set<string>(); const escrows = new Set<string>();
  const fields = ['blockNumber', 'blockTimestamp', 'fundingGoal', 'fundingDeadline', 'reviewPeriod', 'retryPeriod',
    'currentMilestoneId', 'totalContributed', 'totalReleaseCredited', 'creatorWithdrawable', 'totalCreatorWithdrawn',
    'remainingRefundPool', 'totalRefunded', 'accountEthBalance', 'accountTokenBalance', 'accountAllowance', 'accountContribution'];
  for (const {record: r, state, createdBlock} of s.projects) {
    if (!r || !state || !hash(r.projectId) || !hash(r.slugHash) || !hash(r.metadataHash)
      || !isAddress(r.creator) || !isAddress(r.escrow) || typeof r.metadataURI !== 'string'
      || r.snapshotBlock !== s.throughBlock || typeof createdBlock !== 'bigint'
      || createdBlock < s.deploymentBlock || createdBlock > s.throughBlock
      || ids.has(r.projectId.toLowerCase()) || escrows.has(r.escrow.toLowerCase())
      || state.blockNumber !== s.throughBlock || !isAddress(state.reviewer)
      || state.creator?.toLowerCase() !== r.creator.toLowerCase()
      || state.fundingToken?.toLowerCase() !== s.fundingToken.toLowerCase()
      || !fields.every(f => typeof state[f as keyof OnchainSnapshot] === 'bigint')
      || !Number.isInteger(state.projectState) || state.projectState < 0 || state.projectState > 3
      || state.account !== undefined || !Array.isArray(state.milestones)
      || !state.milestones.every(m => ['allocation', 'submissionDeadline', 'reviewDeadline', 'retryDeadline']
        .every(f => typeof m[f as keyof typeof m] === 'bigint') && hash(m.criteriaHash) && hash(m.evidenceHash)
        && typeof m.evidenceURI === 'string' && Number.isInteger(m.state) && Number.isInteger(m.rejectionCount))) {
      throw new Error('Historical snapshot project/state invalid');
    }
    ids.add(r.projectId.toLowerCase()); escrows.add(r.escrow.toLowerCase());
  }
  const events = new Set<string>();
  for (const row of s.activity) {
    const key = `${row.tx_hash}:${row.log_index}`;
    if (!ids.has(row.project_id.toLowerCase()) || !hash(row.tx_hash) || !Number.isSafeInteger(row.log_index)
      || row.log_index < 0 || !Number.isSafeInteger(row.block_number)
      || BigInt(row.block_number) < s.deploymentBlock || BigInt(row.block_number) > s.throughBlock
      || typeof row.event_name !== 'string' || typeof row.args_json !== 'string' || events.has(key)) {
      throw new Error('Historical snapshot activity invalid');
    }
    JSON.parse(row.args_json); events.add(key);
  }
  return s;
}
/** One immutable, digest-pinned file per registry. A registry without its own file gets the v1 file, which then reports "not applicable". */
function snapshotSource(config: RegistryConfig) {
  return config.registryAddress.toLowerCase() === pinV2.registry.toLowerCase()
    ? {path: '/historical/sepolia-v2.json', digest: pinV2.digest} : {path: '/historical/sepolia-v1.json', digest: pin.digest};
}
const cached = new Map<string, Promise<HistoricalSnapshot>>();
export function loadHistoricalSnapshot(config: RegistryConfig, fetcher: typeof fetch = fetch): Promise<HistoricalSnapshot> {
  const {path, digest} = snapshotSource(config);
  const read = async () => {
    const response = await fetcher(path, {signal: AbortSignal.timeout(8_000), cache: 'no-cache'});
    if (!response.ok) throw new Error(`Historical snapshot HTTP ${response.status}`);
    const bytes = await response.text();
    if (snapshotDigest(bytes) !== digest) throw new Error('Historical snapshot integrity mismatch');
    return decodeSnapshot(bytes);
  };
  if (fetcher !== fetch) return read().then(value => validateSnapshot(value, config));
  let pending = cached.get(path);
  if (!pending) {
    // The raw value is kept: a registry the file does not belong to must not evict it for the one it does.
    pending = read() as Promise<HistoricalSnapshot>;
    cached.set(path, pending);
    pending.catch(() => {if (cached.get(path) === pending) cached.delete(path);});
  }
  return pending.then(value => validateSnapshot(value, config));
}
