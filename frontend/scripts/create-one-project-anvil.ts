import assert from 'node:assert/strict';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import process from 'node:process';
import {createPublicClient, createWalletClient, decodeEventLog, http, type Address} from 'viem';
import {foundry} from 'viem/chains';
import {buildRegistryCreateInput, prepareProjectMetadata, projectIdFor, projectRegistryAbi} from '../src/blockchain/registry';
import {RegistryGateway} from '../src/blockchain/registryGateway';

const rpcUrl = process.env.ANVIL_RPC_URL?.trim() || 'http://127.0.0.1:18545';
const frontendUrl = process.env.FRONTEND_URL?.trim() || 'http://127.0.0.1:3002';
const token = process.env.ANVIL_TOKEN_ADDRESS?.trim() || '0x5fbdb2315678afecb367f032d93f642f64180aa3';
const registry = process.env.ANVIL_REGISTRY_ADDRESS?.trim() || '0xe7f1725e7734ce288f8367e1bb143e90bb3f0512';
const publicClient = createPublicClient({chain: foundry, transport: http(rpcUrl)});
const walletClient = createWalletClient({chain: foundry, transport: http(rpcUrl)});

assert.equal(await publicClient.getChainId(), 31337, 'Expected Anvil chain 31337');
assert.match(await publicClient.request({method: 'web3_clientVersion'}), /^anvil\//i, 'Expected Anvil RPC');
assert.equal(await publicClient.getBlockNumber(), 2n, 'Expected fresh chain with only token and Registry deployed');
const [creator, reviewer] = await walletClient.getAddresses();
assert.ok(creator && reviewer && creator.toLowerCase() !== reviewer.toLowerCase(), 'Need two unlocked development accounts');
const registryAddress = registry as Address;
const tokenAddress = token as Address;
const configuredToken = await publicClient.readContract({address: registryAddress, abi: projectRegistryAbi, functionName: 'fundingToken'});
assert.equal(configuredToken.toLowerCase(), tokenAddress.toLowerCase(), 'Registry token differs from configured token');
assert.equal(await publicClient.readContract({address: registryAddress, abi: projectRegistryAbi, functionName: 'projectCount'}), 0n, 'Registry is not empty');

const metadata = {
  version: 1 as const,
  title: 'Browser flow local check',
  description: 'One project with metadata served by the local frontend.',
  milestones: [{criteria: 'Deliver first report'}, {criteria: 'Deliver final report'}],
};
const prepared = prepareProjectMetadata(metadata);
const directory = resolve(import.meta.dirname, '../public/local-metadata');
mkdirSync(directory, {recursive: true});
const path = resolve(directory, 'browser-one-metadata-v1.json');
writeFileSync(path, prepared.bytes);
const uri = `${frontendUrl}/local-metadata/browser-one-metadata-v1.json`;
let served: Uint8Array | undefined;
for (let attempt = 0; attempt < 20; attempt += 1) {
  const response = await fetch(uri, {cache: 'no-store'});
  if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
    served = new Uint8Array(await response.arrayBuffer());
    break;
  }
  await new Promise(resolve => setTimeout(resolve, 250));
}
assert.ok(served, `Vite did not serve JSON metadata at ${uri}`);
assert.deepEqual(served, prepared.bytes, 'Vite served different metadata bytes');

const now = (await publicClient.getBlock()).timestamp;
const input = buildRegistryCreateInput(creator, {
  slug: 'browser-one', reviewer, fundingGoal: 1_000_000_000n,
  fundingDeadline: now + 7n * 86_400n,
  reviewPeriod: 172_800n, retryPeriod: 259_200n,
  milestones: [
    // v2: first deadline >= fundingDeadline + 7-day activation window + 1 day;
    // next deadline >= previous + 2 * reviewPeriod + retryPeriod + 1 day.
    {allocation: 400_000_000n, submissionDeadline: now + 16n * 86_400n},
    {allocation: 600_000_000n, submissionDeadline: now + 25n * 86_400n},
  ],
}, metadata, uri, now);
const projectId = projectIdFor(creator, input.slug);
await publicClient.simulateContract({account: creator, address: registryAddress, abi: projectRegistryAbi, functionName: 'createProject', args: [input]});
const hash = await walletClient.writeContract({account: creator, address: registryAddress, abi: projectRegistryAbi, functionName: 'createProject', args: [input]});
const receipt = await publicClient.waitForTransactionReceipt({hash, timeout: 60_000});
assert.equal(receipt.status, 'success', 'Create transaction reverted');
const created = receipt.logs.flatMap(log => {
  if (log.address.toLowerCase() !== registryAddress.toLowerCase()) return [];
  try {
    const event = decodeEventLog({abi: projectRegistryAbi, topics: log.topics, data: log.data});
    return event.eventName === 'ProjectCreated' ? [event.args] : [];
  } catch { return []; }
});
assert.equal(created.length, 1, 'Expected one ProjectCreated event');
assert.equal(created[0]!.projectId.toLowerCase(), projectId.toLowerCase(), 'Project ID mismatch');
const gateway = new RegistryGateway({chainId: 31337, rpcUrl, registryAddress, registryDeploymentBlock: 2n, mockUSDCAddress: tokenAddress});
const page = await gateway.listProjectIds();
assert.deepEqual(page.projectIds, [projectId], 'Registry list does not contain exactly one project');
const project = await gateway.readProject(projectId);
const verified = await gateway.readVerifiedMetadata(project);
assert.deepEqual(verified, metadata, 'Verified metadata mismatch');
assert.equal(project.escrow.toLowerCase(), created[0]!.escrow.toLowerCase(), 'Escrow address mismatch');

process.stdout.write(JSON.stringify({status: 'passed', transactionHash: hash, projectId,
  escrow: project.escrow, metadataURI: uri, metadataHash: prepared.hash,
  registryProjectCount: page.total.toString(), detailURL: `${frontendUrl}/sepolia/projects/${projectId}`}, null, 2) + '\n');
