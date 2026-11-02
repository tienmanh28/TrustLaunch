import {describe,it,expect} from 'vitest';
import {decodeEventLog,encodeAbiParameters,type Hex} from 'viem';
import {phase4Abi} from './abi';
import raw from './local-events.json';
import {projectReputation,type LocalBundle,type LocalEvent,type CanonicalBundle} from './reputation';

const local=()=>structuredClone(raw) as LocalBundle;
const decoded=(log:LocalEvent)=>decodeEventLog({abi:phase4Abi,topics:log.topics as [Hex,...Hex[]],data:log.data});
const named=(bundle:LocalBundle,name:string)=>bundle.logs.filter(log=>decoded(log).eventName===name);
function updateData(log:LocalEvent,changes:Record<string,unknown>){
  const event=decoded(log);
  const definition=phase4Abi.find(item=>item.type==='event'&&item.name===event.eventName)!;
  const parameters=(definition as {inputs:readonly {name:string;type:string;indexed:boolean}[]}).inputs.filter(item=>!item.indexed);
  const args={...event.args as Record<string,unknown>,...changes};
  log.data=encodeAbiParameters(parameters as any,parameters.map(item=>args[item.name]) as any);
}
function canonical():CanonicalBundle{
  const bundle=local(),digest=(n:number)=>('0x'+n.toString(16).padStart(64,'0')) as Hex,blockHashes:Record<string,Hex>={};
  const logs=bundle.logs.map((log,index)=>{
    const blockNumber=String(100+Math.floor(index/5));blockHashes[blockNumber]=digest(Number(blockNumber));
    return {address:log.emitter,blockNumber,blockHash:blockHashes[blockNumber],transactionHash:digest(1000+index),logIndex:index,topics:log.topics,data:log.data};
  });
  const throughBlock=logs.at(-1)!.blockNumber;
  return {sourceKind:'finalized-rpc',chainId:bundle.chainId,coordinator:bundle.coordinator,policyHash:bundle.policyHash,
    deploymentBlock:'100',throughBlock,throughBlockHash:blockHashes[throughBlock],blockHashes,logs};
}

describe('Phase4 event reconciliation rejects impossible settlement and quorum records',()=>{
  it('rejects an unchallenged final outcome opposite to its provisional decision',()=>{
    const bundle=local();
    const final=named(bundle,'ReviewFinalized').find(log=>{
      const args=decoded(log).args as any; return !args.challenged&&!args.timedOut;
    })!;
    updateData(final,{approved:!(decoded(final).args as any).approved});
    expect(()=>projectReputation(bundle)).toThrow('settlement');
  });

  it('requires the two resolver votes that support a recorded quorum resolution',()=>{
    const bundle=local();
    bundle.logs=bundle.logs.filter(log=>decoded(log).eventName!=='ResolverVoted');
    expect(()=>projectReputation(bundle)).toThrow('quorum');
  });

  it('does not count one resolver identity twice toward quorum',()=>{
    const bundle=local(),votes=named(bundle,'ResolverVoted');
    votes[1].topics[2]=votes[0].topics[2];
    expect(()=>projectReputation(bundle)).toThrow('vote');
  });

  it('rejects a resolution backed only by split votes',()=>{
    const bundle=local(),votes=named(bundle,'ResolverVoted');
    updateData(votes[0],{approved:!(decoded(votes[0]).args as any).approved});
    expect(()=>projectReputation(bundle)).toThrow('quorum');
  });

  it('does not export a quorum vote without the mandatory resolution event',()=>{
    const bundle=local(),resolved=named(bundle,'ChallengeResolved')[0];
    bundle.logs=bundle.logs.filter(log=>log.sequence<resolved.sequence);
    expect(()=>projectReputation(bundle)).toThrow('resolution');
  });

  it('rejects one transaction hash rebound across blocks even at different log indexes',()=>{
    const bundle=canonical();bundle.logs[6].transactionHash=bundle.logs[0].transactionHash;
    expect(()=>projectReputation(bundle)).toThrow('transaction canonical binding');
  });

  it('preserves multiple distinct event indexes belonging to one transaction in the same block',()=>{
    const bundle=canonical();bundle.logs[1].transactionHash=bundle.logs[0].transactionHash;
    expect(projectReputation(bundle).reputation).toEqual(projectReputation(local()).reputation);
  });
});
