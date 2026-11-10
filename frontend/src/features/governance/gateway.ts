import {createPublicClient,createWalletClient,decodeEventLog,encodeFunctionData,getAddress,keccak256,toHex,zeroAddress,zeroHash,
  type Abi,type Address,type Hash,type Hex,type TransactionReceipt} from 'viem';
import {foundry} from 'viem/chains';
import {productionRpcTransport} from '../../blockchain/rpcTransport';
import {inspectProvider,selectWalletProvider,sessionWalletTransport,watchProviderChanges,type SelectedWalletProvider} from '../../blockchain/walletProvider';
import {isMinedReceiptForSubmission,runTransaction,simulateBeforeSubmission} from '../../blockchain/transactions';
import type {TransactionUpdate} from '../../blockchain/types';
import {governanceContracts} from '../../indexer/governance/bindings';
import {hash,uint,verifyCode,type Block,type Kind} from '../../indexer/governance/model';
import {verifyVestingRuntime} from '../vesting/gateway';
import {votingAssetBinding} from './walletBindings';
import {requireGovernanceDevelopment,validateGovernanceConfig,type GovernanceConfig} from './config';
import {address,allowedPageSize,decodeSandbox,equal,states,type Action,type Dashboard,type Prepared,type Proposal,type Mode} from './model';

