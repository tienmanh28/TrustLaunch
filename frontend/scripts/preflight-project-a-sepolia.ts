import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createPublicClient, getAddress, http, parseAbi, parseUnits, type Address, type Hex} from 'viem';
import {sepolia} from 'viem/chains';
import {buildRegistryCreateInput, fetchVerifiedProjectMetadata, projectIdFor, projectRegistryAbi, verifyProjectMetadata} from '../src/blockchain/registry';

const rpcIndex = process.argv.indexOf('--rpc-url');
const rpcUrl = process.argv[rpcIndex + 1];
if (rpcIndex < 0 || !rpcUrl || !/^https:\/\//.test(rpcUrl)) throw new Error('Provide --rpc-url <Sepolia HTTPS RPC>');

const root = resolve(import.meta.dirname, '../..');
const registryManifest = JSON.parse(readFileSync(resolve(root, 'contracts/deployments/sepolia/registry-manifest.json'), 'utf8')) as {
  chainId: number; fundingToken: Address; registry: {address: Address; blockNumber: number; transactionHash: Hex};
};
const phase1Manifest = JSON.parse(readFileSync(resolve(root, 'contracts/deployments/sepolia/manifest.json'), 'utf8')) as {
  chainId: number; contracts: {mockUSDC: {address: Address}; milestoneEscrow: {address: Address}};
};
if (registryManifest.chainId !== sepolia.id || phase1Manifest.chainId !== sepolia.id
  || registryManifest.fundingToken.toLowerCase() !== phase1Manifest.contracts.mockUSDC.address.toLowerCase()) {
  throw new Error('Registry and Phase 1 Sepolia manifests disagree');
}

const client = createPublicClient({chain: sepolia, transport: http(rpcUrl, {timeout: 15_000, retryCount: 0})});
if (await client.getChainId() !== sepolia.id) throw new Error('RPC chain is not Sepolia');
const registry = getAddress(registryManifest.registry.address);
const token = getAddress(registryManifest.fundingToken);
const [block, receipt, registryCode, liveToken, count, decimals, reviewer] = await Promise.all([
  client.getBlock(),
  client.getTransactionReceipt({hash: registryManifest.registry.transactionHash}),
  client.getCode({address: registry}),
  client.readContract({address: registry, abi: projectRegistryAbi, functionName: 'fundingToken'}),
  client.readContract({address: registry, abi: projectRegistryAbi, functionName: 'projectCount'}),
  client.readContract({address: token, abi: parseAbi(['function decimals() view returns (uint8)']), functionName: 'decimals'}),
  client.readContract({address: phase1Manifest.contracts.milestoneEscrow.address,
    abi: parseAbi(['function reviewer() view returns (address)']), functionName: 'reviewer'}),
]);
if (receipt.status !== 'success' || receipt.contractAddress?.toLowerCase() !== registry.toLowerCase()
  || receipt.blockNumber !== BigInt(registryManifest.registry.blockNumber)
  || !registryCode || liveToken.toLowerCase() !== token.toLowerCase() || decimals !== 6 || count !== 0n) {
  throw new Error('Registry receipt/code/token/count or token decimals differ from the pre-create baseline');
}
const creator = getAddress(receipt.from);
if (creator.toLowerCase() === reviewer.toLowerCase()) throw new Error('Phase 1 reviewer equals Registry deployer');

const metadataBytes = new Uint8Array(readFileSync(resolve(root, 'docs/metadata/phase2-sepolia/project-a-v1.json')));
const metadataHash = '0x66fd9e5920dfc3dd1b7e74e2926f68b7499cc002ba9fcaf90dcf3be2f20f3080' as Hex;
const metadata = verifyProjectMetadata(metadataBytes, metadataHash);
const metadataURI = 'ipfs://bafkreihmzvxabqu5mfv2xz32mrpfu644famalzfiebuej6oigrmegcgkt4';
const fetched = await fetchVerifiedProjectMetadata(metadataURI, metadataHash);
if (Buffer.compare(Buffer.from(fetched.bytes), Buffer.from(metadataBytes)) !== 0) {
  throw new Error('Public IPFS bytes differ from canonical Project A metadata');
}

const deadline = (date: string) => BigInt(Date.parse(date) / 1000);
const input = buildRegistryCreateInput(creator, {
  slug: 'phase2-sepolia-a', reviewer: getAddress(reviewer), fundingGoal: parseUnits('1000', 6),
  fundingDeadline: deadline('2026-10-04T00:00:00Z'), reviewPeriod: 172800n, retryPeriod: 259200n,
  milestones: [
    {allocation: parseUnits('400', 6), submissionDeadline: deadline('2026-10-18T00:00:00Z')},
    {allocation: parseUnits('600', 6), submissionDeadline: deadline('2026-11-01T00:00:00Z')},
  ],
}, metadata, metadataURI, block.timestamp);
if (input.metadataHash !== metadataHash) throw new Error('Project A metadata hash differs from frozen fixture');
const expectedProjectId = projectIdFor(creator, input.slug);
const [simulation, gasEstimate, balance, gasPrice] = await Promise.all([
  client.simulateContract({account: creator, address: registry, abi: projectRegistryAbi,
    functionName: 'createProject', args: [input]}),
  client.estimateContractGas({account: creator, address: registry, abi: projectRegistryAbi,
    functionName: 'createProject', args: [input]}),
  client.getBalance({address: creator}),
  client.getGasPrice(),
]);
const [simulatedId, simulatedEscrow] = simulation.result;
if (simulatedId.toLowerCase() !== expectedProjectId.toLowerCase()) throw new Error('Simulated project ID differs');
const plannedGasLimit = (gasEstimate * 130n + 99n) / 100n;
const plannedMaxCost = plannedGasLimit * gasPrice * 2n;
if (balance < plannedMaxCost) throw new Error('Creator balance below conservative create-project gas budget');

console.log(JSON.stringify({status: 'READY_READ_ONLY', chainId: sepolia.id,
  snapshotBlock: block.number.toString(), blockTimestamp: block.timestamp.toString(),
  registry, registryProjectCount: count.toString(), creator, reviewer: getAddress(reviewer), fundingToken: token,
  slug: input.slug, expectedProjectId, simulatedEscrow,
  metadataURI, metadataHash, metadataBytes: metadataBytes.length, title: metadata.title,
  description: metadata.description, criteria: metadata.milestones.map(item => item.criteria),
  fundingGoalRaw: input.fundingGoal.toString(), fundingDeadline: input.fundingDeadline.toString(),
  reviewPeriod: input.reviewPeriod.toString(), retryPeriod: input.retryPeriod.toString(),
  milestones: input.milestones.map(item => ({allocationRaw: item.allocation.toString(),
    submissionDeadline: item.submissionDeadline.toString(), criteriaHash: item.criteriaHash})),
  creatorBalanceWei: balance.toString(), gasEstimate: gasEstimate.toString(), gasPriceWei: gasPrice.toString(),
  plannedGasLimit: plannedGasLimit.toString(), plannedMaxCostWei: plannedMaxCost.toString(), transactionValueWei: '0',
  note: 'Read-only simulation only. Re-run immediately before any wallet signature; confirm reviewer control.'}));
