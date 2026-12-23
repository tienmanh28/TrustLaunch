// Test-only dependency faults. The primary HTTP recovery suite runs WITHOUT this.
const {Database,constants:c}=require('bun:sqlite');
const {readFileSync,mkdtempSync,appendFileSync}=require('node:fs');
const {join}=require('node:path'),{tmpdir}=require('node:os');
const plain=new Database(':memory:');plain.exec('CREATE TABLE t(n);INSERT INTO t VALUES(1),(2)');
const stmt=plain.query('SELECT * FROM t'),iterator=stmt.iterate();iterator.next();let locked;
try{plain.exec('DROP TABLE t');}catch(e){locked=e;}finally{iterator.return();stmt.finalize();plain.close();}
const path=join(mkdtempSync(join(tmpdir(),'fix02b-native-lock-')),'db.sqlite'),flags=c.SQLITE_OPEN_READWRITE|c.SQLITE_OPEN_CREATE|c.SQLITE_OPEN_SHAREDCACHE;
const a=new Database(path,flags),b=new Database(path,flags);a.exec('CREATE TABLE t(n);INSERT INTO t VALUES(1);BEGIN IMMEDIATE;UPDATE t SET n=2');let shared;
try{b.query('SELECT * FROM t').get();}catch(e){shared=e;}finally{a.exec('ROLLBACK');a.close();b.close();}
const control=()=>JSON.parse(readFileSync(process.env.FIX02B_FAULT_FILE,'utf8'));
const original=Database.prototype.query;
Database.prototype.query=function(sql){const statement=original.call(this,sql);return new Proxy(statement,{get(target,key){const value=Reflect.get(target,key,target);if(typeof value!=='function')return value;return(...args)=>{
 const f=control(),matches=f.stage==='cursor'?sql.includes('index_meta')&&args[0]==='cursor':f.stage==='count'?sql.includes('COUNT('):f.stage==='page'?/FROM projects\b.*LIMIT \? OFFSET \?/s.test(sql):false;
 if(['get','all'].includes(String(key))&&matches)throw f.kind==='shared'?shared:locked;
 return value.apply(target,args);
};}});};
const {ServerResponse}=require('node:http'),end=ServerResponse.prototype.end,head=ServerResponse.prototype.writeHead;
ServerResponse.prototype.writeHead=function(...args){if(control().kind==='after-headers')appendFileSync(process.env.FIX02B_TRACE_FILE,JSON.stringify({event:'headers',status:args[0]})+'\n');return head.apply(this,args);};
ServerResponse.prototype.end=function(...args){if(control().kind==='after-headers'&&this.headersSent){appendFileSync(process.env.FIX02B_TRACE_FILE,JSON.stringify({event:'end-failure'})+'\n');throw new Error('test-only transport failure');}return end.apply(this,args);};