const digest=(s:string)=>keccak256(new TextEncoder().encode(s));
export class GovernanceGateway {
  readonly config:GovernanceConfig;readonly client;
  private busy=false;private unresolved=false;
  constructor(config:GovernanceConfig,readonly fetcher:typeof fetch=(...args)=>globalThis.fetch(...args)) {
    this.config=validateGovernanceConfig(config);
    this.client=createPublicClient({chain:foundry,cacheTime:0,pollingInterval:500,transport:productionRpcTransport(this.config)});
  }
  governors(){return this.config.manifest.contracts.filter(x=>x.kind==='ProtocolGovernor'||x.kind==='TimelockedProtocolGovernor');}
  sandbox(){return this.config.manifest.contracts.find(x=>x.kind==='SandboxGovernanceConfig')!.address;}
  timelock(){return this.config.manifest.contracts.find(x=>x.kind==='TimelockController')!.address;}
  private governor(g:Address) {
    const d=this.governors().find(x=>equal(x.address,g));if(!d)throw new Error('Governor ngoài manifest.');return d as {address:Address;kind:Mode};
  }
  async rpcBlock(at?:bigint):Promise<Block> {
    requireGovernanceDevelopment();if(await this.client.getChainId()!==31337)throw new Error('RPC không phải Anvil31337.');
    const b=await this.client.getBlock(at===undefined?{blockTag:'latest'}:{blockNumber:at});
    if(b.number===null||!hash(b.hash))throw new Error('Chưa có canonical block.');
    return {number:b.number,hash:b.hash,parentHash:b.parentHash,timestamp:b.timestamp};
  }
  async call(target:Address,kind:Kind|'asset',fn:string,args:readonly unknown[],b:bigint):Promise<any> {
    return this.client.readContract({address:target,abi:(kind==='asset'?votingAssetBinding.abi:governanceContracts[kind].abi) as Abi,functionName:fn,args,blockNumber:b});
  }
  private async identities(b:Block) {
    for(const c of this.config.manifest.contracts) {
      verifyCode(await this.client.getCode({address:c.address,blockNumber:b.number}),c.kind);
      if(c.kind.endsWith('Governor')) {
        if(!equal(await this.call(c.address,c.kind,'token',[],b.number),this.config.manifest.votingAsset))throw new Error('Sai voting asset.');
        if(c.kind==='TimelockedProtocolGovernor'&&(!equal(await this.call(c.address,c.kind,'timelock',[],b.number),this.timelock())||!equal(await this.call(c.address,c.kind,'sandbox',[],b.number),this.sandbox())))throw new Error('Sai sandbox bindings.');
      }
    }
    if(!equal(await this.call(this.sandbox(),'SandboxGovernanceConfig','timelock',[],b.number),this.timelock()))throw new Error('Sai authority.');
    verifyVestingRuntime(await this.client.getCode({address:this.config.manifest.votingAsset,blockNumber:b.number}),
      {...votingAssetBinding.profile,ranges:votingAssetBinding.profile.groups.flat()});
  }
  private async indexed() {
    const rows:any[]=[];let apiBlock:Block|undefined;
    for(let offset=0;offset<1000;offset+=100) {
      const r=await this.fetcher(`/api/governance/proposals?limit=100&offset=${offset}`,{cache:'no-store',credentials:'omit'});
      if(!r.ok)throw new Error('Indexer unavailable/503; không coi là danh sách rỗng.');
      const body=await r.json();if(body.schemaVersion!==1||body.chainId!==31337||body.status!=='canonical-as-of'||body.finalized!==false||!Array.isArray(body.data)||!hash(body.asOf?.hash))throw new Error('API contract không hợp lệ.');
      const b:Block={number:BigInt(uint(body.asOf.number)),hash:body.asOf.hash,parentHash:body.asOf.parentHash,timestamp:BigInt(uint(body.asOf.timestamp))};
      if(apiBlock&&apiBlock.hash!==b.hash)throw new Error('API đổi snapshot giữa pages; đọc lại.');apiBlock=b;
      if((await this.rpcBlock(b.number)).hash!==b.hash)throw new Error('API snapshot không canonical.');
      rows.push(...body.data);if(body.data.length<100)return {rows,block:apiBlock};
    }
    throw new Error('Vượt giới hạn1000 proposals của UI local.');
  }
  async read(sender:Address|undefined,selected:Address):Promise<Dashboard> {
    const api=await this.indexed(),b=await this.rpcBlock();await this.identities(b);const g=this.governor(selected),asset=this.config.manifest.votingAsset;
    const proposals:Proposal[]=[];const ids=new Set<string>();
    for(const row of api.rows) {
      const c=this.governor(address(row.governor)),id=uint(row.proposalId),key=`${c.address}:${id}`;
      if(ids.has(key)||row.kind!==c.kind)throw new Error('API proposal scope trùng/sai.');ids.add(key);
      const a=row.proposal;if(!a||typeof a.description!=='string'||!Array.isArray(a.targets)||!Array.isArray(a.values)||!Array.isArray(a.calldatas))throw new Error('Proposal metadata invalid.');
      const targets=a.targets.map((x:string)=>getAddress(x)) as Address[],values=a.values.map((x:string)=>BigInt(uint(x))) as bigint[],calldatas=a.calldatas as Hex[];
      if(targets.length!==values.length||targets.length!==calldatas.length||!targets.length||calldatas.some(x=>!/^0x(?:[0-9a-fA-F]{2})*$/.test(x)))throw new Error('Invalid proposal payload.');
      if(uint(await this.call(c.address,c.kind,'getProposalId',[targets,values,calldatas,digest(a.description)],b.number))!==id)throw new Error('Proposal identity mismatch.');
      const read=(fn:string,args:readonly unknown[]=[])=>this.call(c.address,c.kind,fn,args,b.number);
      const [state,snapshot,deadline,votes,eta,proposer]=await Promise.all([read('state',[BigInt(id)]),read('proposalSnapshot',[BigInt(id)]),read('proposalDeadline',[BigInt(id)]),read('proposalVotes',[BigInt(id)]),read('proposalEta',[BigInt(id)]),read('proposalProposer',[BigInt(id)])]);
      if(!Number.isInteger(state)||state<0||state>7||uint(snapshot)!==uint(a.voteStart)||uint(deadline)!==uint(a.voteEnd)||!equal(proposer,a.proposer))throw new Error('Canonical proposal mismatch.');
      let size:bigint|null=null;try{size=decodeSandbox({targets,values,calldatas},this.sandbox());}catch(e){if(c.kind==='TimelockedProtocolGovernor')throw e;}
      let operationId:Hash|null=null,ready=false,done=false;
      if(c.kind==='TimelockedProtocolGovernor') {
        const salt=toHex((BigInt(c.address)<<96n)^BigInt(digest(a.description)),{size:32});
        operationId=await this.call(this.timelock(),'TimelockController','hashOperationBatch',[targets,values,calldatas,zeroHash,salt],b.number);
        ready=await this.call(this.timelock(),'TimelockController','isOperationReady',[operationId],b.number);done=await this.call(this.timelock(),'TimelockController','isOperationDone',[operationId],b.number);
      }
      proposals.push({governor:c.address,mode:c.kind,id,description:a.description,proposer,targets,values,calldatas,size,state:states[state],snapshot,deadline,votes,eta,operationId,ready,done,
        quorum:b.number>snapshot?await read('quorum',[snapshot]):null,hasVoted:sender?await read('hasVoted',[BigInt(id),sender]):false,
        snapshotPower:sender&&b.number>snapshot?await this.call(asset,'asset','getPastVotes',[sender,snapshot],b.number):null});
    }
    const [pageSize,minDelay,decimals,symbol,threshold]=await Promise.all([
      this.call(this.sandbox(),'SandboxGovernanceConfig','displayPageSize',[],b.number),this.call(this.timelock(),'TimelockController','getMinDelay',[],b.number),
      this.call(asset,'asset','decimals',[],b.number),this.call(asset,'asset','symbol',[],b.number),this.call(g.address,g.kind,'proposalThreshold',[],b.number)]);
    if(!Number.isInteger(decimals)||decimals<0||decimals>255)throw new Error('Invalid decimals.');
    const [balance,power,delegate,thresholdPower]=sender?await Promise.all([this.call(asset,'asset','balanceOf',[sender],b.number),this.call(asset,'asset','getVotes',[sender],b.number),
      this.call(asset,'asset','delegates',[sender],b.number),b.number>0n?this.call(asset,'asset','getPastVotes',[sender,b.number-1n],b.number):0n]):[0n,0n,zeroAddress,0n];
    if((await this.rpcBlock(b.number)).hash!==b.hash)throw new Error('Reorg trong lúc đọc.');
    return {block:b,apiBlock:api.block.number,proposals,pageSize,minDelay,decimals,symbol,threshold,balance,power,delegate,thresholdPower};
  }
  plan(input:Action) {
    const keys:Record<Action['kind'],string[]>={delegate:['delegate'],propose:['size','description'],vote:['proposalId','support'],queue:['proposalId','size','description'],execute:['proposalId','size','description']};
    if(!keys[input.kind]||Object.entries(input).some(([k,v])=>v!==undefined&&!['kind','governor',...keys[input.kind]].includes(k)))throw new Error('Arbitrary transaction fields bị từ chối.');
    const g=this.governor(address(input.governor));let target=g.address,abi:Abi=governanceContracts[g.kind].abi as Abi,fn:string,args:readonly unknown[];
    const payload=()=>{const size=allowedPageSize(input.size??'');if(typeof input.description!=='string'||!input.description.trim()||input.description.length>1000)throw new Error('Description phải có1–1000 ký tự.');
      return {targets:[this.sandbox()],values:[0n],data:[encodeFunctionData({abi:governanceContracts.SandboxGovernanceConfig.abi,functionName:'setDisplayPageSize',args:[size]})]};};
    if(input.kind==='delegate'){target=this.config.manifest.votingAsset;abi=votingAssetBinding.abi as Abi;fn='delegate';args=[address(input.delegate??'')];}
    else if(input.kind==='propose'){const p=payload();fn='propose';args=[p.targets,p.values,p.data,input.description];}
    else if(input.kind==='vote'){uint(input.proposalId);if(![0,1,2].includes(input.support!))throw new Error('Invalid vote.');fn='castVote';args=[BigInt(input.proposalId!),input.support];}
    else if(input.kind==='queue'||input.kind==='execute'){if(g.kind!=='TimelockedProtocolGovernor')throw new Error('Voting-only không queue/execute.');const p=payload();fn=input.kind;args=[p.targets,p.values,p.data,digest(input.description!)];uint(input.proposalId);}
    else throw new Error('Unknown Governance operation.');
    return {g,target,abi,fn,args,data:encodeFunctionData({abi,functionName:fn,args})};
  }
  private async signer(selected:SelectedWalletProvider,sender:Address,valid:()=>boolean) {
    requireGovernanceDevelopment();if(!valid())throw new Error('Phiên ví thay đổi.');
    const chosen=await selectWalletProvider(31337,selected),w=await inspectProvider(selected,31337);
    if(chosen.provider!==selected.provider||!valid()||w.detectedChainId!==31337||!w.account||!equal(w.account,sender))throw new Error('Sai ví/chain hoặc phiên thay đổi.');
  }
  async prepare(input:Action,selected:SelectedWalletProvider,sender:Address,valid:()=>boolean):Promise<Prepared> {
    await this.signer(selected,sender,valid);const plan=this.plan(input),s=await this.read(sender,plan.g.address),p=s.proposals.find(p=>equal(p.governor,plan.g.address)&&p.id===input.proposalId);
    if(input.kind==='propose'&&s.thresholdPower<s.threshold)throw new Error('Chưa đủ past delegated votes cho threshold.');
    if(['vote','queue','execute'].includes(input.kind)) {
      if(!p||p.size===null)throw new Error('Proposal ngoài UI allowlist hoặc chưa indexed.');
      if(input.kind==='vote'&&(p.state!=='Active'||p.hasVoted||!p.snapshotPower||p.snapshotPower<=0n))throw new Error('Vote cần Active, snapshot power >0 và chưa voted.');
      if(input.kind!=='vote'&&(String(p.size)!==input.size||p.description!==input.description))throw new Error('Payload khác proposal đã duyệt.');
      if(input.kind==='queue'&&p.state!=='Succeeded')throw new Error('Chưa Succeeded.');
      if(input.kind==='execute'&&(p.state!=='Queued'||!p.ready||p.done))throw new Error('Timelock chưa Ready hoặc đã Done.');
      if(input.kind!=='vote') {
        const role=await this.call(this.timelock(),'TimelockController',input.kind==='queue'?'PROPOSER_ROLE':'EXECUTOR_ROLE',[],s.block.number);
        if(!await this.call(this.timelock(),'TimelockController','hasRole',[role,plan.g.address],s.block.number)||await this.call(this.timelock(),'TimelockController','hasRole',[role,zeroAddress],s.block.number))throw new Error('Sai Timelock roles.');
      }
    }
    await simulateBeforeSubmission(()=>this.client.simulateContract({address:plan.target,abi:plan.abi,functionName:plan.fn,args:plan.args,account:sender,blockNumber:s.block.number}));
    await this.signer(selected,sender,valid);
    return Object.freeze({input:Object.freeze({...input}),sender,to:plan.target,data:plan.data,blockNumber:s.block.number.toString(),blockHash:s.block.hash});
  }
  async verify(receipt:TransactionReceipt,hashValue:Hash,p:Prepared) {
    const plan=this.plan(p.input),b=await this.rpcBlock(receipt.blockNumber);
    if(!isMinedReceiptForSubmission(receipt,hashValue)||receipt.blockHash!==b.hash||!equal(p.to,plan.target)||p.data!==plan.data)throw new Error('Receipt identity chưa xác minh.');
    const tx=await this.client.getTransaction({hash:hashValue});
    if(tx.hash!==hashValue||tx.blockHash!==b.hash||tx.blockNumber!==receipt.blockNumber||!tx.to||!equal(tx.to,p.to)||!equal(tx.from,p.sender)||tx.input!==p.data||tx.value!==0n||tx.chainId!==31337)throw new Error('Transaction khác preview.');
    await this.identities(b);if(receipt.status==='reverted'){if((await this.rpcBlock(b.number)).hash!==b.hash)throw new Error('Reverted receipt reorg.');return receipt;}
    if(receipt.logs.some(l=>l.removed||l.transactionHash!==hashValue||l.blockHash!==b.hash||l.blockNumber!==b.number))throw new Error('Receipt log scope mismatch.');
    const events=(target:Address,abi:Abi,name:string)=>receipt.logs.filter(l=>equal(l.address,target)).flatMap(l=>{try{const e=decodeEventLog({abi,data:l.data,topics:l.topics});return e.eventName===name?[e.args as any]:[];}catch{return [];}});
    const one=(target:Address,abi:Abi,name:string)=>{const list=events(target,abi,name);if(list.length!==1)throw new Error('Thiếu/nhân đôi '+name);return list[0];};
    const input=p.input,read=(fn:string,args:readonly unknown[]=[])=>this.call(plan.g.address,plan.g.kind,fn,args,b.number);
    if(input.kind==='delegate') {
      const e=one(plan.target,plan.abi,'DelegateChanged');
      if(!equal(e.delegator,p.sender)||!equal(e.toDelegate,input.delegate!)||!equal(await this.call(plan.target,'asset','delegates',[p.sender],b.number),input.delegate!))throw new Error('Delegation chưa xác minh.');
    }else if(input.kind==='propose') {
      const e=one(plan.target,plan.abi,'ProposalCreated');
      const id=await read('getProposalId',[plan.args[0],plan.args[1],plan.args[2],digest(input.description!)]);
      if(e.proposalId!==id||!equal(e.proposer,p.sender)||!equal(await read('proposalProposer',[id]),p.sender)||await read('proposalSnapshot',[id])!==e.voteStart)throw new Error('Proposal chưa xác minh.');
    }else {
      const id=BigInt(input.proposalId!);
      if(input.kind==='vote') {
        const e=one(plan.target,plan.abi,'VoteCast'),snapshot=await read('proposalSnapshot',[id]);
        const weight=await this.call(this.config.manifest.votingAsset,'asset','getPastVotes',[p.sender,snapshot],b.number);
        if(e.proposalId!==id||!equal(e.voter,p.sender)||e.support!==input.support||e.weight!==weight||weight<=0n||!await read('hasVoted',[id,p.sender]))throw new Error('Vote chưa xác minh.');
      }else {
        const op=await this.call(this.timelock(),'TimelockController','hashOperationBatch',[plan.args[0],plan.args[1],plan.args[2],zeroHash,toHex((BigInt(plan.g.address)<<96n)^BigInt(digest(input.description!)),{size:32})],b.number);
        const e=one(plan.target,plan.abi,input.kind==='queue'?'ProposalQueued':'ProposalExecuted');if(e.proposalId!==id)throw new Error('Sai proposal event.');
        const call=one(this.timelock(),governanceContracts.TimelockController.abi as Abi,input.kind==='queue'?'CallScheduled':'CallExecuted');
        if(call.id!==op||call.index!==0n||!equal(call.target,this.sandbox())||call.value!==0n||call.data!==(plan.args[2] as Hex[])[0])throw new Error('Sai operation event.');
        if(input.kind==='queue') {
          if(await read('state',[id])!==5||await this.call(this.timelock(),'TimelockController','getTimestamp',[op],b.number)!==e.etaSeconds)throw new Error('Queue chưa xác minh.');
        }else {
          const changed=one(this.sandbox(),governanceContracts.SandboxGovernanceConfig.abi as Abi,'DisplayPageSizeChanged');
          if(await read('state',[id])!==7||!await this.call(this.timelock(),'TimelockController','isOperationDone',[op],b.number)||changed.newValue!==BigInt(input.size!)
            ||await this.call(this.sandbox(),'SandboxGovernanceConfig','displayPageSize',[],b.number)!==BigInt(input.size!))throw new Error('Execution/config chưa xác minh.');
        }
      }
    }
    if((await this.rpcBlock(b.number)).hash!==b.hash)throw new Error('Receipt reorg.');return receipt;
  }
  async send(p:Prepared,selected:SelectedWalletProvider,update:(u:TransactionUpdate)=>void,valid:()=>boolean) {
    requireGovernanceDevelopment();
    if(this.busy||this.unresolved)throw new Error('Giao dịch trước chưa đối chiếu.');this.busy=true;
    let changed=false;const stop=watchProviderChanges(selected.provider,()=>{changed=true;});const active=()=>!changed&&valid();
    const wallet=createWalletClient({chain:foundry,transport:sessionWalletTransport(selected.provider,active)});
    try{return await runTransaction({expectedChainId:31337,getChainId:()=>wallet.getChainId(),prepareSignature:async()=>{
      if((await this.rpcBlock(BigInt(p.blockNumber))).hash!==p.blockHash)throw new Error('Preview không còn canonical.');
      const fresh=await this.prepare(p.input,selected,p.sender,active);if(fresh.to!==p.to||fresh.data!==p.data)throw new Error('Preview thay đổi.');
      const estimate=await this.client.estimateGas({account:p.sender,to:p.to,data:p.data,value:0n,blockTag:'pending'});
      // Checkpoint writes may cost more in the mined block than in latest-block simulation. Local-only bounded margin.
      const gas=estimate+estimate/2n+20000n;if(gas>2000000n)throw new Error('Gas vượt giới hạn UI local.');
      await this.signer(selected,p.sender,active);return ()=>wallet.sendTransaction({account:p.sender,to:p.to,data:p.data,value:0n,gas});
    },waitForReceipt:async hashValue=>this.verify(await this.client.waitForTransactionReceipt({hash:hashValue,timeout:30000,pollingInterval:500,onReplaced:()=>{throw new Error('Replacement cần đối chiếu.');}}),hashValue,p),
      onUpdate:u=>{if(['awaiting_signature','pending','submission_unknown','confirmation_unknown'].includes(u.phase))this.unresolved=true;
        if(['confirmed','reverted','user_rejected'].includes(u.phase))this.unresolved=false;update(u);}});
    }finally{this.busy=false;stop();}
  }
  async recheck(hashValue:Hash,p:Prepared){const r=await this.verify(await this.client.getTransactionReceipt({hash:hashValue}),hashValue,p);this.unresolved=false;return r;}
}
