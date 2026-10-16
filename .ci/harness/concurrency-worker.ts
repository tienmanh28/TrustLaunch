import {Database} from 'bun:sqlite';
import {IndexStore} from './verification-workspace/frontend/src/indexer/store';
import {digest, historyIdentity} from './verification-workspace/frontend/src/blockchain/reviewerHistory.test-support';
self.onmessage=(event:any)=>{
 const {path,buffer,mode}=event.data,a=new Int32Array(buffer),db=new Database(path),store=new IndexStore(db,31337,historyIdentity.registry);
 db.exec('PRAGMA busy_timeout=0');
 self.postMessage({ready:true});
 Atomics.wait(a,0,0,5000);
 let blocked=false,checkpoint:any;
 try{store.applyPage([],2n,digest(2));}catch(e:any){if(e.code!=='SQLITE_BUSY')throw e;blocked=true;}
 if(mode==='WAL')checkpoint=db.query('PRAGMA wal_checkpoint(TRUNCATE)').get();
 Atomics.store(a,0,blocked?3:2);Atomics.notify(a,0);
 Atomics.wait(a,1,0,5000);
 if(blocked)store.applyPage([],2n,digest(2));
 const after=mode==='WAL'?db.query('PRAGMA wal_checkpoint(TRUNCATE)').get():null;
 db.close();self.postMessage({done:true,blocked,checkpointWhileReader:checkpoint,checkpointAfterReader:after});
};
