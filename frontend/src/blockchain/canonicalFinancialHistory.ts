import {decodeEventLog, isHex, keccak256, toBytes, type Address, type Hex} from 'viem';
import {milestoneEscrowAbi} from './abi';
import {coordinatorAbi} from './coordinatorAbi';
import {v2Deployment} from './deployments';
import {readReviewerHistory, type ReviewerHistoryRead} from './reviewerHistoryGateway';
import {projectReviewerHistory, validateReviewerHistorySnapshot, type ReviewerHistoryEntry, type ReviewerHistoryIdentity, type ReviewerHistoryLog, type ReviewerHistorySnapshot} from './reviewerHistory';
import type {ReviewerGateway} from './reviewerGateway';

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const MAX_LOGS = 20_000;
export const SCAN_WINDOW = 2000n, MAX_SCAN_CALLS = 100;
const OVER_CALL_LIMIT = 'Lịch sử vượt giới hạn đọc; chưa thể xác minh toàn bộ phạm vi.';
/** There is nothing to show here, and nothing failed: the project is not enrolled yet, or the range is longer than a browser may read. */
export class HistoryUnavailable extends Error {}
/** Bounded, canonical raw replay. A failed/partial range never becomes an empty successful history. */
export async function scanCanonicalHistory(gateway: ReviewerGateway, addresses: Address[], from: bigint, through: bigint, signal: AbortSignal): Promise<ReviewerHistoryLog[]> {
  const logs: ReviewerHistoryLog[] = [], hashes = new Map<string, Hex>();
  let window = SCAN_WINDOW, calls = 0;
  signal.throwIfAborted();
  // The window never grows, so a range needing more than MAX_SCAN_CALLS windows is
  // certain to hit the limit below. Fail now instead of sending requests that cannot succeed.
  if (from <= through && (through - from) / SCAN_WINDOW + 1n > BigInt(MAX_SCAN_CALLS)) throw new HistoryUnavailable(OVER_CALL_LIMIT);
  while (from <= through) {
    signal.throwIfAborted();
    if (++calls > MAX_SCAN_CALLS) throw new HistoryUnavailable(OVER_CALL_LIMIT);
    const to = from + window - 1n < through ? from + window - 1n : through;
    let page;
    try {page = await gateway.publicClient.getLogs({address: addresses, fromBlock: from, toBlock: to});}
    catch (error) {signal.throwIfAborted(); if (window === 1n) throw error; window /= 2n; continue;}
    signal.throwIfAborted();
    for (const log of page) {
      if (log.removed || log.blockNumber === null || !log.blockHash || !log.transactionHash || log.logIndex === null
        || log.blockNumber < from || log.blockNumber > to || !addresses.some(a => same(a, log.address))) throw new Error('Sự kiện không thuộc phạm vi canonical.');
      const key = String(log.blockNumber);
      let canonical = hashes.get(key);
      if (!canonical) {
        signal.throwIfAborted();
        const block = await gateway.publicClient.getBlock({blockNumber: log.blockNumber});
        if (!block.hash) throw new Error('Không xác minh được block lịch sử.');
        canonical = block.hash; hashes.set(key, canonical);
      }
      if (!same(canonical, log.blockHash)) throw new Error('Sự kiện lịch sử thuộc fork khác.');
      logs.push({address: log.address, blockNumber: key, blockHash: log.blockHash, transactionHash: log.transactionHash,
        logIndex: log.logIndex, topics: log.topics, data: log.data});
      if (logs.length > MAX_LOGS) throw new Error('Lịch sử vượt giới hạn sự kiện.');
    }
    from = to + 1n;
  }
  signal.throwIfAborted();
  return logs;
}

