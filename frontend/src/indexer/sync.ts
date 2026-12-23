import {decodeEventLog, type Address, type Hex} from 'viem';
import {projectRegistryAbi} from '../blockchain/registry';
import {IndexStore, type ChainLog, type ReviewerBinding} from './store';

/**
 * Requires complete log responses from one coherent canonical chain view and a
 * single writer per database. Hash checks detect observed reorgs; they do not
 * prove log completeness against stale, ABA-fork or dishonest RPC responses.
 * The source chooses latest vs finalized; syncIndex does not add finality.
 */
export interface IndexSource {
  head(): Promise<bigint>;
  blockHash(block: bigint): Promise<Hex>;
  registryEvents(from: bigint, to: bigint): Promise<ChainLog[]>;
  escrowEvents(addresses: Address[], from: bigint, to: bigint): Promise<ChainLog[]>;
  reviewerEvents?(from: bigint, to: bigint): Promise<ChainLog[]>;
  /** F8: reviewer and enrollmentRegistry of one escrow. Without it the API reports the reviewer as unknown. */
  reviewerBinding?(escrow: Address): Promise<ReviewerBinding>;
}

export async function syncIndex(store: IndexStore, source: IndexSource, deploymentBlock: bigint): Promise<{head: bigint; indexedBlock: bigint | null}> {
  const blockHash = async (block: bigint): Promise<Hex> => {
    const hash = await source.blockHash(block);
    if (typeof hash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(hash)) throw new Error('Indexer source returned an invalid block hash.');
    return hash;
  };
  const cursor = store.cursor();
  if (cursor && (await blockHash(cursor.block)).toLowerCase() !== cursor.hash.toLowerCase()) {
    throw new Error('Reorg detected at indexer cursor; replay into a new database.');
  }
  const head = await source.head();
  let next = cursor ? cursor.block + 1n : deploymentBlock;
  while (next <= head) {
    const end = next + 499n < head ? next + 499n : head;
    // Pin the page before querying logs, including pages with zero events.
    // A post-query-only anchor can accept an empty response from the old fork.
    const endHash = await blockHash(end);
    const validate = (page: ChainLog[], addresses: readonly string[]) => {
      if (page.some(log => log.removed || typeof log.blockNumber !== 'bigint'
        || log.blockNumber < next || log.blockNumber > end
        || typeof log.blockHash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(log.blockHash)
        || typeof log.transactionHash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(log.transactionHash)
        || log.logIndex === null || !Number.isSafeInteger(log.logIndex) || log.logIndex < 0
        || !addresses.some(address => address.toLowerCase() === log.address.toLowerCase()))) {
        throw new Error('Indexer source contains an unmined, removed, foreign or out-of-range log.');
      }
    };
    const created = await source.registryEvents(next, end);
    validate(created, [store.registry]);
    const known = new Set((store.projects() as {escrow: Address}[]).map(project => project.escrow.toLowerCase()));
    for (const log of created) {
      const event = decodeEventLog({abi: projectRegistryAbi, topics: log.topics, data: log.data});
      if (event.eventName !== 'ProjectCreated') throw new Error('Unexpected Registry event in ProjectCreated query.');
      known.add(event.args.escrow.toLowerCase());
    }
    const escrowLogs = known.size ? await source.escrowEvents([...known] as Address[], next, end) : [];
    validate(escrowLogs, [...known]);
    if (store.reviewer && !source.reviewerEvents) throw new Error('Reviewer-enabled indexer requires reviewer event source');
    const reviewerLogs = store.reviewer ? await source.reviewerEvents!(next, end) : [];
    if (store.reviewer && reviewerLogs.some(l => ![store.reviewer!.identity.coordinator, store.reviewer!.identity.staking].some(a => a.toLowerCase() === l.address.toLowerCase()))) throw new Error('Foreign reviewer source address');
    if (store.reviewer) validate(reviewerLogs, [store.reviewer.identity.coordinator,store.reviewer.identity.staking]);
    const logs = [...created, ...escrowLogs, ...reviewerLogs].sort((a, b) =>
      a.blockNumber! < b.blockNumber! ? -1 : a.blockNumber! > b.blockNumber! ? 1 : a.logIndex! - b.logIndex!);
    const hashes = new Map<string, Hex>();
    for (const log of logs) {
      if (log.blockNumber === null || log.blockHash === null) throw new Error('Unmined log in indexer page.');
      const key = log.blockNumber.toString();
      if (!hashes.has(key)) hashes.set(key, await blockHash(log.blockNumber));
      if (hashes.get(key)!.toLowerCase() !== log.blockHash.toLowerCase()) {
        throw new Error('Reorg or inconsistent RPC logs inside indexer page.');
      }
    }
    // Reads can span a reorg. Recheck the retained cursor and every observed
    // event block before atomically advancing; any mismatch requires replay.
    const previous = store.cursor();
    if (previous && (await blockHash(previous.block)).toLowerCase() !== previous.hash.toLowerCase()) {
      throw new Error('Reorg detected while reading indexer page; replay into a new database.');
    }
    for (const [number, hash] of hashes) {
      if ((await blockHash(BigInt(number))).toLowerCase() !== hash.toLowerCase()) {
        throw new Error('Reorg detected before indexer page commit.');
      }
    }
    if ((await blockHash(end)).toLowerCase() !== endHash.toLowerCase()) throw new Error('Indexer end block changed before page commit.');
    store.applyPage(logs, end, endHash);
    next = end + 1n;
  }
  // After the event pages: a failed read leaves the row missing ('unknown' in the API) and the next sync retries it.
  if (source.reviewerBinding) for (const {projectId, escrow} of store.projectsWithoutReviewer()) store.saveReviewer(projectId, await source.reviewerBinding(escrow));
  return {head, indexedBlock: store.cursor()?.block ?? null};
}
