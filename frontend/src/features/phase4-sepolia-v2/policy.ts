import {encodeAbiParameters, getContractAddress, isAddress, keccak256, parseAbiParameters, type Address, type Hex} from 'viem';

export const CHAIN_ID=11155111;
export const GENESIS='0x25a5cc106eea7138acab33231d7160d69cb777ee0c2c553fcddf5138993e6dd9' as Hex;
export const FAMILY='trustlaunch-phase4-candidate-v2';
export const same=(a:unknown,b:unknown)=>typeof a==='string'&&typeof b==='string'&&a.toLowerCase()===b.toLowerCase();
export const digest=(x:unknown):x is Hex=>typeof x==='string'&&/^0x[0-9a-fA-F]{64}$/.test(x)&&BigInt(x)!==0n;
export const validAddress=(x:unknown):x is Address=>typeof x==='string'&&isAddress(x)&&BigInt(x)!==0n;
export const uint=(x:unknown)=>typeof x==='string'&&/^(0|[1-9]\d*)$/.test(x);
export interface Resolver {slot:string;identity:string|null;address:Address|null;classification:'OWNER_CONTROLLED_TESTNET'|'INDEPENDENCE_ATTESTED';attestation:string|null}
export interface PilotPolicy {
  schema:'trustlaunch.phase4.sepolia-pilot-policy.v1';chainId:11155111;genesisHash:Hex;
  family:typeof FAMILY;scope:'sepolia-owner-pilot';
  economics:{initialSupply:string;challengeBond:string;challengePeriod:string;primaryPeriod:string;backupPeriod:string;fallbackRule:0|1;reviewPeriod:string;retryPeriod:string;goal:string;allocations:string[]};
  roles:{deployer:Address|null;creator:Address|null;reviewer:Address|null;challenger:Address|null;contributor:Address|null;finalizer:Address|null};
  accountExecution:{mode:'DIRECT_EIP1559';expectedCodeByAddress:Record<string,Hex>;allowDelegationChange:false;allowWalletBatching:false};
  resolvers:{primary:Resolver[];backup:Resolver[]};rpcUrl:string|null;evidenceBaseUrl:string|null;
  resolverModel:{quorumPerTier:2;membersPerTier:3;independenceClaim:false};
  gas:{maxFeePerGas:string;maxPriorityFeePerGas:string;totalGas:string;totalCostWei:string;tokenDeployGas:string;coordinatorDeployGas:string;projectGas:string;actionGas:string};
  resolverFunding:{perWalletTargetWei:string;initialTargetWei:string;totalTransferCapWei:string;campaignOutflowCapWei:string;transferGasCap:string};
  resolverSelection:{decisionId:string;source:string;model:string;historicalC2R2ReuseAllowed:false;independenceClaim:false};
  formalTransition:{amendmentSHA256:string;approvalGranted:false};
  execution:{approvalGranted:false;broadcastGranted:false;productionAllowed:false;privateKeysAllowed:false};
}
export function policyMissing(p:PilotPolicy):string[]{
  const missing:string[]=[];
  for(const [k,v] of Object.entries(p.roles))if(!validAddress(v))missing.push('roles.'+k);
  for(const tier of ['primary','backup'] as const)for(const [i,r] of p.resolvers[tier].entries()){
    if(!r.identity?.trim())missing.push(`resolvers.${tier}.${i}.identity`);
    if(!validAddress(r.address))missing.push(`resolvers.${tier}.${i}.address`);
    if(r.classification==='INDEPENDENCE_ATTESTED'&&!r.attestation?.trim())missing.push(`resolvers.${tier}.${i}.attestation`);
  }
  if(!p.rpcUrl)missing.push('rpcUrl');if(!p.evidenceBaseUrl)missing.push('evidenceBaseUrl');return missing;
}
export function validateBasePolicy(p:PilotPolicy,allowMissing=false){
  if(p.schema!=='trustlaunch.phase4.sepolia-pilot-policy.v1'||p.chainId!==CHAIN_ID||p.genesisHash!==GENESIS||p.family!==FAMILY||p.scope!=='sepolia-owner-pilot')throw Error('Wrong pilot domain');
  if(p.execution?.productionAllowed!==false||p.execution.privateKeysAllowed!==false)throw Error('Production/private keys forbidden');
  if(p.execution.approvalGranted!==false||p.execution.broadcastGranted!==false||p.formalTransition.approvalGranted!==false||p.formalTransition.amendmentSHA256!=='a6579d798ead94075815f0452abeaee7a02ed9d8358fd2a8fbd74fed4eac62b3')throw Error('Proposal must not infer governance approval');
  if(p.resolverModel?.quorumPerTier!==2||p.resolverModel.membersPerTier!==3||p.resolverModel.independenceClaim!==false)throw Error('Pilot quorum and non-independence scope required');
  if(p.accountExecution?.mode!=='DIRECT_EIP1559'||p.accountExecution.allowDelegationChange!==false||p.accountExecution.allowWalletBatching!==false)throw Error('Only exact direct EIP-1559 envelopes allowed');
  for(const a of Object.values(p.roles).filter(validAddress)){const code=p.accountExecution.expectedCodeByAddress[a.toLowerCase()];if(code!=='0x'&&!/^0xef0100[0-9a-fA-F]{40}$/.test(code??''))throw Error('Sender code binding required');}
  if(p.resolvers.primary.length!==3||p.resolvers.backup.length!==3)throw Error('Exactly three primary and three backup resolvers required');
  for(const r of [...p.resolvers.primary,...p.resolvers.backup])if(!['OWNER_CONTROLLED_TESTNET','INDEPENDENCE_ATTESTED'].includes(r.classification))throw Error('Resolver independence classification required');
  const all=[...p.resolvers.primary,...p.resolvers.backup].map(r=>r.address).filter(validAddress);
  if(new Set(all.map(a=>a.toLowerCase())).size!==all.length)throw Error('Resolver roles overlap');
  const localActors=["f39fd6e51aad88f6f4ce6ab8827279cfffb92266", "70997970c51812dc3a010c7d01b50e0d17dc79c8", "3c44cdddb6a900fa2b585dd299e03d12fa4293bc", "90f79bf6eb2c4f870365e785982e1f101e93b906", "15d34aaf54267db7d7c367839aaf71a00a2c6a65", "9965507d1a55bcc2695c58ba16fb37d819b0a4dc", "976ea74026e726554db657fa54763abd0c3a0aa9", "14dc79964da2c08b23698b3d3cc7ca32193d9955", "23618e81e3f5cdf7f54c3d65f7fbc0abf5b21e8f", "a0ee7a142d267c1f36714e4a8f75612f20a79720", "bcd4042de499d14e55001ccbb24a551f3b954096", "71be63f3384f5fb98995898a86b02fb2426c5788"];
  for(const a of [...all,...Object.values(p.roles).filter(validAddress)])if(localActors.includes(a.slice(2).toLowerCase()))throw Error('Publicly known local test key address forbidden');
  for(const a of Object.values(p.roles).filter(validAddress))if(all.some(r=>same(a,r)))throw Error('Resolver cannot hold a pilot financial role');
  // The contract excludes the assigned reviewer from creator/contributor/challenger roles.
  // A contributor may challenge; reusing that wallet does not make it a resolver.
  if(validAddress(p.roles.reviewer)&&[p.roles.creator,p.roles.challenger,p.roles.contributor].some(a=>same(a,p.roles.reviewer)))throw Error('Reviewer financial conflict');
  if(validAddress(p.roles.creator)&&[p.roles.challenger,p.roles.contributor].some(a=>same(a,p.roles.creator)))throw Error('Pilot creator and contributor/challenger must differ');
  const e=p.economics;
  for(const v of [e.initialSupply,e.challengeBond,e.challengePeriod,e.primaryPeriod,e.backupPeriod,e.reviewPeriod,e.retryPeriod,e.goal,...e.allocations,...Object.values(p.gas)])if(!uint(v)||BigInt(v)<=0n)throw Error('Positive decimal integer required');
  for(const v of [e.challengePeriod,e.primaryPeriod,e.backupPeriod,e.reviewPeriod,e.retryPeriod])if(BigInt(v)>2n**64n-1n)throw Error('Period outside uint64');
  if(![0,1].includes(e.fallbackRule)||BigInt(e.reviewPeriod)<=86400n||e.allocations.length!==2||e.allocations.reduce((n,v)=>n+BigInt(v),0n)!==BigInt(e.goal)||BigInt(e.goal)>2n**128n-1n)throw Error('Invalid economics/deadlines');
  if(BigInt(p.gas.maxPriorityFeePerGas)>BigInt(p.gas.maxFeePerGas)||BigInt(p.gas.totalGas)*BigInt(p.gas.maxFeePerGas)>BigInt(p.gas.totalCostWei))throw Error('Gas budget does not bound aggregate cost');
  for(const v of Object.values(p.resolverFunding))if(!uint(v)||BigInt(v)<=0n)throw Error('Invalid resolver gas funding cap');
  if(BigInt(p.resolverFunding.totalTransferCapWei)+BigInt(p.gas.totalCostWei)>BigInt(p.resolverFunding.campaignOutflowCapWei))throw Error('Campaign outflow cap exceeded');
  for(const gas of [p.gas.tokenDeployGas,p.gas.coordinatorDeployGas,p.gas.projectGas,p.gas.actionGas])if(BigInt(gas)>BigInt(p.gas.totalGas))throw Error('Per transaction gas exceeds campaign cap');
  for(const v of [p.rpcUrl,p.evidenceBaseUrl])if(v){const u=new URL(v);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw Error('Public credential-free HTTPS endpoints required');}
  const missing=policyMissing(p);if(missing.length&&!allowMissing)throw Error('Missing Owner inputs: '+missing.join(', '));return missing;
}
export function predictAddresses(deployer:Address,nonce:bigint){
  const token=getContractAddress({from:deployer,nonce});
  const coordinator=getContractAddress({from:deployer,nonce:nonce+1n});
  return {token,coordinator,staking:getContractAddress({from:coordinator,nonce:1n}),factory:getContractAddress({from:coordinator,nonce:2n})};
}
export function computePolicyHash(p:PilotPolicy,coordinator:Address,token:Address):Hex{
  const e=p.economics;return keccak256(encodeAbiParameters(parseAbiParameters('string,uint256,address,address,uint256,uint64,uint64,uint64,uint8,address[3],address[3],uint256,uint256,uint256'),
    [FAMILY,BigInt(CHAIN_ID),coordinator,token,BigInt(e.challengeBond),BigInt(e.challengePeriod),BigInt(e.primaryPeriod),BigInt(e.backupPeriod),e.fallbackRule,p.resolvers.primary.map(r=>r.address!) as [Address,Address,Address],p.resolvers.backup.map(r=>r.address!) as [Address,Address,Address],10000000n,100000000n,10000000n]));
}