/** v2 needs no published snapshot: it is young enough to be read from its first block, and every address comes from the manifest. */
type HistoryStart = Pick<ReviewerHistorySnapshot, 'identity' | 'logs' | 'blockHashes'> & {from: bigint};
async function deploymentStart(gateway: ReviewerGateway, signal: AbortSignal): Promise<HistoryStart | null> {
  const c = gateway.config, v2 = v2Deployment(c.chainId);
  if (!v2 || c.coordinatorDeploymentBlock !== v2.coordinatorBlock
    || !([[c.registryAddress, v2.registry], [c.coordinatorAddress, v2.coordinator], [c.stakingAddress, v2.staking], [c.mockUSDCAddress, v2.fundingToken]] as const).every(([a, b]) => same(a, b))) return null;
  const read = (functionName: 'policyHash' | 'REWARD_PER_REVIEW') => gateway.publicClient.readContract({address: c.coordinatorAddress, abi: coordinatorAbi, functionName});
  const [chain, policyHash, reward] = await Promise.all([gateway.publicClient.getChainId(), read('policyHash'), read('REWARD_PER_REVIEW')]);
  signal.throwIfAborted();
  if (chain !== c.chainId) throw new Error('Lịch sử không khớp chain canonical.');
  const identity: ReviewerHistoryIdentity = {chainId: c.chainId, registry: v2.registry, coordinator: v2.coordinator, staking: v2.staking, token: v2.fundingToken,
    deploymentBlock: String(v2.coordinatorBlock), policyHash: policyHash as Hex, rewardPerReview: String(reward)};
  return {identity, logs: [], blockHashes: {}, from: v2.coordinatorBlock};
}

/** Keep invitation discovery's prefix reader unchanged; financial presentation needs the finalized tail too. */
export async function readCanonicalReviewerHistory(gateway: ReviewerGateway, signal: AbortSignal): Promise<ReviewerHistoryRead> {
  const pinned = async (): Promise<HistoryStart> => {const {snapshot} = await readReviewerHistory(gateway, signal); return {...snapshot, from: BigInt(snapshot.throughBlock) + 1n};};
  const start: HistoryStart = (await deploymentStart(gateway, signal)) ?? await pinned();
  const finalized = await gateway.publicClient.getBlock({blockTag: 'finalized'});
  if (finalized.number === null || !finalized.hash || finalized.number < start.from - 1n) throw new Error('Mốc finalized không hợp lệ.');
  const tail = await scanCanonicalHistory(gateway, [gateway.config.coordinatorAddress, gateway.config.stakingAddress], start.from, finalized.number, signal);
  const snapshot = validateReviewerHistorySnapshot({schemaVersion: 1, identity: start.identity, finality: 'finalized', throughBlock: String(finalized.number), throughBlockHash: finalized.hash,
    logs: [...start.logs, ...tail], blockHashes: {...start.blockHashes, ...Object.fromEntries(tail.map(l => [l.blockNumber, l.blockHash])), [String(finalized.number)]: finalized.hash}}, start.identity);
  const cutoff = await gateway.publicClient.getBlock({blockNumber: finalized.number});
  signal.throwIfAborted();
  if (!cutoff.hash || !same(cutoff.hash, finalized.hash)) throw new Error('Mốc lịch sử đã thay đổi; đọc lại.');
  // Validation replays strict joins, economic transitions, provenance and deduplication.
  return {snapshot, entries: projectReviewerHistory(snapshot.identity, snapshot.logs)};
}

