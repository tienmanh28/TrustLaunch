import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createPublicClient, getAddress, http, parseUnits, type Address, type Hex} from 'viem';
import {sepolia} from 'viem/chains';
import {buildRegistryCreateInput, fetchVerifiedProjectMetadata, projectIdFor, projectRegistryAbi, verifyProjectMetadata} from '../src/blockchain/registry';

const rpc = process.argv[process.argv.indexOf('--rpc-url') + 1];
if (!rpc?.startsWith('https://')) throw new Error('Provide --rpc-url <Sepolia HTTPS RPC>');
const root = resolve(import.meta.dirname, '../..');
const manifest = JSON.parse(readFileSync(resolve(root, 'contracts/deployments/sepolia/registry-manifest.json'), 'utf8')) as {
  chainId: number; fundingToken: Address; registry: {address: Address; blockNumber: number};
};
if (manifest.chainId !== sepolia.id) throw new Error('Registry manifest is not Sepolia');
const client = createPublicClient({chain: sepolia, transport: http(rpc, {timeout: 15_000, retryCount: 0})});
if (await client.getChainId() !== sepolia.id) throw new Error('RPC is not Sepolia');
const registry = getAddress(manifest.registry.address);
const creator = getAddress('0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce');
const reviewer = getAddress('0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69');
const token = getAddress(manifest.fundingToken);
const expectedToken = getAddress('0xB6e887c91aEE5bF543545ccdF2Df717844ECd609');
if (token !== expectedToken) throw new Error('Funding token differs from verified Phase 1 token');
const [block, code, liveToken, count, firstId, decimals] = await Promise.all([
  client.getBlock(), client.getCode({address: registry}),
  client.readContract({address: registry, abi: projectRegistryAbi, functionName: 'fundingToken'}),
  client.readContract({address: registry, abi: projectRegistryAbi, functionName: 'projectCount'}),
  client.readContract({address: registry, abi: projectRegistryAbi, functionName: 'projectIdAt', args: [0n]}),
  client.readContract({address: token, abi: [{type: 'function', name: 'decimals', stateMutability: 'view', inputs: [], outputs: [{type: 'uint8'}]}], functionName: 'decimals'}),
]);
const projectA = projectIdFor(creator, 'phase2-sepolia-a');
if (!code || code === '0x' || liveToken !== token || decimals !== 6 || count !== 1n || firstId !== projectA) {
  throw new Error('Registry/token or Project A baseline changed; stop Project B preflight');
}
const bytes = new Uint8Array(readFileSync(resolve(root, 'docs/metadata/phase2-sepolia/project-b-v1.json')));
const hash = '0xf80f1d763481f59bbc1b3006a8d45339b20e14cb3f1ee2d61950d4872dad6cdd' as Hex;
if (bytes.length !== 293) throw new Error('Project B canonical size changed');
const metadata = verifyProjectMetadata(bytes, hash);
const uri = 'ipfs://bafkreiayzkcpz75hzqjzqs75h6auhnbfjflhg4uhcq6mkroy4en3zy3iri';
const remote = await fetchVerifiedProjectMetadata(uri, hash);
if (!Buffer.from(remote.bytes).equals(Buffer.from(bytes))) throw new Error('Project B public IPFS bytes differ');
const when = (iso: string) => BigInt(Date.parse(iso) / 1000);
const input = buildRegistryCreateInput(creator, {
  slug: 'phase2-sepolia-b', reviewer, fundingGoal: parseUnits('1000', 6),
  fundingDeadline: when('2026-10-06T00:00:00Z'), reviewPeriod: 172800n, retryPeriod: 259200n,
  milestones: [
    {allocation: parseUnits('300', 6), submissionDeadline: when('2026-10-20T00:00:00Z')},
    {allocation: parseUnits('700', 6), submissionDeadline: when('2026-11-03T00:00:00Z')},
  ],
}, metadata, uri, block.timestamp);
const id = projectIdFor(creator, input.slug);
if (id === projectA || input.metadataHash !== hash) throw new Error('Project B collision/metadata hash mismatch');
let duplicate = false;
try { await client.readContract({address: registry, abi: projectRegistryAbi, functionName: 'getProject', args: [id]}); duplicate = true; }
catch (error) { if (!(error instanceof Error) || !/UnknownProject/.test(error.message)) throw error; }
if (duplicate) throw new Error('Project B already exists');
const [sim, gasEstimate, balance, gasPrice] = await Promise.all([
  client.simulateContract({account: creator, address: registry, abi: projectRegistryAbi, functionName: 'createProject', args: [input]}),
  client.estimateContractGas({account: creator, address: registry, abi: projectRegistryAbi, functionName: 'createProject', args: [input]}),
  client.getBalance({address: creator}), client.getGasPrice(),
]);
if (sim.result[0] !== id || sim.result[1] === '0x0000000000000000000000000000000000000000') throw new Error('Simulation returned wrong ID/escrow');
const maxCost = ((gasEstimate * 130n + 99n) / 100n) * gasPrice * 2n;
if (balance < maxCost) throw new Error('Insufficient conservative gas budget');
console.log(JSON.stringify({status: 'READY_READ_ONLY', snapshotBlock: String(block.number), chainId: sepolia.id,
  registry, registryCount: String(count), creator, reviewer, token, slug: input.slug, projectId: id,
  simulatedEscrow: sim.result[1], metadataURI: uri, metadataHash: hash, metadataBytes: bytes.length,
  metadataTitle: metadata.title, criteria: metadata.milestones.map(m => m.criteria), goalRaw: String(input.fundingGoal),
  fundingDeadline: String(input.fundingDeadline), reviewPeriod: String(input.reviewPeriod), retryPeriod: String(input.retryPeriod),
  milestones: input.milestones.map(m => ({allocationRaw: String(m.allocation), submissionDeadline: String(m.submissionDeadline), criteriaHash: m.criteriaHash})),
  creatorBalanceWei: String(balance), gasEstimate: String(gasEstimate), gasPriceWei: String(gasPrice),
  conservativeMaxCostWei: String(maxCost), transactionValueWei: '0', note: 'Read-only only; refresh all gates in browser before any signature.'}));
