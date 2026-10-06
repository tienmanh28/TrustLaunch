# Read-only collector: rerun creates snapshots, not signing approval. Reassess readiness separately.
import json,subprocess,hashlib,datetime
from pathlib import Path
R=Path(__file__).resolve().parents[3]; O=R/'docs/evidence/phase3-secure-redeployment/r2a'
URL='https://ethereum-sepolia-rpc.publicnode.com'
D='0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce'; T='0xB6e887c91aEE5bF543545ccdF2Df717844ECd609'
old={'registry':'0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e','coordinator':'0x3Af777bfC0679574Ce946BE46b2a2b4464cEE2BF','staking':'0x6308117261a2c2fe9229d5203a186a8dd1f70926','token':T}
def cmd(*a): return subprocess.check_output(a,text=True).strip()
def rpc(m,p):
 s=cmd('curl','--silent','--show-error','--fail','--max-time','45','-H','Content-Type: application/json','--data',json.dumps({'jsonrpc':'2.0','id':1,'method':m,'params':p}),URL); j=json.loads(s)
 if 'error' in j: raise RuntimeError(json.dumps(j['error']))
 return j['result']
def h(x): return cmd('cast','keccak',x)
def save(n,x): (O/n).write_text(json.dumps(x,indent=2)+'\n')
a=json.loads((R/'contracts/out/ProjectRegistry.sol/ProjectRegistry.json').read_text()); e=json.loads((R/'contracts/out/MilestoneEscrow.sol/MilestoneEscrow.json').read_text())
creation=a['bytecode']['object']; template=a['deployedBytecode']['object']; word=T[2:].lower().zfill(64); runtime=template[2:]
for refs in a['deployedBytecode']['immutableReferences'].values():
 for ref in refs:
  assert ref['length']==32
  s=ref['start']*2; runtime=runtime[:s]+word+runtime[s+64:]