export function projectFinancialHistory(history: ReviewerHistoryRead, projectId: Hex, escrow: Address, logs: ReviewerHistoryLog[]): ReviewerHistoryEntry[] {
  const enrolled = history.entries.find(e => e.event === 'ProjectRegistered' && e.projectId && same(e.projectId, projectId));
  if (!enrolled) throw new HistoryUnavailable(`Lịch sử mới đọc tới block ${history.snapshot.throughBlock}. Lúc đó dự án chưa đăng ký hệ thống reviewer, nên chưa có gì để hiển thị ở đây. Trạng thái hiện tại xem ở phần trên.`);
  if (!enrolled.escrow || !same(enrolled.escrow, escrow)) throw new Error('Không có liên kết escrow/dự án đã xác minh.');
  const rows = new Map(history.entries.filter(e => e.projectId && same(e.projectId, projectId)).map(e => [e.id, e]));
  const seen = new Map<string, string>(), positions = new Map(history.entries.map(e => [`${e.blockNumber}:${e.logIndex}`, e.id]));
  const blockHashes = new Map(history.entries.map(e => [e.blockNumber, e.blockHash.toLowerCase()]));
  for (const log of logs) {
    if (!same(log.address, escrow) || !/^\d+$/.test(log.blockNumber) || BigInt(log.blockNumber) > BigInt(history.snapshot.throughBlock)
      || !Number.isSafeInteger(log.logIndex) || log.logIndex < 0
      || ![log.blockHash, log.transactionHash, ...log.topics].every(h => isHex(h, {strict: true}) && h.length === 66)) throw new Error('Invalid escrow history provenance');
    const id = `${history.snapshot.identity.chainId}:${log.transactionHash.toLowerCase()}:${log.logIndex}`;
    if (blockHashes.has(log.blockNumber) && blockHashes.get(log.blockNumber) !== log.blockHash.toLowerCase()) throw new Error('Conflicting escrow block hash');
    blockHashes.set(log.blockNumber, log.blockHash.toLowerCase());
    const raw = JSON.stringify({...log, address: log.address.toLowerCase(), transactionHash: log.transactionHash.toLowerCase(), blockHash: log.blockHash.toLowerCase(), topics: log.topics.map(t => t.toLowerCase()), data: log.data.toLowerCase()});
    if (seen.has(id)) {if (seen.get(id) !== raw) throw new Error('Conflicting escrow replay'); continue;}
    if (rows.has(id)) throw new Error('Conflicting financial event emitter');
    const position = `${log.blockNumber}:${log.logIndex}`;
    if (positions.has(position) && positions.get(position) !== id) throw new Error('Conflicting escrow position');
    seen.set(id, raw); positions.set(position, id);
    const known = milestoneEscrowAbi.filter(a => a.type === 'event').some(a => same(keccak256(toBytes(`${a.name}(${a.inputs.map(i => i.type).join(',')})`)), log.topics[0] ?? ''));
    if (!known) continue;
    const decoded = decodeEventLog({abi: milestoneEscrowAbi, topics: log.topics as [Hex, ...Hex[]], data: log.data, strict: true});
    const a = decoded.args as Record<string, unknown>;
    const amount = a.receivedAmount ?? a.releaseCredit ?? a.amount ?? a.refundPool;
    rows.set(id, {id, event: decoded.eventName, category: decoded.eventName, scope: 'project', projectId, escrow,
      beneficiary: (a.contributor ?? a.creator) as Address | undefined, milestone: a.milestoneId !== undefined ? String(a.milestoneId) : undefined,
      amount: amount !== undefined ? String(amount) : undefined, token: history.snapshot.identity.token, decimals: 6, direction: 'none',
      chainId: history.snapshot.identity.chainId, contract: log.address, blockNumber: log.blockNumber,
      blockHash: log.blockHash, transactionHash: log.transactionHash, logIndex: log.logIndex});
  }
  return [...rows.values()].sort((a, b) => BigInt(a.blockNumber) < BigInt(b.blockNumber) ? -1 : BigInt(a.blockNumber) > BigInt(b.blockNumber) ? 1 : a.logIndex - b.logIndex);
}

export async function readProjectFinancialHistory(gateway: ReviewerGateway, projectId: Hex, escrow: Address, signal: AbortSignal): Promise<ReviewerHistoryRead> {
  const history = await readCanonicalReviewerHistory(gateway, signal);
  const through = BigInt(history.snapshot.throughBlock);
  const logs = await scanCanonicalHistory(gateway, [escrow], gateway.config.registryDeploymentBlock, through, signal);
  const cutoff = await gateway.publicClient.getBlock({blockNumber: through});
  signal.throwIfAborted();
  if (!cutoff.hash || !same(cutoff.hash, history.snapshot.throughBlockHash)) throw new Error('Mốc lịch sử đã thay đổi; đọc lại.');
  return {...history, entries: projectFinancialHistory(history, projectId, escrow, logs)};
}
