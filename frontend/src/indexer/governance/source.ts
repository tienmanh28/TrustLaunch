import {createPublicClient, custom, keccak256, toHex, zeroHash, type Abi, type Address, type Hex} from 'viem';
import {foundry} from 'viem/chains';
import {makeRpcPool, RPC_POLICY} from '../../blockchain/rpcTransport';
import {governanceContracts} from './bindings';
import {hash, json, uint, validateManifest, verifyCode, type Block, type GovLog, type Manifest, type Kind} from './model';
import type {GovernanceStore} from './store';

export interface GovernanceSource {
  head(): Promise<Block>;
  block(n: bigint): Promise<Block>;
  page(from: bigint,to: bigint): Promise<GovLog[]>;
  reconcile(store: GovernanceStore, block: Block): Promise<{key:string;body:unknown}[]>;
}
const same = (a:string,b:string) => a.toLowerCase()===b.toLowerCase();
export const proposalStates = ['Pending','Active','Canceled','Defeated','Succeeded','Queued','Expired','Executed'] as const;
export function stateName(value: unknown) {
  if (typeof value !== 'number' || !Number.isInteger(value) || value<0 || value>=proposalStates.length) throw new Error('Invalid proposal state');
  return proposalStates[value];
}
function normalize(log: GovLog): GovLog {
  return {address:log.address,blockNumber:log.blockNumber,blockHash:log.blockHash,transactionHash:log.transactionHash,
    transactionIndex:log.transactionIndex,logIndex:log.logIndex,topics:log.topics,data:log.data,removed:log.removed??false};
}
export class GovernanceRpcSource implements GovernanceSource {
  readonly client;
  readonly manifest:Manifest;
  constructor(manifest: Manifest, urls: string[], fetcher: typeof fetch = fetch) {
    this.manifest=validateManifest(manifest);
    if (!urls.length || urls.length>2) throw new Error('One or two local RPCs required');
    for (const value of urls) {
      const u = new URL(value);
      if (u.protocol!=='http:' || !['127.0.0.1','localhost'].includes(u.hostname) || u.username || u.password || u.search || u.hash || u.pathname!=='/')
        throw new Error('Governance development RPC must be credential-free HTTP loopback');
    }
    const pool=makeRpcPool(urls,31337,fetcher,{...RPC_POLICY,attemptsPerProvider:1,timeoutMs:2000,deadlineMs:6000,cooldownMs:1000});
    this.client=createPublicClient({chain:foundry,cacheTime:0,transport:custom({request:r=>pool.request(r) as never},{retryCount:0})});
  }
  private async verified() {
    if (await this.client.getChainId()!==31337 || !/^anvil\//i.test(await this.client.request({method:'web3_clientVersion'}))) throw new Error('Owned/local Anvil chain required');
  }
  private header(b: Awaited<ReturnType<typeof this.client.getBlock>>): Block {
    if (b.number===null || !hash(b.hash) || !hash(b.parentHash)) throw new Error('Unmined block');
    return {number:b.number,hash:b.hash,parentHash:b.parentHash,timestamp:b.timestamp};
  }
  async head() {await this.verified();return this.header(await this.client.getBlock({blockTag:'latest'}));}
  async block(n:bigint) {return this.header(await this.client.getBlock({blockNumber:n}));}
  async page(from:bigint,to:bigint) {
    const addresses=this.manifest.contracts.map(x=>x.address);
    const logs=(await this.client.getLogs({address:addresses,fromBlock:from,toBlock:to})).map(normalize);
    const receipts: GovLog[]=[];
    // A complete block/receipt audit detects silently truncated eth_getLogs, even a false empty page.
    for(let n=from;n<=to;++n) {
      const b=await this.client.getBlock({blockNumber:n});
      for(let index=0;index<b.transactions.length;++index) {
        const tx=b.transactions[index];if(typeof tx!=='string')throw new Error('Expected transaction hashes');
        const r=await this.client.getTransactionReceipt({hash:tx});
        if(r.transactionHash!==tx || r.blockHash!==b.hash || r.blockNumber!==n || r.transactionIndex!==index)throw new Error('Incomplete/incoherent receipt');
        receipts.push(...r.logs.filter(l=>addresses.some(a=>same(a,l.address))).map(normalize));
      }
    }
    const unique=(list:GovLog[])=> {
      const map=new Map<string,string>();
      for(const l of list){const key=`${l.transactionHash}:${l.logIndex}`,body=json(l);if(map.has(key)&&map.get(key)!==body)throw new Error('Conflicting RPC duplicate');map.set(key,body);}
      return [...map.values()].sort();
    };
    if(json(unique(logs))!==json(unique(receipts)))throw new Error('Incomplete RPC event page');
    return logs;
  }
  private async read(address:Address,kind:Kind,name:string,args:readonly unknown[],block:bigint):Promise<unknown> {
    return this.client.readContract({address,abi:governanceContracts[kind].abi as Abi,functionName:name,args,blockNumber:block});
  }
  async reconcile(store:GovernanceStore,b:Block) {
    const states:{key:string;body:unknown}[]=[];
    const timed=this.manifest.contracts.find(x=>x.kind==='TimelockController');
    const sandbox=this.manifest.contracts.find(x=>x.kind==='SandboxGovernanceConfig');
    for(const c of this.manifest.contracts) {
      verifyCode(await this.client.getCode({address:c.address,blockNumber:b.number}),c.kind);
      if(c.kind.endsWith('Governor')) {
        if(!same(String(await this.read(c.address,c.kind,'token',[],b.number)),this.manifest.votingAsset))throw new Error('Wrong voting source');
        if(c.kind==='TimelockedProtocolGovernor' && (!same(String(await this.read(c.address,c.kind,'timelock',[],b.number)),timed!.address)
          || !same(String(await this.read(c.address,c.kind,'sandbox',[],b.number)),sandbox!.address)))throw new Error('Wrong timelock bindings');
      }
    }
    if(sandbox) {
      if(!same(String(await this.read(sandbox.address,sandbox.kind,'timelock',[],b.number)),timed!.address))throw new Error('Wrong config authority');
      states.push({key:'sandbox',body:{kind:'sandbox',address:sandbox.address,displayPageSize:uint(await this.read(sandbox.address,sandbox.kind,'displayPageSize',[],b.number)),asOf:b}});
    }
    for(const p of store.proposals()) {
      const c=this.manifest.contracts.find(x=>same(x.address,p.contract))!,a=JSON.parse(p.args_json),id=BigInt(p.proposal_id);
      const read=(fn:string,args:readonly unknown[]=[])=>this.read(c.address,c.kind,fn,args,b.number);
      const descriptionHash=keccak256(new TextEncoder().encode(a.description));
      const values=(a.values as string[]).map(x=>BigInt(uint(x)));
      if(uint(await read('getProposalId',[a.targets,values,a.calldatas,descriptionHash]))!==p.proposal_id)throw new Error('Proposal identity mismatch');
      const [state,snapshot,deadline,totals,clock,eta]=await Promise.all([read('state',[id]),read('proposalSnapshot',[id]),read('proposalDeadline',[id]),read('proposalVotes',[id]),read('clock'),read('proposalEta',[id])]);
      // Actual ERC-6372 clock() ABI is uint48, which viem safely decodes as number; financial uint256 stays bigint.
      if(typeof clock!=='number'||!Number.isSafeInteger(clock)||clock<0||clock>=2**48)throw new Error('Invalid uint48 clock');
      const clockPoint=BigInt(clock);
      if(uint(snapshot)!==uint(a.voteStart)||uint(deadline)!==uint(a.voteEnd)||clockPoint!==b.number)throw new Error('Snapshot/clock mismatch');
      const voteTotals=totals as bigint[];if(voteTotals.length!==3)throw new Error('Invalid vote totals');
      let operation:unknown=null;
      if(c.kind==='TimelockedProtocolGovernor') {
        const salt=toHex((BigInt(c.address)<<96n)^BigInt(descriptionHash),{size:32});
        const operationId=await this.read(timed!.address,timed!.kind,'hashOperationBatch',[a.targets,values,a.calldatas,zeroHash,salt],b.number);
        const tr=(fn:string)=>this.read(timed!.address,timed!.kind,fn,[operationId],b.number);
        const [status,timestamp,ready,done]=await Promise.all([tr('getOperationState'),tr('getTimestamp'),tr('isOperationReady'),tr('isOperationDone')]);
        if(!hash(operationId)||typeof status!=='number'||status<0||status>3)throw new Error('Invalid operation');
        operation={id:operationId,salt,predecessor:zeroHash,state:['Unset','Waiting','Ready','Done'][status],timestamp:uint(timestamp),
          timestampMeaning:status===3?'done-sentinel':status===0?'unset':'execution-eta',readyAt:status===1||status===2?uint(timestamp):null,ready,done};
      }
      states.push({key:`${c.address.toLowerCase()}:${p.proposal_id}`,body:{kind:c.kind,governor:c.address,proposalId:p.proposal_id,
        state:stateName(state),snapshot:uint(snapshot),deadline:uint(deadline),votes:{against:uint(voteTotals[0]),for:uint(voteTotals[1]),abstain:uint(voteTotals[2])},
        quorum:clockPoint>BigInt(uint(snapshot))?uint(await read('quorum',[snapshot])):null,quorumPending:clockPoint<=BigInt(uint(snapshot)),
        eta:uint(eta),operation,asOf:b,creation:{transactionHash:p.tx_hash,blockNumber:BigInt(p.block).toString(),logIndex:p.log_index},proposal:a}});
    }
    return states;
  }
}
