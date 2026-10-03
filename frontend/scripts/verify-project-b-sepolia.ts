import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createPublicClient, decodeEventLog, getAddress, http, keccak256, toBytes} from 'viem';
import {sepolia} from 'viem/chains';
import {milestoneEscrowAbi, mockUSDCAbi} from '../src/blockchain/abi';
import {projectIdFor, projectRegistryAbi} from '../src/blockchain/registry';

const rpc = process.argv[process.argv.indexOf('--rpc-url') + 1];
if (!rpc?.startsWith('https://')) throw new Error('Provide --rpc-url <Sepolia HTTPS RPC>');
const client = createPublicClient({chain: sepolia, transport: http(rpc)});
const registry = getAddress('0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e');
const creator = getAddress('0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce');
const reviewer = getAddress('0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69');
const token = getAddress('0xB6e887c91aEE5bF543545ccdF2Df717844ECd609');
const hash = '0x74c87adb0514979cd47142d3b21120065032bd0d1f2b5023111bed632b76e5b6';
const projectId = projectIdFor(creator, 'phase2-sepolia-b');
const metadataURI = 'ipfs://bafkreiayzkcpz75hzqjzqs75h6auhnbfjflhg4uhcq6mkroy4en3zy3iri';
const bytes = readFileSync(resolve(import.meta.dirname, '../../docs/metadata/phase2-sepolia/project-b-v1.json'));
const metadataHash = keccak256(bytes);
const criteria = (JSON.parse(bytes.toString()) as {milestones: {criteria: string}[]}).milestones;
const [chainId, tx, receipt] = await Promise.all([client.getChainId(), client.getTransaction({hash}), client.getTransactionReceipt({hash})]);
function check(ok: unknown, label: string): asserts ok { if (!ok) throw new Error(`FAIL: ${label}`); }
check(chainId === 11155111, 'chain');
check(receipt.status === 'success' && receipt.blockNumber === 11794357n, 'receipt');
check(tx.from.toLowerCase() === creator.toLowerCase() && tx.value === 0n, 'sender/value');
check(receipt.logs.length >= 1, 'logs');
const eventLog = receipt.logs.find(log => log.address.toLowerCase() === registry.toLowerCase());
check(eventLog, 'Registry event log');
const event = decodeEventLog({abi: projectRegistryAbi, ...eventLog});
check(event.eventName === 'ProjectCreated', 'event type');
check(event.args.projectId === projectId && event.args.creator.toLowerCase() === creator.toLowerCase(), 'event project/creator');
check(event.args.metadataHash === metadataHash && event.args.metadataURI === metadataURI, 'event metadata');
const escrow = getAddress(event.args.escrow);
const at = receipt.blockNumber;
const readRegistry = (functionName: 'fundingToken' | 'projectCount' | 'projectIdAt' | 'getProject' | 'projectIdByEscrow', args?: readonly unknown[]) =>
  client.readContract({address: registry, abi: projectRegistryAbi, functionName, args, blockNumber: at} as never);
const [liveToken, count, firstId, secondId, record, reverse, code] = await Promise.all([
  readRegistry('fundingToken'), readRegistry('projectCount'), readRegistry('projectIdAt', [0n]), readRegistry('projectIdAt', [1n]),
  readRegistry('getProject', [projectId]), readRegistry('projectIdByEscrow', [escrow]), client.getCode({address: escrow, blockNumber: at}),
]);
check(liveToken === token && count === 2n && firstId === projectIdFor(creator, 'phase2-sepolia-a')
  && secondId === projectId && reverse === projectId && !!code, 'Registry/escrow code');
const project = record as {creator: string; escrow: string; slugHash: string; metadataHash: string; metadataURI: string};
check(project.creator.toLowerCase() === creator.toLowerCase() && project.escrow.toLowerCase() === escrow.toLowerCase(), 'Registry record');
check(project.slugHash === keccak256(toBytes('phase2-sepolia-b')) && project.metadataHash === metadataHash && project.metadataURI === metadataURI, 'Registry metadata');
const readEscrow = (functionName: string, args?: readonly unknown[]) => client.readContract({address: escrow, abi: milestoneEscrowAbi, functionName, args, blockNumber: at} as never);
const names = ['creator', 'reviewer', 'fundingToken', 'fundingGoal', 'fundingDeadline', 'reviewPeriod', 'retryPeriod', 'projectState', 'currentMilestoneId', 'totalContributed', 'totalReleaseCredited', 'creatorWithdrawable', 'totalCreatorWithdrawn', 'refundPool', 'remainingRefundPool', 'remainingRefundPrincipal', 'totalRefunded', 'milestoneCount'] as const;
const values = await Promise.all(names.map(name => readEscrow(name)));
const state = Object.fromEntries(names.map((name, i) => [name, values[i]]));
check(state.creator === creator && state.reviewer === reviewer && state.fundingToken === token, 'escrow roles/token');
check(state.fundingGoal === 1000000000n && state.fundingDeadline === 1791244800n && state.reviewPeriod === 172800n && state.retryPeriod === 259200n, 'escrow funding/time terms');
check(state.projectState === 0 && state.currentMilestoneId === 0n && state.milestoneCount === 2n, 'initial state/count');
for (const name of names.slice(9, 17)) check(state[name] === 0n, `initial ${name}`);
const milestones = await Promise.all([readEscrow('getMilestone', [0n]), readEscrow('getMilestone', [1n])]) as {allocation: bigint; submissionDeadline: bigint; reviewDeadline: bigint; retryDeadline: bigint; rejectionCount: number; criteriaHash: string; evidenceHash: string; evidenceURI: string; state: number}[];
for (let i = 0; i < 2; i++) {
  const m = milestones[i];
  check(m.allocation === [300000000n, 700000000n][i] && m.submissionDeadline === [1792454400n, 1793664000n][i], `milestone ${i} allocation/deadline`);
  check(m.criteriaHash === keccak256(toBytes(criteria[i].criteria)), `milestone ${i} criteria`);
  check(m.reviewDeadline === 0n && m.retryDeadline === 0n && m.rejectionCount === 0 && m.evidenceHash === `0x${'00'.repeat(32)}` && m.evidenceURI === '' && m.state === 0, `milestone ${i} initial state`);
}
const tokenBalance = await client.readContract({address: token, abi: mockUSDCAbi, functionName: 'balanceOf', args: [escrow], blockNumber: at});
check(tokenBalance === 0n, 'initial escrow token balance');
console.log(JSON.stringify({status: 'PASS', txHash: hash, blockNumber: at.toString(), txTo: tx.to, sender: tx.from, valueWei: tx.value.toString(), gasUsed: receipt.gasUsed.toString(), registry, projectId, escrow, metadataURI, metadataHash, metadataBytes: bytes.length, registryProjectCount: String(count), token, tokenBalance: String(tokenBalance), state: Object.fromEntries(Object.entries(state).map(([k,v]) => [k, String(v)])), milestones: milestones.map(m => Object.fromEntries(Object.entries(m).map(([k,v]) => [k, String(v)])))}));
