import type {Database} from 'bun:sqlite';
import {historyNamespace, projectReviewerHistory, type ReviewerHistoryEntry, type ReviewerHistoryIdentity, type ReviewerHistoryLog} from '../blockchain/reviewerHistory';
import type {Address} from 'viem';
import type {ChainLog} from './store';

/** Shares the Registry indexer's database/page transaction and fork checks. */
export class ReviewerIndex {
  constructor(readonly db: Database, readonly identity: ReviewerHistoryIdentity) {
    db.exec(`CREATE TABLE IF NOT EXISTS reviewer_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS reviewer_logs (event_id TEXT PRIMARY KEY, payload TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS reviewer_history (event_id TEXT PRIMARY KEY, reviewer TEXT, beneficiary TEXT, project_id TEXT, block_number INTEGER NOT NULL, log_index INTEGER NOT NULL, payload TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS reviewer_history_account ON reviewer_history(reviewer,block_number,log_index);`);
    const key=historyNamespace(identity);
    const old=db.query('SELECT value FROM reviewer_meta WHERE key = ?').get('identity') as {value:string}|null;
    if(old && old.value!==key)throw new Error('Reviewer deployment/policy changed; replay into a new database.');
    db.query('INSERT OR IGNORE INTO reviewer_meta VALUES (?, ?)').run('identity',key);
  }
  apply(logs: ChainLog[]): void {
    for(const l of logs) {
      if(![this.identity.coordinator,this.identity.staking].some(a=>a.toLowerCase()===l.address.toLowerCase()))continue;
      if(l.blockNumber===null||l.blockHash===null||l.transactionHash===null||l.logIndex===null)throw new Error('Unmined reviewer log');
      const payload:ReviewerHistoryLog={address:l.address.toLowerCase() as Address,blockNumber:l.blockNumber.toString(),blockHash:l.blockHash.toLowerCase() as `0x${string}`,
        transactionHash:l.transactionHash.toLowerCase() as `0x${string}`,logIndex:l.logIndex,topics:[...l.topics].map(t=>t.toLowerCase() as `0x${string}`),data:l.data.toLowerCase() as `0x${string}`};
      const id=`${this.identity.chainId}:${payload.transactionHash}:${payload.logIndex}`,bytes=JSON.stringify(payload);
      const old=this.db.query('SELECT payload FROM reviewer_logs WHERE event_id = ?').get(id) as {payload:string}|null;
      if(old && old.payload!==bytes)throw new Error('Conflicting reviewer replay');
      this.db.query('INSERT OR IGNORE INTO reviewer_logs VALUES (?, ?)').run(id,bytes);
    }
    const entries=projectReviewerHistory(this.identity,this.logs());
    // Reconstruct materialization from canonical raw events, including same-tx forward joins.
    this.db.exec('DELETE FROM reviewer_history');
    const insert=this.db.query('INSERT INTO reviewer_history VALUES (?, ?, ?, ?, ?, ?, ?)');
    for(const e of entries)insert.run(e.id,e.reviewer?.toLowerCase()??null,e.beneficiary?.toLowerCase()??null,e.projectId?.toLowerCase()??null,Number(e.blockNumber),e.logIndex,JSON.stringify(e));
  }
  logs():ReviewerHistoryLog[] {return (this.db.query('SELECT payload FROM reviewer_logs ORDER BY event_id').all() as {payload:string}[]).map(r=>JSON.parse(r.payload));}
  entries():ReviewerHistoryEntry[] {return (this.db.query('SELECT payload FROM reviewer_history ORDER BY block_number,log_index').all() as {payload:string}[]).map(r=>JSON.parse(r.payload));}
  forAccount(account:Address,start=0,limit=20):ReviewerHistoryEntry[] {
    if(!Number.isSafeInteger(start)||start<0||!Number.isInteger(limit)||limit<1||limit>20)throw new Error('Invalid reviewer history page');
    return (this.db.query('SELECT payload FROM reviewer_history WHERE reviewer = ? OR (reviewer IS NULL AND beneficiary = ?) ORDER BY block_number,log_index LIMIT ? OFFSET ?').all(account.toLowerCase(),account.toLowerCase(),limit,start) as {payload:string}[]).map(r=>JSON.parse(r.payload));
  }
  /** Transactionally fixes materialized corruption from retained canonical raw logs. */
  rebuild():void {this.db.transaction(()=>this.apply([]))();}
  count(account:Address):number {
    // Match forAccount's ownership predicate without deserializing all payloads.
    return (this.db.query('SELECT COUNT(*) AS count FROM reviewer_history WHERE reviewer = ? OR (reviewer IS NULL AND beneficiary = ?)').get(account.toLowerCase(),account.toLowerCase()) as {count:number}).count;
  }
}
