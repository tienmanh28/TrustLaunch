// @vitest-environment happy-dom
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {encodeAbiParameters,encodeEventTopics,type Address} from 'viem';
import {VestingGateway,CLAIM_DATA} from './gateway';
import {vestingVaultAbi} from './bindings';
const addr=(n:number)=>`0x${String(n).padStart(40,'0')}` as Address;
const hash=`0x${'1'.repeat(64)}` as const,other=`0x${'2'.repeat(64)}` as const,vault=addr(1),sender=addr(2),beneficiary=addr(3);
let g:VestingGateway,r:any,tx:any,read:ReturnType<typeof vi.spyOn>;
beforeEach(()=>{
  vi.stubEnv('VITE_APP_PRESENTATION','full-dapp');g=new VestingGateway({chainId:31337,rpcUrl:'http://127.0.0.1:8545/',vault});
  r={transactionHash:hash,blockHash:hash,blockNumber:10n,status:'success',logs:[{address:vault,transactionHash:hash,blockHash:hash,blockNumber:10n,removed:false,
    topics:encodeEventTopics({abi:vestingVaultAbi,eventName:'Claimed',args:{caller:sender,beneficiary}}),data:encodeAbiParameters([{type:'uint256'},{type:'uint256'}],[100n,100n])}]};
  tx={hash,blockHash:hash,blockNumber:10n,to:vault,from:sender,input:CLAIM_DATA,value:0n,chainId:31337};
  vi.spyOn(g.publicClient,'getChainId').mockResolvedValue(31337);vi.spyOn(g.publicClient,'getTransactionReceipt').mockImplementation(async()=>r);
  vi.spyOn(g.publicClient,'getBlock').mockResolvedValue({hash} as never);vi.spyOn(g.publicClient,'getTransaction').mockImplementation(async()=>tx);
  read=vi.spyOn(g,'read').mockResolvedValue({blockNumber:10n,beneficiary,allocation:100n,released:100n} as never);
});
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllEnvs();});
it('pins successful claim readback to the receipt block, including during old-hash reconciliation',async()=>{
  const result=await g.recheck(hash,sender);expect(result.amount).toBe(100n);expect(read).toHaveBeenCalledWith(10n,10n);
});
it.each([{removed:true},{transactionHash:other},{blockHash:other},{blockNumber:11n}])('rejects Claimed logs outside submitted canonical receipt scope',async delta=>{
  r.logs=r.logs.map((l:any)=>({...l,...delta}));await expect(g.recheck(hash,sender)).rejects.toThrow(/log|scope/i);
});
it.each([{blockNumber:11n},{chainId:undefined},{chainId:11155111}])('rejects transaction with unproven mined chain/block identity',async delta=>{
  tx={...tx,...delta};await expect(g.recheck(hash,sender)).rejects.toThrow(/khớp/);
});
it('rejects a reorg between identity check and final receipt readback',async()=>{
  vi.mocked(g.publicClient.getBlock).mockResolvedValueOnce({hash} as never).mockResolvedValueOnce({hash:other} as never);
  await expect(g.recheck(hash,sender)).rejects.toThrow(/thay đổi/);
});