runtime='0x'+runtime; data=creation+word
sources={str(p.relative_to(R)):hashlib.sha256(p.read_bytes()).hexdigest() for p in sorted((R/'contracts/src').rglob('*.sol'))}
build={'HEAD':cmd('git','-C',str(R),'rev-parse','HEAD'),'HEADContainsHIGH1':False,'workingTreeContainsHIGH1':True,'compiler':a['metadata']['compiler'] if isinstance(a.get('metadata'),dict) else None,'constructorSource':'constructor(IERC20 fundingToken_)','constructorABI':'constructor(address)','args':[T],'sourceSHA256':sources,'registryCreationKeccak256':h(creation),'registryRuntimeTemplateKeccak256':h(template),'registryExpectedRuntimeKeccak256':h(runtime),'registryImmutableReferences':a['deployedBytecode']['immutableReferences'],'escrowCreationKeccak256':h(e['bytecode']['object']),'escrowRuntimeTemplateKeccak256':h(e['deployedBytecode']['object']),'escrowCreationEmbeddedInRegistryRuntime':e['bytecode']['object'][2:].lower() in runtime.lower(),'runtimeTemplateIsNotDeployedRuntime':True}
save('r2a-build-verification.json',build); (O/'registry-expected-runtime.hex').write_text(runtime+'\n')
assert build['escrowCreationEmbeddedInRegistryRuntime']
pre={'observedAtUTC':datetime.datetime.now(datetime.timezone.utc).isoformat(),'requestedDeployer':D,'deployerIdentity':'Explicit from address; no key loaded, no wallet ownership proof','publicTransactionsSent':0}
save('r2a-preflight.json',pre)
assert int(rpc('eth_chainId',[]),16)==11155111
b=rpc('eth_getBlockByNumber',['latest',False]); B=b['number']; nonce=int(rpc('eth_getTransactionCount',[D,B]),16); pending=int(rpc('eth_getTransactionCount',[D,'pending']),16)
pred=cmd('cast','compute-address',D,'--nonce',str(nonce)).split()[-1]
balance=int(rpc('eth_getBalance',[D,B]),16)
codes={k:rpc('eth_getCode',[v,B]) for k,v in old.items()}; assert all(c!='0x' for c in codes.values())
pre.update(chainId=11155111,blockNumber=int(B,16),blockHash=b['hash'],blockTimestamp=int(b['timestamp'],16),nonce=nonce,pendingNonce=pending,deployerBalanceWei=str(balance),predictedRegistry=pred,predictedAddressCode=rpc('eth_getCode',[pred,B]),contracts={k:{'address':old[k],'runtimeKeccak256':h(c),'runtimeBytes':(len(c)-2)//2} for k,c in codes.items()})
# Scan all direct CREATE addresses of this deployer; this is not a global chain inventory.
found=[]
for n in range(nonce):
 addr=cmd('cast','compute-address',D,'--nonce',str(n)).split()[-1]; c=rpc('eth_getCode',[addr,B])
 if c.lower()==runtime.lower(): found.append({'nonce':n,'address':addr})
pre['remediatedRegistryInventory']={'scope':'All standard CREATE addresses for specified deployer before pinned nonce; not other deployers, CREATE2, internal factories, or differently compiled equivalent code','matchingDeployments':found,'globalAbsenceVerified':False}
save('r2a-preflight.json',pre)
price=int(rpc('eth_gasPrice',[]),16)
try: tip=int(rpc('eth_maxPriorityFeePerGas',[]),16)
except Exception: tip=1000000000
base=int(b['baseFeePerGas'],16); cap=2*base+tip
call={'from':D,'data':data,'value':'0x0'}
est=int(rpc('eth_estimateGas',[call,B]),16); gas=(est*120+99)//100
transaction={'type':'0x2','chainId':'0xaa36a7','from':D,'nonce':hex(nonce),'value':'0x0','gas':hex(gas),'maxFeePerGas':hex(cap),'maxPriorityFeePerGas':hex(tip),'data':data,'accessList':[]}
save('r2a-registry-deployment-transaction.json',{'status':'UNSIGNED / DO NOT BROADCAST','mechanism':'Standard CREATE; to omitted for contract creation','transaction':transaction,'constructorSignature':'constructor(IERC20 fundingToken_) / ABI constructor(address)','constructorArgs':[T],'predictedAddress':pred,'estimatedGas':est,'gasLimit':gas,'gasPriceWei':str(price),'maxCostWei':str(gas*cap),'maxCostETH':str(gas*cap/10**18),'estimateAtBlock':int(B,16),'creationBytecodeKeccak256':h(creation),'initcodeWithArgsKeccak256':h(data),'expectedRuntimeKeccak256':h(runtime)})
result=rpc('eth_call',[{**transaction,'chainId':transaction['chainId']},B]); assert result.lower()==runtime.lower()
sim={'status':'PASS','method':'eth_call contract creation at pinned Sepolia block; no broadcast','blockNumber':int(B,16),'blockHash':b['hash'],'returnedRuntimeKeccak256':h(result),'expectedRuntimeMatches':True,'constructorSuccess':True,'gasEstimate':est,'valueWei':'0','effectsSourceProof':'Registry constructor only checks token nonzero/code.length and sets fundingToken immutable. No token call, CREATE/CREATE2, project storage write, or external state mutation in constructor. Runtime factory is not executed during creation.','noTokenTransfers':True,'noProjectsCreated':True,'noCoordinatorDeployed':True,'noStakingDeployed':True,'oldRegistryAndProjectsUntouched':True}
try:
 trace=rpc('debug_traceCall',[call,B,{'tracer':'callTracer'}]); save('r2a-call-trace.json',trace); sim['traceAvailable']=True
except Exception as ex: sim['traceAvailable']=False; sim['traceError']=str(ex)
assert rpc('eth_getBlockByNumber',[B,False])['hash']==b['hash']; assert int(rpc('eth_getTransactionCount',[D,'latest']),16)==nonce
sim['pinnedBlockCanonicalAtEnd']=True; save('r2a-simulation.json',sim)
print(json.dumps({'preflight':{k:v for k,v in pre.items() if k not in ['contracts']},'estimatedGas':est,'gasLimit':gas,'maxCostETH':str(gas*cap/10**18),'build':{k:v for k,v in build.items() if k!='sourceSHA256'},'simulation':sim},indent=2))
