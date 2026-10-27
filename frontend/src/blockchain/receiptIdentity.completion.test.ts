import {expect,it,vi} from 'vitest';
import {runTransaction} from './transactions';
import type {Hash,TransactionReceipt} from 'viem';
const hash=`0x${'1'.repeat(64)}` as Hash;
it.each([null,{status:'success',blockNumber:1n},{status:'reverted',transactionHash:''}])('unknown receipt case %# cannot prove the submitted outcome',async receipt=>{
 const submit=vi.fn(async()=>hash),onUpdate=vi.fn();
 await expect(runTransaction({expectedChainId:11155111,getChainId:async()=>11155111,requestSignature:submit,waitForReceipt:async()=>receipt as unknown as TransactionReceipt,onUpdate})).rejects.toMatchObject({phase:'confirmation_unknown',hash});
 expect(onUpdate.mock.calls.at(-1)?.[0]).toMatchObject({phase:'confirmation_unknown',hash});
 expect(submit).toHaveBeenCalledTimes(1);
});
it('preserves a matching submitted hash on a successful receipt',async()=>{
 const receipt={status:'success',transactionHash:hash,blockNumber:1n} as TransactionReceipt;
 await expect(runTransaction({expectedChainId:11155111,getChainId:async()=>11155111,requestSignature:async()=>hash,waitForReceipt:async()=>receipt,onUpdate:vi.fn()})).resolves.toBe(receipt);
});
