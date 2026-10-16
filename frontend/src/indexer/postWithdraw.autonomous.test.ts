import {Database} from 'bun:sqlite';
import {expect,test} from 'bun:test';
import {IndexStore,type ChainLog} from './store';
import {syntheticPostWithdraw} from '../blockchain/postWithdraw.autonomous.fixture';
import {reviewerHistoryTotals} from '../blockchain/reviewerHistory';
const rpc=(logs:ReturnType<typeof syntheticPostWithdraw>['snapshot']['logs'])=>logs.map(l=>({...l,blockNumber:BigInt(l.blockNumber),topics:l.topics as ChainLog['topics']}));
test('SYNTHETIC future withdrawal replays into two memory databases with exact cursor, pagination and wallet isolation',()=>{
 const f=syntheticPostWithdraw(),stores=[new IndexStore(new Database(':memory:'),f.snapshot.identity.chainId,f.snapshot.identity.registry,f.snapshot.identity),new IndexStore(new Database(':memory:'),f.snapshot.identity.chainId,f.snapshot.identity.registry,f.snapshot.identity)];
 stores[0].applyPage(rpc(f.snapshot.logs),BigInt(f.snapshot.throughBlock),f.snapshot.throughBlockHash);
 stores[1].applyPage(rpc([...f.snapshot.logs,...f.snapshot.logs].reverse()),BigInt(f.snapshot.throughBlock),f.snapshot.throughBlockHash);
 expect(stores[0].reviewer!.entries()).toEqual(stores[1].reviewer!.entries());expect(stores[0].reviewer!.entries().length).toBe(33);
 for(const s of stores){
  expect(s.cursor()).toEqual({block:BigInt(f.snapshot.throughBlock),hash:f.snapshot.throughBlockHash});
  expect(s.reviewer!.forAccount(f.reviewer,0,20).length).toBe(20);expect(s.reviewer!.forAccount(f.reviewer,20,20).length).toBe(5);
  expect(s.reviewer!.forAccount(f.creator).length).toBe(8);expect(s.reviewer!.forAccount(f.unrelated).length).toBe(0);
  expect(reviewerHistoryTotals(s.reviewer!.entries(),f.reviewer).withdrawn).toBe(90000000n);
  const before=reviewerHistoryTotals(s.reviewer!.entries(),f.reviewer);expect(before.deposited-before.slashed-before.withdrawn).toBe(0n);
 }
});
test('SYNTHETIC malformed withdrawal tail rolls back raw logs, entries and cursor rather than reporting partial success',()=>{
 const f=syntheticPostWithdraw(),s=new IndexStore(new Database(':memory:'),f.before.identity.chainId,f.before.identity.registry,f.before.identity);
 s.applyPage(rpc(f.before.logs),BigInt(f.before.throughBlock),f.before.throughBlockHash);const entries=s.reviewer!.entries(),cursor=s.cursor();
 expect(()=>s.applyPage(rpc([{...f.log,data:'0x'}]),BigInt(f.snapshot.throughBlock),f.snapshot.throughBlockHash)).toThrow();
 expect(s.reviewer!.entries()).toEqual(entries);expect(s.cursor()).toEqual(cursor);expect(s.reviewer!.logs().length).toBe(32);
});
