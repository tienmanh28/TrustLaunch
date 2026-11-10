import {json, type Block} from './model';
import type {GovernanceStore} from './store';
import type {GovernanceSource} from './source';

export class GovernanceIndexer {
  private pending?:Promise<Block>;
  constructor(readonly store:GovernanceStore,readonly source:GovernanceSource) {}
  refresh():Promise<Block> {
    return this.pending??=(this.sync().finally(()=>{this.pending=undefined;}));
  }
  private async sync() {
    const head=await this.source.head(),cursor=this.store.cursor();
    if(cursor&&head.number<cursor.number)throw new Error('Stale/shorter RPC head; wait for canonical branch coverage');
    if(cursor&&(await this.source.block(cursor.number)).hash!==cursor.hash) {
      let ancestor:bigint|null=null;
      for(const block of this.store.retained())if(block.number<=head.number&&(await this.source.block(block.number)).hash===block.hash){ancestor=block.number;break;}
      this.store.rollback(ancestor);
    }
    const last=this.store.cursor();
    let next:bigint=last?last.number+1n:BigInt(this.store.manifest.deploymentBlock);
    while(next<=head.number) {
      const end=next+49n<head.number?next+49n:head.number,blocks:Block[]=[];
      for(let n=next;n<=end;++n)blocks.push(await this.source.block(n));
      const logs=await this.source.page(next,end);
      for(const block of blocks)if(json(await this.source.block(block.number))!==json(block))throw new Error('Fork changed during ingestion');
      const old=this.store.cursor();if(old&&(await this.source.block(old.number)).hash!==old.hash)throw new Error('Cursor changed during ingestion');
      this.store.apply(blocks,logs);next=end+1n;
    }
    const states=await this.source.reconcile(this.store,head);
    if((await this.source.block(head.number)).hash!==head.hash)throw new Error('Reorg during reconciliation');
    if(this.store.cursor()?.hash!==head.hash)throw new Error('History does not reach canonical snapshot');
    this.store.saveStates(states);
    return head;
  }
}
