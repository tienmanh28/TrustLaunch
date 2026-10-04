import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {createPublicClient, http, decodeFunctionData, decodeAbiParameters, parseAbi, keccak256, toBytes, type Hex} from 'viem';
import {sepolia} from 'viem/chains';
import {projectRegistryAbi, projectIdFor, verifyProjectMetadata} from '../src/blockchain/registry';
import {milestoneEscrowAbi, mockUSDCAbi} from '../src/blockchain/abi';

// Strictly read-only: event discovery, receipt, calldata and contract readback.
const root = resolve(import.meta.dirname, '../..');
const prepPath = resolve(root, 'docs/evidence/phase2-project-c/preparation-2026-10-05.json');
const prep = JSON.parse(readFileSync(prepPath, 'utf8'));
const evidencePath = resolve(root, 'docs/evidence/phase2-project-c/post-transaction-2026-10-05.json');
const expected = prep.finalPreflight.input;
const bytes = readFileSync(resolve(root, prep.metadataSource));
const check = (ok: unknown, label: string) => {if (!ok) throw new Error('FAIL: ' + label);};
check(bytes.length === 403 && bytes.at(-1) !== 10 && keccak256(bytes) === prep.metadataHash, 'canonical bytes');
verifyProjectMetadata(bytes, prep.metadataHash);
const fetcher: typeof fetch = async (url, init = {}) => {
  const body = String(init.body ?? '');
  const args = ['--silent', '--show-error', '--max-time', '25', '--write-out', '\n%{http_code}', String(url)];
  if (init.body != null) args.push('--header', 'Content-Type: application/json', '--data-binary', '@-');
  const result = spawnSync('curl', args, {input: body, maxBuffer: 4000000});
  if (result.status !== 0) throw new Error('Read-only transport failure: curl ' + result.status);
  const output = result.stdout; const split = output.lastIndexOf(10);
  return new Response(output.subarray(0, split), {status: Number(output.subarray(split + 1).toString())});
};
const rpc = 'https://ethereum-sepolia-rpc.publicnode.com';
const client = createPublicClient({chain: sepolia, transport: http(rpc, {fetchFn: fetcher, retryCount: 0, timeout: 30000})});
const registry = prep.registry;
const id = projectIdFor(prep.creator, expected.slug);
check(id === prep.projectIdExpected, 'deterministic expected ID');
check(await client.getChainId() === 11155111, 'Sepolia chain');
const latest = await client.getBlock();
const fromBlock = BigInt(prep.finalPreflight.block);
let events: Awaited<ReturnType<typeof client.getContractEvents>> = [];
for (let from = fromBlock; from <= latest.number; from += 2000n) {
  const to = from + 1999n > latest.number ? latest.number : from + 1999n;
  const found = await client.getContractEvents({address: registry, abi: projectRegistryAbi, eventName: 'ProjectCreated', args: {projectId: id, creator: prep.creator}, fromBlock: from, toBlock: to, strict: true});
  events.push(...found);
}
check(events.length === 1, 'exactly one authoritative ProjectCreated event');
const event: any = events[0];
const hash = event.transactionHash as Hex;
// Full hash comes from the real event, never reconstructed from screenshot text.
writeFileSync(evidencePath, JSON.stringify({status:'TRANSACTION_DISCOVERED', txHash:hash, hashSource:'Sepolia Registry ProjectCreated log filtered by exact expected projectId/creator', event, userReportedHashFragment:'0x1be17...a5dd8', phase2Status:'IN_PROGRESS'}, (_,v)=>typeof v==='bigint'?String(v):v,2)+'\n');
console.log('Discovered full transaction hash: ' + hash);
const supplied = process.argv[2];
if (supplied) check(supplied.toLowerCase() === hash.toLowerCase(), 'user-provided full hash matches event');
check(hash.startsWith('0x1be17') && hash.endsWith('a5dd8'), 'user-reported hash fragment corroboration');
const tx = await client.getTransaction({hash});
const receipt = await client.getTransactionReceipt({hash});
check(receipt.status === 'success', 'successful receipt');
check(tx.from.toLowerCase() === prep.creator.toLowerCase() && tx.value === 0n, 'transaction sender/value');
check(receipt.from.toLowerCase() === prep.creator.toLowerCase() && receipt.to?.toLowerCase() === tx.to?.toLowerCase(), 'receipt sender/outer target');
check(receipt.blockNumber === event.blockNumber && receipt.blockHash === event.blockHash && receipt.logs.some(l => l.logIndex === event.logIndex && l.transactionHash === hash && l.address.toLowerCase() === registry.toLowerCase()), 'event present in mined receipt');
const outerToMatchesRegistry = tx.to?.toLowerCase() === registry.toLowerCase();
let registryCalldata = tx.input;
let wrapper: any = null;
if (!outerToMatchesRegistry) {
  check(tx.to?.toLowerCase() === '0xdb9b1e94b5b69df7e401ddbede43491141047db3', 'known MetaMask DelegationManager target');
  const wrapped = decodeFunctionData({abi: parseAbi(['function redeemDelegations(bytes[] permissionContexts, bytes32[] modes, bytes[] executionCallDatas)']), data: tx.input});
  check(wrapped.functionName === 'redeemDelegations', 'outer wrapper function');
  const [contexts, modes, executions] = wrapped.args!;
  check(contexts.length === 1 && modes.length === 1 && executions.length === 1 && modes[0] === `0x${'00'.repeat(32)}`, 'single-call default execution mode');
  const execution = executions[0];
  // ERC-7579 single execution: packed address(20), uint256(32), calldata.
  const innerTarget = '0x' + execution.slice(2,42);
  const innerValue = BigInt('0x' + execution.slice(42,106));
  registryCalldata = ('0x' + execution.slice(106)) as Hex;
  check(innerTarget.toLowerCase() === registry.toLowerCase() && innerValue === 0n, 'actual inner Registry target/value');
  const [delegations] = decodeAbiParameters([{type:'tuple[]',components:[{name:'delegate',type:'address'},{name:'delegator',type:'address'},{name:'authority',type:'bytes32'},{name:'caveats',type:'tuple[]',components:[{name:'enforcer',type:'address'},{name:'terms',type:'bytes'},{name:'args',type:'bytes'}]},{name:'salt',type:'uint256'},{name:'signature',type:'bytes'}]}],contexts[0]);
  check(delegations.length===1 && delegations[0].delegate.toLowerCase()===prep.creator.toLowerCase() && delegations[0].delegator.toLowerCase()===prep.creator.toLowerCase(),'Creator self-delegation');
  const creatorCode = await client.getCode({address:prep.creator,blockNumber:receipt.blockNumber});
  wrapper = {functionName:wrapped.functionName,outerTo:tx.to,outerToMatchesRegistry:false,innerTarget,innerValueWei:innerValue,mode:modes[0],innerCalldata:registryCalldata,delegator:delegations[0].delegator,delegate:delegations[0].delegate,creatorCodeAtReceipt:creatorCode,sources:['https://github.com/MetaMask/delegation-framework/blob/v1.3.0/src/DelegationManager.sol','https://github.com/MetaMask/delegation-framework/blob/main/documents/Deployments.md'],acceptanceDiscrepancy:'Literal tx.to == Registry is NOT satisfied; effective inner call targets Registry. Requires explicit acceptance of smart-account wrapper semantics, not force-matching.'};
}
const decoded = decodeFunctionData({abi: projectRegistryAbi, data: registryCalldata});
check(decoded.functionName === 'createProject', 'function');
const input: any = decoded.args![0];
for (const key of ['slug','reviewer','fundingGoal','fundingDeadline','reviewPeriod','retryPeriod','metadataHash','metadataURI']) check(String(input[key]).toLowerCase() === String(expected[key]).toLowerCase(), 'calldata ' + key);
check(input.milestones.length === 2, 'calldata milestone count');
for (let i=0;i<2;i++) for (const key of ['allocation','submissionDeadline','criteriaHash']) check(String(input.milestones[i][key]) === String(expected.milestones[i][key]), `calldata milestone ${i} ${key}`);
const args = event.args;
check(args.projectId === id && args.creator.toLowerCase() === prep.creator.toLowerCase(), 'event ID/creator');
check(args.slugHash === keccak256(toBytes(expected.slug)) && args.metadataHash === prep.metadataHash && args.metadataURI === prep.metadataURI, 'event identity/metadata');
const escrow = args.escrow;
check(escrow !== '0x0000000000000000000000000000000000000000', 'nonzero actual escrow');
const snapshots: any[] = [];
for (const blockNumber of [receipt.blockNumber, latest.number]) {
  const readRegistry = (functionName: string, args?: any[]) => client.readContract({address: registry, abi: projectRegistryAbi, functionName, args, blockNumber} as never);
  const record: any = await readRegistry('getProject', [id]);
  check(record.creator.toLowerCase() === prep.creator.toLowerCase() && record.escrow.toLowerCase() === escrow.toLowerCase(), 'stored creator/actual escrow');
  check(record.slugHash === args.slugHash && record.metadataHash === prep.metadataHash && record.metadataURI === prep.metadataURI, 'stored metadata/slug');
  check(await readRegistry('projectIdByEscrow', [escrow]) === id, 'reverse escrow mapping');
  const token = await readRegistry('fundingToken') as `0x${string}`;
  check(token.toLowerCase() === prep.token.toLowerCase(), 'Registry funding token');
  const code = await client.getCode({address: escrow, blockNumber});
  check(code && code !== '0x', 'actual escrow deployed code');
  const readEscrow = (functionName: string, args?: any[]) => client.readContract({address: escrow, abi: milestoneEscrowAbi, functionName, args, blockNumber} as never);
  const names = ['creator','reviewer','fundingToken','fundingGoal','fundingDeadline','reviewPeriod','retryPeriod','projectState','currentMilestoneId','totalContributed','totalReleaseCredited','creatorWithdrawable','totalCreatorWithdrawn','refundPool','remainingRefundPool','remainingRefundPrincipal','totalRefunded','milestoneCount'];
  const state: any = {};
  // Reads share one explicit block; bounded parallel RPC for independent fields.
  const settled = await Promise.allSettled(names.map(n => readEscrow(n)));
  for (let i=0;i<names.length;i++) {const r=settled[i]; if(r.status==='rejected') throw r.reason; state[names[i]]=r.value;}
  check(state.creator.toLowerCase() === prep.creator.toLowerCase() && state.reviewer.toLowerCase() === prep.reviewer.toLowerCase() && state.fundingToken.toLowerCase() === prep.token.toLowerCase(), 'escrow roles/token');
  for (const key of ['fundingGoal','fundingDeadline','reviewPeriod','retryPeriod']) check(String(state[key]) === expected[key], 'escrow ' + key);
  check(state.projectState === 0 && state.currentMilestoneId === 0n && state.milestoneCount === 2n, 'new Funding state');
  for (const n of names.slice(9,17)) check(state[n] === 0n, 'zero initial accounting ' + n);
  const milestones: any[] = [];
  for(let i=0;i<2;i++) {
    const m: any = await readEscrow('getMilestone',[BigInt(i)]);
    for(const key of ['allocation','submissionDeadline','criteriaHash']) check(String(m[key]) === expected.milestones[i][key], `stored milestone ${i} ${key}`);
    check(m.reviewDeadline===0n && m.retryDeadline===0n && m.rejectionCount===0 && m.evidenceHash===`0x${'00'.repeat(32)}` && m.evidenceURI==='' && m.state===0,'initial milestone state');
    milestones.push(m);
  }
  const tokenBalance = await client.readContract({address: token, abi: mockUSDCAbi, functionName:'balanceOf',args:[escrow],blockNumber} as never);
  check(tokenBalance === 0n,'zero escrow token balance');
  const count: any = await readRegistry('projectCount');
  const ids: any[]=[];
  for(let i=0n;i<count;i++) ids.push(await readRegistry('projectIdAt',[i]));
  check(ids.includes(id),'live Registry discovery includes C');
  snapshots.push({status:'PASS',blockNumber,record,reverseMappingVerified:true,escrowCodePresent:true,state,milestones,tokenBalance,registryProjectCount:count,registryProjectIds:ids});
}
const gateway = `https://gateway.pinata.cloud/ipfs/${prep.metadataCID}`;
const response = await fetcher(gateway);
check(response.ok,'public metadata HTTP success');
const returned = Buffer.from(await response.arrayBuffer());
check(returned.length===403 && returned.equals(bytes) && returned.at(-1)!==10 && keccak256(returned)===prep.metadataHash,'fresh public metadata exact equality/hash');
const evidence = {status:'ON_CHAIN_READBACK_METADATA_PASS_ACCEPTANCE_PENDING',checkedAt:new Date().toISOString(),chainId:11155111,rpc,txHash:hash,hashSource:'Authoritative Sepolia ProjectCreated log; exact projectId/creator filter; full user-provided hash matched',userReportedHashFragment:'0x1be17...a5dd8',hashFragmentMatches:true,receipt:{status:receipt.status,blockNumber:receipt.blockNumber,blockHash:receipt.blockHash,transactionIndex:receipt.transactionIndex,gasUsed:receipt.gasUsed,effectiveGasPrice:receipt.effectiveGasPrice,from:receipt.from,to:receipt.to,logs:receipt.logs},transaction:{from:tx.from,to:tx.to,outerToMatchesRegistry,valueWei:tx.value,calldata:tx.input,functionName:decoded.functionName,input,wrapper},event:{address:event.address,blockNumber:event.blockNumber,logIndex:event.logIndex,transactionHash:hash,args},projectId:id,actualEscrow:escrow,predictedEscrow:prep.finalPreflight.simulationResult.predictedEscrow,actualMatchesPrediction:escrow.toLowerCase()===prep.finalPreflight.simulationResult.predictedEscrow.toLowerCase(),snapshots,publicMetadata:{status:'PASS',gateway,httpStatus:response.status,bytes:returned.length,hash:keccak256(returned),byteForByteEqual:true,trailingNewline:false,cid:prep.metadataCID,uri:prep.metadataURI},phase2Status:'IN_PROGRESS',missingEvidence:['production live list/manual refresh','production detail from list','production direct deep-link in new tab','production F5/reload','actual user-wallet selected account after reload','actual user-wallet chainId after reload',...(!outerToMatchesRegistry?['acceptance resolution: outer tx.to is DelegationManager; verified inner target is Registry']:[])]};
const json = (v:unknown)=>JSON.stringify(v,(_,v)=>typeof v==='bigint'?String(v):v,2)+'\n';
writeFileSync(evidencePath,json(evidence));
prep.projectCTransaction='CONFIRMED_SUCCESS';prep.phase2Status='IN_PROGRESS';prep.status='POST_TRANSACTION_ON_CHAIN_PASS_BROWSER_PENDING';prep.signingGate='COMPLETED_BY_USER';prep.postTransactionEvidence='docs/evidence/phase2-project-c/post-transaction-2026-10-05.json';prep.actualTransactionHash=hash;prep.actualEscrow=escrow;writeFileSync(prepPath,json(prep));
console.log(json({status:evidence.status,txHash:hash,blockNumber:receipt.blockNumber,projectId:id,actualEscrow:escrow,metadata:evidence.publicMetadata,missingEvidence:evidence.missingEvidence}));
