import {readFileSync,writeFileSync} from 'node:fs';
import {parseStoredCursor} from './verification-workspace/frontend/src/indexer/storedCursor';
import {IndexStore as OldStore} from './baseline-workspace/frontend/src/indexer/store';
import {Database} from 'bun:sqlite';
const root=import.meta.dirname,cases=JSON.parse(readFileSync(root+'/independent-corpus.json','utf8'));
const mismatches:any[]=[],historical:any[]=[],changes:any[]=[];
const db=new Database(':memory:'),old=new OldStore(db,31337,`0x${'1'.repeat(40)}`);
db.query("INSERT INTO index_meta(key,value) VALUES('cursor',?)").run('{}');
const begin=performance.now();
for(const c of cases){
 let actual:any=null;try{const v=parseStoredCursor(c.raw);actual={block:v.block.toString(),hash:v.hash};}catch{}
 if(JSON.stringify(actual)!==JSON.stringify(c.expected))mismatches.push({...c,actual});
 if(c.kind!=='seeded-rational-numeric'&&c.kind!=='structural-mutation'&&c.kind!=='structural-deletion'){
  db.query("UPDATE index_meta SET value=? WHERE key='cursor'").run(c.raw);
  let before:any=null;try{const v=old.cursor();before=v&&{block:v.block.toString(),hash:v.hash};}catch{}
  if(c.expected){historical.push({id:c.id,kind:c.kind,block:actual?.block,old:before,new:actual});if(JSON.stringify(before)!==JSON.stringify(actual))changes.push({id:c.id,before,actual});}
 }
}
const result={status:mismatches.length||changes.length?'FAIL':'PASS',cases:cases.length,oracle:'CPython JSON + exact rational Fraction, independently generated',mismatches,historicalComparisons:historical.length,historical,compatibilityMismatches:changes,elapsedMs:performance.now()-begin};
writeFileSync(root+'/differential-results.json',JSON.stringify(result,null,2));console.log(JSON.stringify({...result,historical:undefined,mismatches:mismatches.slice(0,5)}));db.close();if(result.status==='FAIL')process.exitCode=1;
