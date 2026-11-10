import {Database} from 'bun:sqlite';
import type {Address, Hex} from 'viem';
import {blockKey, decodeLog, hash, json, validateManifest, type Block, type GovLog, type Manifest} from './model';

export class GovernanceStore {
  readonly manifest: Manifest;
  constructor(readonly db: Database, manifest: Manifest) {
    this.manifest = validateManifest(manifest);
    if (db.query("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('index_meta','reviewer_meta')").get()) throw new Error('Use a separate governance database');
    db.exec(`CREATE TABLE IF NOT EXISTS gov_meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS gov_blocks(number TEXT PRIMARY KEY,hash TEXT NOT NULL,parent_hash TEXT NOT NULL,timestamp TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS gov_events(identity TEXT PRIMARY KEY,block TEXT NOT NULL,contract TEXT NOT NULL,tx_hash TEXT NOT NULL,
        tx_index INTEGER NOT NULL,log_index INTEGER NOT NULL,event_name TEXT NOT NULL,args_json TEXT NOT NULL,
        proposal_id TEXT,operation_id TEXT,raw_json TEXT NOT NULL,UNIQUE(block,log_index));
      CREATE TABLE IF NOT EXISTS gov_states(key TEXT PRIMARY KEY,body TEXT NOT NULL);
      CREATE UNIQUE INDEX IF NOT EXISTS gov_proposal_identity ON gov_events(contract,proposal_id) WHERE event_name='ProposalCreated';
      CREATE TABLE IF NOT EXISTS gov_orphans(identity TEXT NOT NULL,block_hash TEXT NOT NULL,raw_json TEXT NOT NULL,PRIMARY KEY(identity,block_hash));`);
    const identity = '1:' + json(this.manifest);
    const old = db.query('SELECT value FROM gov_meta WHERE key=?').get('identity') as {value: string}|null;
    if (old && old.value !== identity) throw new Error('Governance database identity mismatch');
    db.query('INSERT OR IGNORE INTO gov_meta VALUES (?,?)').run('identity', identity);
  }
  cursor(): Block | null {
    const r = this.db.query('SELECT * FROM gov_blocks ORDER BY number DESC LIMIT 1').get() as {number:string;hash:Hex;parent_hash:Hex;timestamp:string}|null;
    return r ? this.storedBlock(r) : null;
  }
  private storedBlock(r:{number:string;hash:Hex;parent_hash:Hex;timestamp:string}):Block {
    if(!hash(r.hash)||!hash(r.parent_hash)||r.number!==blockKey(BigInt(r.number))||!/^(0|[1-9][0-9]*)$/.test(r.timestamp))throw new Error('Corrupt governance cursor');
    return {number:BigInt(r.number),hash:r.hash,parentHash:r.parent_hash,timestamp:BigInt(r.timestamp)};
  }
  retained(): Block[] {
    return (this.db.query('SELECT * FROM gov_blocks ORDER BY number DESC').all() as {number:string;hash:Hex;parent_hash:Hex;timestamp:string}[])
      .map(r => this.storedBlock(r));
  }
  apply(blocks: Block[], logs: GovLog[]) {
    const cursor = this.cursor(); let previous = cursor;
    for (const b of blocks) {
      if (!hash(b.hash) || !hash(b.parentHash) || b.timestamp < 0n
        || previous && (b.number !== previous.number+1n || b.parentHash !== previous.hash)
        || !previous && b.number !== BigInt(this.manifest.deploymentBlock)) throw new Error('Noncanonical block page');
      previous = b;
    }
    if (!blocks.length) throw new Error('Empty page');
    const decoded = logs.map(log => {
      const b = blocks.find(x => x.number === log.blockNumber);
      if (!b || b.hash !== log.blockHash) throw new Error('Log/block mismatch');
      return {log, event:decodeLog(this.manifest,log)};
    });
    this.db.transaction(() => {
      for (const {log,event} of decoded) this.insert(log,event);
      for (const b of blocks) this.db.query('INSERT INTO gov_blocks VALUES (?,?,?,?)').run(blockKey(b.number),b.hash,b.parentHash,b.timestamp.toString());
      this.db.exec('DELETE FROM gov_states');
    })();
  }
  private insert(log: GovLog, e: ReturnType<typeof decodeLog>) {
    const identity = `${this.manifest.chainId}:${log.address.toLowerCase()}:${log.transactionHash!.toLowerCase()}:${log.logIndex}`;
    const raw = json(log);
    const old = this.db.query('SELECT raw_json FROM gov_events WHERE identity=?').get(identity) as {raw_json:string}|null;
    if (old) {if (old.raw_json !== raw) throw new Error('Conflicting duplicate event'); return;}
    this.db.query('INSERT INTO gov_events VALUES (?,?,?,?,?,?,?,?,?,?,?)').run(identity,blockKey(log.blockNumber!),log.address.toLowerCase(),log.transactionHash!.toLowerCase(),
      log.transactionIndex,log.logIndex,e.eventName,json(e.args),e.proposalId,e.operationId,raw);
  }
  replay(logs: GovLog[]) {
    this.db.transaction(() => {
      for (const log of logs) {
        const block = this.db.query('SELECT hash FROM gov_blocks WHERE number=?').get(blockKey(log.blockNumber!)) as {hash:string}|null;
        if (!block || block.hash !== log.blockHash) throw new Error('Replay is not in retained canonical history');
        this.insert(log,decodeLog(this.manifest,log));
      }
      this.db.exec('DELETE FROM gov_states');
    })();
  }
  rollback(ancestor: bigint | null) {
    this.db.transaction(() => {
      const where = ancestor === null ? '' : ' WHERE block > ?', params = ancestor === null ? [] : [blockKey(ancestor)];
      const rows = this.db.query('SELECT identity,raw_json FROM gov_events'+where).all(...params) as {identity:string;raw_json:string}[];
      for (const r of rows) this.db.query('INSERT OR IGNORE INTO gov_orphans VALUES (?,?,?)').run(r.identity,JSON.parse(r.raw_json).blockHash,r.raw_json);
      this.db.query('DELETE FROM gov_events'+where).run(...params);
      this.db.query('DELETE FROM gov_blocks'+(ancestor === null ? '' : ' WHERE number > ?')).run(...params);
      this.db.exec('DELETE FROM gov_states');
    })();
  }
  proposals() {
    return this.db.query("SELECT contract,proposal_id,args_json,tx_hash,block,log_index FROM gov_events WHERE event_name='ProposalCreated' ORDER BY block,tx_index,log_index").all() as
      {contract:Address;proposal_id:string;args_json:string;tx_hash:Hex;block:string;log_index:number}[];
  }
  events(offset=0,limit=100) {
    return (this.db.query('SELECT e.raw_json,e.event_name,e.args_json,e.proposal_id,e.operation_id,b.timestamp FROM gov_events e JOIN gov_blocks b ON e.block=b.number ORDER BY e.block,e.tx_index,e.log_index LIMIT ? OFFSET ?').all(limit,offset) as
      {raw_json:string;event_name:string;args_json:string;proposal_id:string|null;operation_id:Hex|null;timestamp:string}[])
      .map(r => ({...JSON.parse(r.raw_json),chainId:this.manifest.chainId,eventName:r.event_name,args:JSON.parse(r.args_json),proposalId:r.proposal_id,operationId:r.operation_id,timestamp:r.timestamp}));
  }
  saveStates(states: {key:string;body:unknown}[]) {
    this.db.transaction(() => {this.db.exec('DELETE FROM gov_states');for (const s of states) this.db.query('INSERT INTO gov_states VALUES (?,?)').run(s.key,json(s.body));})();
  }
  states() {return (this.db.query('SELECT body FROM gov_states ORDER BY key').all() as {body:string}[]).map(x=>JSON.parse(x.body));}
}
