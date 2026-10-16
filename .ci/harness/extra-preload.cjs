// Review-only native transaction failure + request timeout notification.
const {Database}=require('bun:sqlite'),{readFileSync,appendFileSync}=require('node:fs'),http=require('node:http');
const control=()=>JSON.parse(readFileSync(process.env.REVIEW_CONTROL,'utf8')).mode;
const emit=x=>appendFileSync(process.env.REVIEW_TRACE,JSON.stringify(x)+'\n');
const query=Database.prototype.query;
let activeDb;
Database.prototype.query=function(sql){activeDb=this;const statement=query.call(this,sql),db=this;return new Proxy(statement,{get(target,key){const value=Reflect.get(target,key,target);if(typeof value!=='function')return value;return(...args)=>{const result=value.apply(target,args);if(control()==='rollback-at-page'&&key==='all'&&sql.includes('SELECT * FROM projects')){db.exec('ROLLBACK');emit({event:'native-rollback',inTransaction:db.inTransaction});}return result;};}});};
const writeHead=http.ServerResponse.prototype.writeHead;
http.ServerResponse.prototype.writeHead=function(status,...args){emit({event:'headers',status,inTransaction:activeDb?.inTransaction});return writeHead.call(this,status,...args);};
const create=http.createServer;
http.createServer=function(...args){const index=typeof args[0]==='function'?0:1,handler=args[index];args[index]=function(req,res){
 req.on('close',()=>{if(['server-idle-timeout','client-timeout'].includes(control())){emit({event:'request-closed'});process.stdout.write('EXTRA_REQUEST_CLOSED:'+control()+'\n');}});
 if(['server-idle-timeout','client-timeout'].includes(control())){
  const iterator=req[Symbol.asyncIterator];req[Symbol.asyncIterator]=async function*(){for await(const part of iterator.call(this)){process.stdout.write('EXTRA_BODY_READ:'+control()+'\n');yield part;}};
  if(control()==='server-idle-timeout')req.setTimeout(100,()=>{emit({event:'server-idle-timeout'});req.destroy();});
 }
 return handler(req,res);
};const server=create.apply(this,args);emit({event:'server-defaults',timeout:server.timeout,requestTimeout:server.requestTimeout,headersTimeout:server.headersTimeout});return server;};