export const DECISION_ID='P4-SEPOLIA-SIX-NEW-20261028-v2';
export const RESOLVER_SLOTS=['P1','P2','P3','B1','B2','B3'] as const;
const retiredResolverProposals=['0x719da07750a75bf28575bd4c9e509cb33a30554b','0xd1ad45e229b42738cf44c31b6c4ed98195cbd355'];
export function validatePolicy(p:PilotPolicy,allowMissing=false){
  const missing=validateBasePolicy(p,allowMissing);
  const selection=p.resolverSelection;
  if(selection?.decisionId!==DECISION_ID||selection.model!=='SIX_NEW_OWNER_CONTROLLED_TESTNET'||selection.historicalC2R2ReuseAllowed!==false||selection.independenceClaim!==false)throw Error('Six new Owner-controlled testnet resolver scope required');
  for(const [i,r] of [...p.resolvers.primary,...p.resolvers.backup].entries()){
    if(r.slot!==RESOLVER_SLOTS[i]||r.identity!=='TL-P4-Resolver-'+RESOLVER_SLOTS[i]||r.classification!=='OWNER_CONTROLLED_TESTNET')throw Error('Exact dedicated resolver slot and wallet label required');
    if(validAddress(r.address)&&retiredResolverProposals.includes(r.address.toLowerCase()))throw Error('Historical C2/R2 resolver reuse forbidden by Owner');
    if(validAddress(r.address)&&(p.accountExecution.expectedCodeByAddress[r.address.toLowerCase()]??'0x')!=='0x')throw Error('Dedicated resolver must have empty EOA code');
  }
  const frozen={initialSupply:'10000000000',challengeBond:'10000000',challengePeriod:'3600',primaryPeriod:'3600',backupPeriod:'3600',fallbackRule:1,reviewPeriod:'90000',retryPeriod:'3600',goal:'100000000'};
  for(const [k,v] of Object.entries(frozen))if((p.economics as any)[k]!==v)throw Error('Candidate economics changed; a revised Owner decision is required');
  if(p.economics.allocations.join(',')!=='40000000,60000000')throw Error('Candidate allocations changed');
  const f=p.resolverFunding;
  if(f.initialTargetWei!=='6000000000000000'||f.perWalletTargetWei!=='10000000000000000'||f.totalTransferCapWei!=='40000000000000000'||f.campaignOutflowCapWei!=='780000000000000000'||BigInt(f.initialTargetWei)*6n>BigInt(f.totalTransferCapWei))throw Error('Six-wallet funding plan exceeds proposed caps');
  if(p.gas.maxFeePerGas!=='2000000000'||p.gas.maxPriorityFeePerGas!=='1000000000'||p.gas.totalGas!=='370000000'||p.gas.totalCostWei!=='740000000000000000')throw Error('Candidate aggregate gas authority changed');
  return missing;
}
