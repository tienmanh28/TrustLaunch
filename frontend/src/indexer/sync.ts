import {decodeEventLog, type Address, type Hex} from 'viem';
import {projectRegistryAbi} from '../blockchain/registry';
import {IndexStore, type ChainLog} from './store';

export interface IndexSource {
  head(): Promise<bigint>;
  blockHash(block: bigint): Promise<Hex>;
  registryEvents(from: bigint, to: bigint): Promise<ChainLog[]>;
  escrowEvents(addresses: Address[], from: bigint, to: bigint): Promise<ChainLog[]>;
}

export async function syncIndex(store: IndexStore, source: IndexSource, deploymentBlock: bigint): Promise<{head: bigint; indexedBlock: bigint | null}> {
  const cursor = store.cursor();
  if (cursor && (await source.blockHash(cursor.block)).toLowerCase() !== cursor.hash.toLowerCase()) {
    throw new Error('Reorg detected at indexer cursor; replay into a new database.');
  }
  const head = await source.head();
  let next = cursor ? cursor.block + 1n : deploymentBlock;
  while (next <= head) {
    const end = next + 499n < head ? next + 499n : head;
    const created = await source.registryEvents(next, end);
    const known = new Set((store.projects() as {escrow: Address}[]).map(project => project.escrow.toLowerCase()));
    for (const log of created) {
      const event = decodeEventLog({abi: projectRegistryAbi, topics: log.topics, data: log.data});
      if (event.eventName !== 'ProjectCreated') throw new Error('Unexpected Registry event in ProjectCreated query.');
      known.add(event.args.escrow.toLowerCase());
    }
    const escrowLogs = known.size ? await source.escrowEvents([...known] as Address[], next, end) : [];
    const logs = [...created, ...escrowLogs].sort((a, b) =>
      a.blockNumber! < b.blockNumber! ? -1 : a.blockNumber! > b.blockNumber! ? 1 : a.logIndex! - b.logIndex!);
    const hashes = new Map<string, Hex>();
    for (const log of logs) {
      if (log.blockNumber === null || log.blockHash === null) throw new Error('Unmined log in indexer page.');
      const key = log.blockNumber.toString();
      if (!hashes.has(key)) hashes.set(key, await source.blockHash(log.blockNumber));
      if (hashes.get(key)!.toLowerCase() !== log.blockHash.toLowerCase()) {
        throw new Error('Reorg or inconsistent RPC logs inside indexer page.');
      }
    }
    const endHash = await source.blockHash(end);
    store.applyPage(logs, end, endHash);
    next = end + 1n;
  }
  return {head, indexedBlock: store.cursor()?.block ?? null};
}
