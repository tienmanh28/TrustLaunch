// Review-only fault/notification preload. No protected source is edited.
const {readFileSync,appendFileSync}=require('node:fs'),http=require('node:http'),{Database,constants}=require('bun:sqlite');
const stringify=JSON.stringify,mode=()=>JSON.parse(readFileSync(process.env.REVIEW_CONTROL,'utf8')).mode;
const trace=event=>appendFileSync(process.env.REVIEW_TRACE,stringify(event)+'\n');
JSON.stringify=function(value,...args){if(['error-serializer','logger-and-serializer'].includes(mode())&&value?.error==='Internal server error'){trace({event:'serializer-failed'});throw new TypeError('REVIEW_SECRET_SERIALIZER');}return stringify(value,...args);};
const log=console.error;console.error=function(...args){if(['logger-throws','logger-and-serializer'].includes(mode())){trace({event:'logger-failed'});throw new Error('REVIEW_SECRET_LOGGER');}return log.apply(this,args);};
const head=http.ServerResponse.prototype.writeHead,end=http.ServerResponse.prototype.end;
http.ServerResponse.prototype.writeHead=function(status,...args){if(mode()==='error-writeHead'&&status===500){trace({event:'error-header-failed'});throw new Error('REVIEW_SECRET_HEADER');}const r=head.call(this,status,...args);trace({event:'headers-committed',status});return r;};
http.ServerResponse.prototype.end=function(...args){if(mode()==='after-headers'){trace({event:'transport-end-failed',headersSent:this.headersSent});throw new Error('REVIEW_SECRET_TRANSPORT');}return end.apply(this,args);};
const memory=new Database(':memory:');memory.exec('CREATE TABLE lock_fixture(n);INSERT INTO lock_fixture VALUES(1),(2)');const st=memory.query('SELECT * FROM lock_fixture'),it=st.iterate();it.next();let locked;
try{memory.exec('DROP TABLE lock_fixture');}catch(e){locked=e;}finally{it.return();st.finalize();memory.close();}
const sharedPath=require('node:path').join(require('node:path').dirname(process.env.REVIEW_CONTROL),'shared-lock.sqlite');
const flags=constants.SQLITE_OPEN_READWRITE|constants.SQLITE_OPEN_CREATE|constants.SQLITE_OPEN_SHAREDCACHE;
const wa=new Database(sharedPath,flags),rb=new Database(sharedPath,flags);wa.exec('CREATE TABLE native_lock(n);INSERT INTO native_lock VALUES(1);BEGIN IMMEDIATE;UPDATE native_lock SET n=2');let shared;
try{rb.query('SELECT * FROM native_lock').get();}catch(e){shared=e;}finally{wa.exec('ROLLBACK');wa.close();rb.close();}
const query=Database.prototype.query;
Database.prototype.query=function(sql){const statement=query.call(this,sql);return new Proxy(statement,{get(target,key){const fn=Reflect.get(target,key,target);if(typeof fn!=='function')return fn;return(...args)=>{const m=mode();if(m==='locked-shared'&&sql.includes('index_meta')&&args[0]==='cursor'){trace({event:'native-extended-lock',code:shared.code,errno:shared.errno});throw shared;}if(['get','all'].includes(String(key))&&(m==='locked-cursor'&&sql.includes('index_meta')&&args[0]==='cursor'||m==='locked-count'&&sql.includes('COUNT(')||m==='locked-page'&&sql.includes('SELECT * FROM projects')))throw locked;return fn.apply(target,args);};}});};
const iterator=http.IncomingMessage.prototype[Symbol.asyncIterator];
http.IncomingMessage.prototype[Symbol.asyncIterator]=function(...args){const m=mode(),original=iterator.apply(this,args);if(!['abort-upload','active-shutdown','iterator-reject'].includes(m))return original;if(m==='abort-upload')this.once('close',()=>process.stdout.write('REVIEW_REQUEST_CLOSED\n'));let observed=false;return{
 [Symbol.asyncIterator](){return this;},
 async next(...params){if(m==='iterator-reject'){trace({event:'iterator-rejected'});throw new Error('REVIEW_SECRET_ITERATOR');}try{const value=await original.next(...params);if(!value.done&&!observed){observed=true;process.stdout.write('REVIEW_BODY_READ\n');}return value;}catch(e){process.stdout.write('REVIEW_STREAM_ERROR\n');throw e;}},
 return(...params){return original.return(...params);},throw(...params){return original.throw(...params);}
};};
process.on('SIGTERM',()=>{process.stdout.write('REVIEW_SIGTERM_SEEN\n');});
