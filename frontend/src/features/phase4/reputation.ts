import {decodeEventLog, encodeFunctionData, isAddress, isHex, type Address, type Hex} from 'viem';
import {phase4Abi} from './abi';
import {messages} from '../../i18n';

const text = () => messages('sepolia').reputation;

export interface LocalEvent {sequence: number; emitter: Address; topics: Hex[]; data: Hex}
export interface LocalBundle {
  sourceKind: 'foundry-recorded-logs'; networkClaim: 'none-local-EVM-only';
  chainId: number; coordinator: Address; policyHash: Hex; logs: LocalEvent[];
}
export interface CanonicalLog {
  address: Address; blockNumber: string; blockHash: Hex; transactionHash: Hex; logIndex: number;
  topics: Hex[]; data: Hex;
}
export interface CanonicalBundle {
  sourceKind: 'finalized-rpc'; chainId: number; coordinator: Address; policyHash: Hex;
  deploymentBlock: string; throughBlock: string; throughBlockHash: Hex;
  blockHashes: Record<string, Hex>; logs: CanonicalLog[];
}
export interface ReviewRecord {
  id: Hex; projectId: Hex; reviewer: Address; milestone: string; attempt: number;
  evidenceHash: Hex; criteriaHash: Hex; reviewDeadline: string;
  status: 'proposed'|'cancelled'|'accepted'|'provisional'|'challenged'|'resolved'|'finalized'|'timedOut';
  approval?: boolean; rationaleHash?: Hex; challengeDeadline?: string;
  counterEvidenceHash?: Hex; counterEvidenceURI?: string;
  primaryDeadline?: string; backupDeadline?: string; challenger?: Address;
  resolutionApproval?: boolean; finalApproval?: boolean; overturned?: boolean; fallbackUsed?: boolean; reward: string; slash: string;
}
export interface Reputation {
  reviewer: Address; accepted: number; decisions: number; finalized: number;
  approved: number; rejected: number; timedOut: number; challenged: number; overturned: number;
  earnedReward: string; objectiveSlash: string;
}
export interface Projection {
  sourceKind: LocalBundle['sourceKind']|CanonicalBundle['sourceKind'];
  chainId: number; coordinator: Address; policyHash: Hex; events: number;
  reviews: ReviewRecord[]; reputation: Reputation[];
}
const hash = (v: unknown): v is Hex => typeof v === 'string' && isHex(v,{strict:true}) && v.length === 66;
const uint = (v: unknown): v is string => typeof v === 'string' && /^(0|[1-9]\d*)$/.test(v) && BigInt(v) < 2n**256n;
const same = (a: string,b: string) => a.toLowerCase() === b.toLowerCase();
const position = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
function fail(message: string): never {throw new Error(message);}
function normalize(input: LocalBundle|CanonicalBundle): LocalEvent[] {
  if (!input || !Number.isSafeInteger(input.chainId) || input.chainId <= 0
    || !isAddress(input.coordinator) || !hash(input.policyHash) || !Array.isArray(input.logs) || input.logs.length > 20_000)
    fail('Invalid Phase4 identity or event limit');
  const local = input.sourceKind === 'foundry-recorded-logs';
  if (!local && input.sourceKind !== 'finalized-rpc') fail('Unknown event source');
  if (local && input.networkClaim !== 'none-local-EVM-only') fail('Local events cannot claim network provenance');
  if (!local && (!uint(input.deploymentBlock) || !uint(input.throughBlock)
    || BigInt(input.throughBlock) < BigInt(input.deploymentBlock) || !hash(input.throughBlockHash)
    || !input.blockHashes || !same(input.blockHashes[input.throughBlock]??'',input.throughBlockHash))) fail('Invalid finalized cutoff');
  const unique = new Map<string,LocalEvent>();
  const bindings = new Map<string,string>();
  const positions = new Map<string,string>();
  const blocks = new Map<string,string>();
  const transactions = new Map<string,string>();
  const sorted = [...input.logs].sort((a,b)=>local
    ? (a as LocalEvent).sequence-(b as LocalEvent).sequence
    : BigInt((a as CanonicalLog).blockNumber)<BigInt((b as CanonicalLog).blockNumber) ? -1
      : BigInt((a as CanonicalLog).blockNumber)>BigInt((b as CanonicalLog).blockNumber) ? 1
        : (a as CanonicalLog).logIndex-(b as CanonicalLog).logIndex);
  for (const raw of sorted) {
    const l = raw as LocalEvent & CanonicalLog;
    const emitter = local ? l.emitter : l.address;
    if (!isAddress(emitter) || !same(emitter,input.coordinator) || !Array.isArray(l.topics)
      || !l.topics.length || !l.topics.every(hash) || typeof l.data !== 'string'
      || !isHex(l.data,{strict:true}) || l.data.length%2) fail('Invalid or foreign event emitter/data');
    let key: string, pos: string;
    if (local) {
      if (!position(l.sequence)) fail('Invalid local event sequence');
      key = String(l.sequence); pos = key;
    } else {
      const b = input as CanonicalBundle;
      if (!uint(l.blockNumber) || BigInt(l.blockNumber)<BigInt(b.deploymentBlock) || BigInt(l.blockNumber)>BigInt(b.throughBlock)
        || !position(l.logIndex) || !hash(l.transactionHash) || !hash(l.blockHash)
        || !same(b.blockHashes[l.blockNumber]??'',l.blockHash)) fail('Event outside finalized canonical boundary');
      const oldHash = blocks.get(l.blockNumber);
      if (oldHash && !same(oldHash,l.blockHash)) fail('Conflicting event block hash');
      blocks.set(l.blockNumber,l.blockHash);
      const transaction=l.transactionHash.toLowerCase(),binding=l.blockNumber+':'+l.blockHash.toLowerCase();
      if(transactions.has(transaction)&&transactions.get(transaction)!==binding) fail('Conflicting transaction canonical binding');
      transactions.set(transaction,binding);
      key = l.transactionHash.toLowerCase()+':'+l.logIndex; pos = l.blockNumber+':'+l.logIndex;
    }
    const normalized: LocalEvent = {sequence:unique.size,emitter:emitter.toLowerCase() as Address,
      topics:l.topics.map(t=>t.toLowerCase() as Hex),data:l.data.toLowerCase() as Hex};
    const prior = unique.get(key);
    const binding=local?String(l.sequence):l.blockNumber+':'+l.blockHash.toLowerCase();
    if(bindings.has(key)&&bindings.get(key)!==binding) fail('Conflicting event canonical binding');
    bindings.set(key,binding);
    if (prior && (prior.emitter!==normalized.emitter || prior.data!==normalized.data
      || JSON.stringify(prior.topics)!==JSON.stringify(normalized.topics))) fail('Conflicting event replay');
    if (positions.has(pos) && positions.get(pos)!==key) fail('Conflicting event position');
    positions.set(pos,key); if (!prior) unique.set(key,normalized);
  }
  return [...unique.values()];
}
/** A projection of supplied finalized records, not an independent RPC completeness proof. */
export function projectReputation(input: LocalBundle|CanonicalBundle): Projection {
  const logs=normalize(input), projects=new Set<string>(), reviews=new Map<string,ReviewRecord>();
  // The coordinator emits ChallengeResolved in the same vote call that reaches
  // two matching, distinct votes. Reconcile that join before trusting settlement.
  const votes=new Map<string,{tiers:[Map<string,boolean>,Map<string,boolean>];lastTier:number;resolution?:boolean}>();
  const counts=new Map<string,Reputation>();
  const own=(r:ReviewRecord) => {
    const key=r.reviewer.toLowerCase();
    if(!counts.has(key)) counts.set(key,{reviewer:key as Address,accepted:0,decisions:0,finalized:0,approved:0,rejected:0,
      timedOut:0,challenged:0,overturned:0,earnedReward:'0',objectiveSlash:'0'});
    return counts.get(key)!;
  };
  for (const log of logs) {
    const decoded=decodeEventLog({abi:phase4Abi,topics:log.topics as [Hex,...Hex[]],data:log.data,strict:true});
    const name=decoded.eventName, a=decoded.args as Record<string,any>;
    if(name==='ProjectEnrolled') {
      if(!same(a.policyHash,input.policyHash) || projects.has(a.projectId.toLowerCase())) fail('Project policy or duplicate enrollment');
      projects.add(a.projectId.toLowerCase()); continue;
    }
    if(name==='ReviewProposed') {
      const id=a.reviewId.toLowerCase() as Hex;
      if(!projects.has(a.projectId.toLowerCase()) || reviews.has(id) || ![1,2].includes(Number(a.attempt))) fail('Missing project join or duplicate review');
      reviews.set(id,{id,projectId:a.projectId,reviewer:a.reviewer,milestone:String(a.milestone),attempt:Number(a.attempt),
        evidenceHash:a.evidenceHash,criteriaHash:a.criteriaHash,reviewDeadline:String(a.reviewDeadline),status:'proposed',reward:'0',slash:'0'});
      continue;
    }
    if(!['ProposalClosed','ReviewAccepted','DecisionProposed','ChallengeOpened','ResolverVoted','ChallengeResolved','ReviewFinalized'].includes(name)) continue;
    const r=reviews.get(String(a.reviewId).toLowerCase());
    if(!r) fail('Missing review join; replay from deployment');
    if(name==='ProposalClosed') {
      if(r.status!=='proposed') fail('Invalid proposal closure'); r.status='cancelled';
    } else if(name==='ReviewAccepted') {
      if(r.status!=='proposed' || !same(a.reviewer,r.reviewer)) fail('Invalid review acceptance');
      r.status='accepted'; own(r).accepted++;
    } else if(name==='DecisionProposed') {
      if(r.status!=='accepted' || !hash(a.rationaleHash) || BigInt(a.rationaleHash)===0n) fail('Invalid provisional decision');
      r.status='provisional'; r.approval=a.approved; r.rationaleHash=a.rationaleHash; r.challengeDeadline=String(a.challengeDeadline); own(r).decisions++;
    } else if(name==='ChallengeOpened') {
      if(r.status!=='provisional' || !hash(a.evidenceHash) || BigInt(a.evidenceHash)===0n
        || a.primaryDeadline>=a.backupDeadline || !a.uri) fail('Invalid challenge transition');
      r.status='challenged'; r.challenger=a.challenger; r.counterEvidenceHash=a.evidenceHash; r.counterEvidenceURI=a.uri;
      r.primaryDeadline=String(a.primaryDeadline); r.backupDeadline=String(a.backupDeadline); own(r).challenged++;
      votes.set(r.id,{tiers:[new Map(),new Map()],lastTier:0});
    } else if(name==='ResolverVoted') {
      if(r.status!=='challenged' || ![0,1].includes(Number(a.tier))) fail('Invalid resolver vote');
      const trace=votes.get(r.id)!,tier=Number(a.tier),resolver=a.resolver.toLowerCase();
      if(trace.resolution!==undefined || tier<trace.lastTier || BigInt(resolver)===0n
        || same(resolver,r.reviewer) || same(resolver,r.challenger!)
        || trace.tiers.some(t=>t.has(resolver)) || trace.tiers[tier].size>=3) fail('Invalid or duplicate resolver vote');
      trace.lastTier=tier; trace.tiers[tier].set(resolver,a.approved);
      if([...trace.tiers[tier].values()].filter(approved=>approved===a.approved).length>=2) trace.resolution=a.approved;
    } else if(name==='ChallengeResolved') {
      if(r.status!=='challenged')fail('Invalid or duplicate challenge resolution');
      const trace=votes.get(r.id)!;
      if(trace.resolution===undefined || trace.resolution!==a.approved) fail('Invalid challenge quorum resolution');
      delete trace.resolution;
      r.resolutionApproval=a.approved;r.status='resolved';
    } else {
      const challenged=r.status==='challenged'||r.status==='resolved';
      if(!['accepted','provisional','challenged','resolved'].includes(r.status) || !same(a.projectId,r.projectId) || !same(a.reviewer,r.reviewer)
        || a.challenged!==challenged || a.overturned!==(challenged && a.approved!==r.approval)
        || (a.timedOut && (r.status!=='accepted' || a.approved || a.fallbackUsed))
        || (!a.timedOut && r.status==='accepted') || (a.fallbackUsed && !challenged)
        || (r.status==='provisional' && a.approved!==r.approval)
        || (r.status==='resolved' && (a.approved!==r.resolutionApproval || a.fallbackUsed))
        || (r.status==='challenged' && !a.fallbackUsed)
        || a.reward!==(a.timedOut?0n:10_000_000n) || a.slash!==(a.timedOut?10_000_000n:0n)) fail('Invalid or duplicate final settlement');
      r.status=a.timedOut?'timedOut':'finalized'; r.finalApproval=a.approved; r.overturned=a.overturned;
      r.fallbackUsed=a.fallbackUsed; r.reward=String(a.reward); r.slash=String(a.slash);
      const c=own(r); c.finalized++; if(a.approved)c.approved++; else c.rejected++;
      if(a.timedOut)c.timedOut++; if(a.overturned)c.overturned++;
      c.earnedReward=String(BigInt(c.earnedReward)+a.reward); c.objectiveSlash=String(BigInt(c.objectiveSlash)+a.slash);
    }
  }
  if([...votes.values()].some(trace=>trace.resolution!==undefined)) fail('Missing challenge resolution after quorum vote');
  return {sourceKind:input.sourceKind,chainId:input.chainId,coordinator:input.coordinator,policyHash:input.policyHash,
    events:logs.length,reviews:[...reviews.values()],reputation:[...counts.values()].sort((a,b)=>a.reviewer.localeCompare(b.reviewer))};
}
export function unsignedChallenge(reviewId: string,evidenceHash: string,uri: string): Hex {
  if(!hash(reviewId)||BigInt(reviewId)===0n||!hash(evidenceHash)||BigInt(evidenceHash)===0n
    ||!uri.trim()||new TextEncoder().encode(uri).length>2048) fail(text().invalidChallenge);
  return encodeFunctionData({abi:phase4Abi,functionName:'challenge',args:[reviewId,evidenceHash,uri]});
}
export function phase4Eligibility(status:number,timestamp:bigint,challengeDeadline:bigint,primaryDeadline:bigint,backupDeadline:bigint) {
  if(![3,4,8].includes(status)||timestamp<0n) return {challenge:false,finalize:false,tier:null};
  return {challenge:status===3&&timestamp<=challengeDeadline,finalize:status===4?timestamp>backupDeadline&&timestamp>challengeDeadline:timestamp>challengeDeadline,
    tier:status===4&&timestamp<=backupDeadline?(timestamp<=primaryDeadline?'primary':'backup'):null};
}
