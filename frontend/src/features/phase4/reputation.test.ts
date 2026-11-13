import {describe,it,expect} from 'vitest';
import {decodeEventLog,decodeFunctionData,encodeAbiParameters,toEventSelector,type Hex} from 'viem';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
import {phase4Abi} from './abi';
import raw from './local-events.json';
import {projectReputation,unsignedChallenge,phase4Eligibility,type LocalBundle,type CanonicalBundle} from './reputation';
import {Phase4Workbench} from './Phase4Workbench';

const local=()=>structuredClone(raw) as LocalBundle;
const digest=(n:number)=>('0x'+n.toString(16).padStart(64,'0')) as Hex;
const eventName=(l:LocalBundle['logs'][number])=>decodeEventLog({abi:phase4Abi,topics:l.topics as [Hex,...Hex[]],data:l.data}).eventName;
/** Synthetic structural fixtures only; never asserted to be real RPC/canonical evidence. */
function canonical():CanonicalBundle {
  const b=local(), blockHashes:Record<string,Hex>={};
  const logs=b.logs.map((l,i)=>{const blockNumber=String(100+Math.floor(i/5));blockHashes[blockNumber]=digest(Number(blockNumber));
    return {address:l.emitter,blockNumber,blockHash:blockHashes[blockNumber],transactionHash:digest(1000+i),logIndex:i,topics:l.topics,data:l.data};});
  const throughBlock=logs.at(-1)!.blockNumber;
  return {sourceKind:'finalized-rpc',chainId:b.chainId,coordinator:b.coordinator,policyHash:b.policyHash,
    deploymentBlock:'100',throughBlock,throughBlockHash:blockHashes[throughBlock],blockHashes,logs};
}
describe('Phase4 event-derived reputation, isolated from Phase3',()=>{
  it('rebuilds recorded Foundry integration outcomes without inventing network provenance',()=>{
    const p=projectReputation(local()); expect(p.sourceKind).toBe('foundry-recorded-logs');expect(p.events).toBe(22);
    expect(p.reviews).toHaveLength(3);expect(p.reputation).toHaveLength(1);
    expect(p.reputation[0]).toMatchObject({accepted:3,decisions:2,finalized:3,approved:1,rejected:2,timedOut:1,
      challenged:1,overturned:1,earnedReward:'20000000',objectiveSlash:'10000000'});
    expect(p.reviews[0]).toMatchObject({approval:true,finalApproval:false,overturned:true,slash:'0'});
    expect(p.reviews[1]).toMatchObject({attempt:2,finalApproval:true});
    expect(p.reviews[2].status).toBe('timedOut');
  });
  it('reversed replay and exact duplicates reproduce the same result',()=>{
    const b=local(); const expected=projectReputation(b); b.logs=[...b.logs,...b.logs].reverse();
    expect(projectReputation(b)).toEqual(expected);
  });
  it('rejects foreign namespace and policy mismatch',()=>{
    const b=local(); b.coordinator='0x0000000000000000000000000000000000000001';
    expect(()=>projectReputation(b)).toThrow('foreign');
    const c=local();c.policyHash=digest(1);expect(()=>projectReputation(c)).toThrow('policy');
  });
  it('requires project and review joins from deployment',()=>{
    const b=local();b.logs=b.logs.filter(l=>eventName(l)!=='ProjectEnrolled');expect(()=>projectReputation(b)).toThrow('join');
    const c=local();c.logs=c.logs.filter(l=>eventName(l)!=='ReviewProposed');expect(()=>projectReputation(c)).toThrow('join');
  });
  it('does not turn a provisional decision or rewards into extra finalization',()=>{
    const b=local();const final=b.logs.find(l=>eventName(l)==='ReviewFinalized')!;
    b.logs.push({...final,sequence:99});expect(()=>projectReputation(b)).toThrow('settlement');
    const c=local();c.logs=c.logs.filter(l=>eventName(l)!=='DecisionProposed');expect(()=>projectReputation(c)).toThrow();
  });
  it('rejects corrupt data and conflicting replay rather than silently dropping it',()=>{
    const b=local();b.logs[0].data='0x';expect(()=>projectReputation(b)).toThrow();
    const c=local();c.logs.push({...c.logs[1],data:'0x'});expect(()=>projectReputation(c)).toThrow('Conflicting');
  });
  it('rejects unsupported source and local-to-network relabeling',()=>{
    const b=local();expect(()=>projectReputation({...b,networkClaim:'sepolia'} as any)).toThrow('cannot claim');
    expect(()=>projectReputation({...b,sourceKind:'finalized-rpc'} as any)).toThrow('cutoff');
    expect(()=>projectReputation({...b,sourceKind:'unconfirmed'} as any)).toThrow('Unknown');
  });
  it('rejects impossible rewards or subjective slashing in final events',()=>{
    const b=local();const l=b.logs.find(l=>eventName(l)==='ReviewFinalized')!;
    const decoded=decodeEventLog({abi:phase4Abi,topics:l.topics as [Hex,...Hex[]],data:l.data});
    const a=decoded.args as any;
    l.data=encodeAbiParameters([{type:'bool'},{type:'bool'},{type:'bool'},{type:'bool'},{type:'bool'},{type:'uint256'},{type:'uint256'}],
      [a.approved,a.challenged,a.overturned,a.timedOut,a.fallbackUsed,a.reward,1n]);
    expect(()=>projectReputation(b)).toThrow('settlement');
  });
  it('validates synthetic canonical-shaped event bundles without claiming real-chain verification',()=>{
    const b=canonical();expect(projectReputation(b).reputation).toEqual(projectReputation(local()).reputation);
    b.logs=[...b.logs,...b.logs].reverse();expect(projectReputation(b).events).toBe(22);
  });
  it('rejects cutoff/fork inconsistency',()=>{
    const b=canonical();b.blockHashes[b.throughBlock]=digest(999);expect(()=>projectReputation(b)).toThrow('cutoff');
    const c=canonical();c.logs[0].blockHash=digest(333);expect(()=>projectReputation(c)).toThrow('canonical boundary');
    const d=canonical();d.deploymentBlock='101';expect(()=>projectReputation(d)).toThrow('canonical boundary');
  });
  it('rejects a repeated transaction/log key rebound to a different block',()=>{
    const b=canonical(),l=b.logs[0]; b.logs.push({...l,blockNumber:b.throughBlock,blockHash:b.throughBlockHash});
    expect(()=>projectReputation(b)).toThrow('binding');
  });
  it('rejects two transaction identities at the same canonical event position',()=>{
    const b=canonical();b.logs.push({...b.logs[0],transactionHash:digest(9999)});expect(()=>projectReputation(b)).toThrow('position');
  });
  it('keeps reputation conditional on valid event amount/state, no credit-claim double count',()=>{
    const b=local(); const claimAbi=phase4Abi.find(e=>e.type==='event'&&e.name==='CreditClaimed')!;
    b.logs.push({sequence:100,emitter:b.coordinator,topics:[toEventSelector(claimAbi),digest(1)],data:encodeAbiParameters([{type:'uint256'}],[999n])});
    expect(projectReputation(b).reputation).toEqual(projectReputation(local()).reputation);
  });
  it('encodes exact unsigned challenge bytes and UTF8 byte length',()=>{
    const id=local().logs.find(l=>eventName(l)==='ReviewProposed')!.topics[1],hash=digest(3),uri='ipfs://counter';
    const data=unsignedChallenge(id,hash,uri);const d=decodeFunctionData({abi:phase4Abi,data});
    expect(d.functionName).toBe('challenge');expect(d.args).toEqual([id,hash,uri]);
    for(const args of [[digest(0),hash,uri],[id,digest(0),uri],[id,hash,' '],[id,hash,'ộ'.repeat(700)]])
      expect(()=>unsignedChallenge(...args as [string,string,string])).toThrow();
  });
  it('uses strict chain timestamp boundaries for challenge, backup and finalization',()=>{
    expect(phase4Eligibility(3,100n,100n,200n,300n)).toMatchObject({challenge:true,finalize:false});
    expect(phase4Eligibility(3,101n,100n,200n,300n)).toMatchObject({challenge:false,finalize:true});
    expect(phase4Eligibility(4,200n,100n,200n,300n).tier).toBe('primary');
    expect(phase4Eligibility(4,201n,100n,200n,300n).tier).toBe('backup');
    expect(phase4Eligibility(4,300n,100n,200n,300n).finalize).toBe(false);
    expect(phase4Eligibility(4,301n,100n,200n,300n)).toMatchObject({finalize:true,tier:null});
    expect(phase4Eligibility(5,400n,100n,200n,300n).finalize).toBe(false);
    expect(phase4Eligibility(8,100n,100n,200n,300n).finalize).toBe(false);
    expect(phase4Eligibility(8,101n,100n,200n,300n).finalize).toBe(true);
    expect(phase4Eligibility(4,301n,1000n,200n,300n).finalize).toBe(false);
  });
  it('does not credit rewards or mark settlement on early quorum resolution',()=>{
    const b=local();const index=b.logs.findIndex(l=>eventName(l)==='ChallengeResolved');expect(index).toBeGreaterThan(0);
    b.logs=b.logs.slice(0,index+1);const p=projectReputation(b);
    expect(p.reviews[0].status).toBe('resolved');expect(p.reviews[0].finalApproval).toBeUndefined();
    expect(p.reputation[0]).toMatchObject({finalized:0,earnedReward:'0',objectiveSlash:'0'});
  });
  it('renders local evidence labels, methodology and accessible preparation fields without a wallet',()=>{
    const html=renderToStaticMarkup(createElement(Phase4Workbench));
    expect(html).toContain('Phase 4: PARTIAL, 1/6 LIVE đã được chấp nhận');expect(html).toContain('Owner deferred');expect(html).toContain('Foundry EVM local');
    expect(html).toContain('không phải điểm chất lượng');expect(html).toContain('Counter-evidence');
    expect(html).toContain('for="p4-hash"');expect(html).toContain('Xem calldata local');
    expect(html).not.toContain('eth_sendTransaction');
  });
});
