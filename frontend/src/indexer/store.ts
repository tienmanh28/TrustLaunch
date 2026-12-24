import {Database} from 'bun:sqlite';
import {ReviewerIndex} from './reviewerStore';
import type {ReviewerHistoryIdentity} from '../blockchain/reviewerHistory';
import {decodeEventLog, type Address, type Hex, type Log} from 'viem';
import {milestoneEscrowAbi} from '../blockchain/abi';
import {projectRegistryAbi} from '../blockchain/registry';
import {parseStoredCursor} from './storedCursor';

export const INDEX_SCHEMA_VERSION = 1;
export type ChainLog = Pick<Log, 'address' | 'blockNumber' | 'blockHash' | 'transactionHash' | 'logIndex' | 'topics' | 'data'> & {removed?: boolean};

/** `enrollmentRegistry: null` = the escrow bytecode has no such getter. */
export interface ReviewerBinding {reviewer: Address; enrollmentRegistry: Address | null}

export class IndexStore {
  readonly reviewer?: ReviewerIndex;
  constructor(readonly db: Database, readonly chainId: number, readonly registry: Address, reviewerIdentity?: ReviewerHistoryIdentity) {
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
      );
      CREATE TABLE IF NOT EXISTS project_reviewers (
        project_id TEXT PRIMARY KEY, reviewer TEXT NOT NULL, enrollment_registry TEXT
      );`);
    const identity = `${INDEX_SCHEMA_VERSION}:${chainId}:${registry.toLowerCase()}`;
    const old = db.query('SELECT value FROM index_meta WHERE key = ?').get('identity') as {value: string} | null;
    if (old && old.value !== identity) throw new Error('Indexer database schema, chain, or Registry changed; replay into a new database.');
    db.query('INSERT OR IGNORE INTO index_meta(key, value) VALUES (?, ?)').run('identity', identity);
    const reviewerMeta = db.query("SELECT name FROM sqlite_master WHERE type='table' AND name='reviewer_meta'").get();
    if (reviewerMeta && !reviewerIdentity) throw new Error('Reviewer-enabled database requires its deployment identity.');
    if (reviewerIdentity) {
      if (reviewerIdentity.chainId !== chainId || reviewerIdentity.registry.toLowerCase() !== registry.toLowerCase()) throw new Error('Reviewer namespace differs from Registry');
      if (!reviewerMeta && this.cursor()) throw new Error('Reviewer history requires full replay into a new database.');
      this.reviewer = new ReviewerIndex(db, reviewerIdentity);
    }
  }

  cursor(): {block: bigint; hash: Hex} | null {
    const row = this.db.query('SELECT value FROM index_meta WHERE key = ?').get('cursor') as {value: string} | null;
    if (!row) return null;
    return parseStoredCursor(row.value);
  }

  // One transaction makes a page atomic: a crash cannot advance the cursor past missing rows.
  applyPage(logs: ChainLog[], throughBlock: bigint, throughHash: Hex): void {
    const previous = this.cursor();
    if (previous && throughBlock < previous.block) throw new Error('Indexer cursor cannot move backward.');
    if (previous && throughBlock === previous.block && throughHash.toLowerCase() !== previous.hash.toLowerCase()) {
      throw new Error('Conflicting block hash at indexer cursor.');
    }
    if (logs.some(log => log.blockNumber === null || log.blockHash === null
      || log.blockNumber > throughBlock
      || previous && throughBlock > previous.block && log.blockNumber <= previous.block
      || log.blockNumber === throughBlock && log.blockHash.toLowerCase() !== throughHash.toLowerCase())) {
      throw new Error('Indexer page contains a log outside its cursor range or from a conflicting block.');
    }
    this.db.transaction(() => {
      for (const log of logs) {
        if (!this.reviewer || ![this.reviewer.identity.coordinator,this.reviewer.identity.staking].some(a=>a.toLowerCase()===log.address.toLowerCase())) this.applyLog(log);
      }
      this.reviewer?.apply(logs);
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
          || existing.block_number !== Number(log.blockNumber)
          || existing.creator !== creator.toLowerCase() || existing.escrow !== escrow.toLowerCase()
          || existing.slug_hash !== slugHash.toLowerCase() || existing.metadata_hash !== metadataHash.toLowerCase()
          || existing.metadata_uri !== metadataURI) throw new Error('Conflicting ProjectCreated event');
        this.insertActivity(log, projectId, event.eventName, event.args);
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
    const txHash = log.transactionHash!.toLowerCase();
    const logIndex = log.logIndex!;
    const row = {projectId: projectId.toLowerCase(), blockNumber: Number(log.blockNumber), eventName,
      argsJson: JSON.stringify(args, (_, value: unknown) => typeof value === 'bigint' ? value.toString() : value)};
    const existing = this.db.query('SELECT * FROM activity WHERE tx_hash = ? AND log_index = ?').get(txHash, logIndex) as Record<string, unknown> | null;
    if (existing) {
      if (existing.project_id !== row.projectId || existing.block_number !== row.blockNumber
        || existing.event_name !== row.eventName || existing.args_json !== row.argsJson) {
        throw new Error('Conflicting indexed activity event');
      }
      return;
    }
    this.db.query('INSERT INTO activity VALUES (?, ?, ?, ?, ?, ?)').run(
      txHash, logIndex, row.projectId, row.blockNumber, row.eventName, row.argsJson);
  }

  projectCount(): number {
    return (this.db.query('SELECT COUNT(*) AS count FROM projects').get() as {count: number}).count;
  }

  /** reviewer NULL = not read yet. reviewer set with enrollment_registry NULL = the escrow has no such getter. */
  projectPage(start: number, limit: number): unknown[] {
    return this.db.query(`SELECT p.*, r.reviewer AS reviewer, r.enrollment_registry AS enrollment_registry FROM projects p
      LEFT JOIN project_reviewers r ON r.project_id = p.project_id ORDER BY p.block_number, p.log_index LIMIT ? OFFSET ?`).all(limit, start);
  }

  projectsWithoutReviewer(): {projectId: Hex; escrow: Address}[] {
    return this.db.query(`SELECT project_id AS projectId, escrow FROM projects WHERE project_id NOT IN (SELECT project_id FROM project_reviewers)
      ORDER BY block_number, log_index`).all() as {projectId: Hex; escrow: Address}[];
  }

  /** Both addresses are immutable in the escrow, so one read per project is enough and the table can be added to an old database. */
  saveReviewer(projectId: Hex, binding: ReviewerBinding): void {
    const valid = (value: unknown) => typeof value === 'string' && /^0x[0-9a-fA-F]{40}$/.test(value);
    if (!valid(binding.reviewer) || binding.enrollmentRegistry !== null && !valid(binding.enrollmentRegistry)) throw new Error('Invalid reviewer binding from indexer source.');
    this.db.query('INSERT INTO project_reviewers VALUES (?, ?, ?)')
      .run(projectId.toLowerCase(), binding.reviewer.toLowerCase(), binding.enrollmentRegistry?.toLowerCase() ?? null);
  }

  activityPage(projectId: Hex, start: number, limit: number): unknown[] {
    return this.db.query('SELECT * FROM activity WHERE project_id = ? ORDER BY block_number DESC, log_index DESC LIMIT ? OFFSET ?')
      .all(projectId.toLowerCase(), limit, start);
  }

  projects(): unknown[] { return this.db.query('SELECT * FROM projects ORDER BY block_number, log_index').all(); }
  activity(): unknown[] { return this.db.query('SELECT * FROM activity ORDER BY block_number, log_index').all(); }
}
