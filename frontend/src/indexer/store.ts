import {Database} from 'bun:sqlite';
import {decodeEventLog, type Address, type Hex, type Log} from 'viem';
import {milestoneEscrowAbi} from '../blockchain/abi';
import {projectRegistryAbi} from '../blockchain/registry';

export const INDEX_SCHEMA_VERSION = 1;
export type ChainLog = Pick<Log, 'address' | 'blockNumber' | 'blockHash' | 'transactionHash' | 'logIndex' | 'topics' | 'data'>;

export class IndexStore {
  constructor(readonly db: Database, readonly chainId: number, readonly registry: Address) {
    db.exec(`CREATE TABLE IF NOT EXISTS index_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS projects (
        project_id TEXT PRIMARY KEY, creator TEXT NOT NULL, escrow TEXT NOT NULL UNIQUE,
        slug_hash TEXT NOT NULL, metadata_hash TEXT NOT NULL, metadata_uri TEXT NOT NULL,
        block_number INTEGER NOT NULL, tx_hash TEXT NOT NULL, log_index INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS activity (
        tx_hash TEXT NOT NULL, log_index INTEGER NOT NULL, project_id TEXT NOT NULL,
        block_number INTEGER NOT NULL, event_name TEXT NOT NULL, args_json TEXT NOT NULL,
        PRIMARY KEY (tx_hash, log_index)
      );`);
    const identity = `${INDEX_SCHEMA_VERSION}:${chainId}:${registry.toLowerCase()}`;
    const old = db.query('SELECT value FROM index_meta WHERE key = ?').get('identity') as {value: string} | null;
    if (old && old.value !== identity) throw new Error('Indexer database schema, chain, or Registry changed; replay into a new database.');
    db.query('INSERT OR IGNORE INTO index_meta(key, value) VALUES (?, ?)').run('identity', identity);
  }

  cursor(): {block: bigint; hash: Hex} | null {
    const row = this.db.query('SELECT value FROM index_meta WHERE key = ?').get('cursor') as {value: string} | null;
    if (!row) return null;
    const value = JSON.parse(row.value) as {block: string; hash: Hex};
    return {block: BigInt(value.block), hash: value.hash};
  }

  // One transaction makes a page atomic: a crash cannot advance the cursor past missing rows.
  applyPage(logs: ChainLog[], throughBlock: bigint, throughHash: Hex): void {
    const previous = this.cursor();
    if (previous && throughBlock < previous.block) throw new Error('Indexer cursor cannot move backward.');
    if (previous && throughBlock === previous.block && throughHash.toLowerCase() !== previous.hash.toLowerCase()) {
      throw new Error('Conflicting block hash at indexer cursor.');
    }
    this.db.transaction(() => {
      for (const log of logs) this.applyLog(log);
      this.db.query('INSERT OR REPLACE INTO index_meta(key, value) VALUES (?, ?)')
        .run('cursor', JSON.stringify({block: throughBlock.toString(), hash: throughHash}));
    })();
  }

  private applyLog(log: ChainLog): void {
    if (log.blockNumber === null || log.transactionHash === null || log.logIndex === null) throw new Error('Unmined log');
    if (log.address.toLowerCase() === this.registry.toLowerCase()) {
      const event = decodeEventLog({abi: projectRegistryAbi, topics: log.topics, data: log.data});
      if (event.eventName !== 'ProjectCreated') return;
      const {projectId, creator, escrow, slugHash, metadataHash, metadataURI} = event.args;
      const existing = this.db.query('SELECT * FROM projects WHERE project_id = ?').get(projectId.toLowerCase()) as Record<string, unknown> | null;
      if (existing) {
        if (existing.tx_hash !== log.transactionHash.toLowerCase() || existing.log_index !== log.logIndex
          || existing.escrow !== escrow.toLowerCase()) throw new Error('Conflicting ProjectCreated event');
        return;
      }
      this.db.query(`INSERT INTO projects VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
        projectId.toLowerCase(), creator.toLowerCase(), escrow.toLowerCase(), slugHash.toLowerCase(),
        metadataHash.toLowerCase(), metadataURI, Number(log.blockNumber), log.transactionHash.toLowerCase(), log.logIndex,
      );
      this.insertActivity(log, projectId, event.eventName, event.args);
      return;
    }
    const project = this.db.query('SELECT project_id FROM projects WHERE escrow = ?').get(log.address.toLowerCase()) as {project_id: string} | null;
    if (!project) return;
    const event = decodeEventLog({abi: milestoneEscrowAbi, topics: log.topics, data: log.data});
    this.insertActivity(log, project.project_id as Hex, event.eventName, event.args);
  }

  private insertActivity(log: ChainLog, projectId: Hex, eventName: string, args: unknown): void {
    this.db.query('INSERT OR IGNORE INTO activity VALUES (?, ?, ?, ?, ?, ?)').run(
      log.transactionHash!.toLowerCase(), log.logIndex!, projectId.toLowerCase(), Number(log.blockNumber),
      eventName, JSON.stringify(args, (_, value: unknown) => typeof value === 'bigint' ? value.toString() : value),
    );
  }

  projectCount(): number {
    return (this.db.query('SELECT COUNT(*) AS count FROM projects').get() as {count: number}).count;
  }

  projectPage(start: number, limit: number): unknown[] {
    return this.db.query('SELECT * FROM projects ORDER BY block_number, log_index LIMIT ? OFFSET ?').all(limit, start);
  }

  activityPage(projectId: Hex, start: number, limit: number): unknown[] {
    return this.db.query('SELECT * FROM activity WHERE project_id = ? ORDER BY block_number DESC, log_index DESC LIMIT ? OFFSET ?')
      .all(projectId.toLowerCase(), limit, start);
  }

  projects(): unknown[] { return this.db.query('SELECT * FROM projects ORDER BY block_number, log_index').all(); }
  activity(): unknown[] { return this.db.query('SELECT * FROM activity ORDER BY block_number, log_index').all(); }
}
