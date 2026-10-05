// Fresh, local Anvil fixture only; never writes deployment manifests or uses keys.
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync} from 'node:fs';
import {createPublicClient, createWalletClient, http, keccak256, toBytes, type Abi, type Address, type Hex} from 'viem';
import {foundry} from 'viem/chains';
import {buildRegistryCreateInput, projectRegistryAbi, projectIdFor} from '../src/blockchain/registry';
const rpc = process.env.ANVIL_RPC_URL || 'http://127.0.0.1:18548';
const client = createPublicClient({chain: foundry, cacheTime: 0, transport: http(rpc)}), wallet = createWalletClient({chain: foundry, transport: http(rpc)});
assert.equal(await client.getChainId(), 31337); assert.match(await client.request({method: 'web3_clientVersion'}), /^anvil\//i); assert.equal(await client.getBlockNumber(), 0n, 'Use fresh Anvil');
const [creator, reviewer, observer] = await wallet.getAddresses();
function artifact(name: string) {return JSON.parse(readFileSync(new URL(`../../contracts/out/${name}.sol/${name}.json`, import.meta.url), 'utf8')) as {abi: Abi; bytecode: {object: Hex}};}
async function receipt(hash: Hex) {const r = await client.waitForTransactionReceipt({hash}); assert.equal(r.status, 'success'); return r;}
const deploymentBlocks = new Map<Address, bigint>();
async function deploy(name: string, args: unknown[]) {const a = artifact(name); const r = await receipt(await wallet.deployContract({account: creator, abi: a.abi, bytecode: a.bytecode.object, args} as never)); assert.ok(r.contractAddress); deploymentBlocks.set(r.contractAddress, r.blockNumber); return r.contractAddress;}
const token = await deploy('MockUSDC', [10_000_000_000n]), registry = await deploy('ProjectRegistry', [token]), coordinator = await deploy('ReviewCoordinator', [registry]);
const coordinatorDeploymentBlock = deploymentBlocks.get(coordinator)!.toString();
async function write(account: Address, address: Address, name: string, fn: string, args: unknown[] = []) {return receipt(await wallet.writeContract({account, address, abi: artifact(name).abi, functionName: fn, args} as never));}
const staking = await client.readContract({address: coordinator, abi: artifact('ReviewCoordinator').abi, functionName: 'staking'}) as Address;
await write(creator, token, 'MockUSDC', 'transfer', [reviewer, 1_000_000_000n]);
await write(creator, token, 'MockUSDC', 'approve', [coordinator, 60_000_000n]);
const projects: {projectId: Hex; escrow: Address}[] = [];
for (const slug of ['step5-reward-a', 'step5-reward-b', 'step5-timeout']) {
  const timestamp = (await client.getBlock()).timestamp;
  const input = buildRegistryCreateInput(creator, {slug, reviewer: coordinator, fundingGoal: 100_000_000n, fundingDeadline: timestamp + 604800n, reviewPeriod: 172800n, retryPeriod: 172800n,
    milestones: [{allocation: 100_000_000n, submissionDeadline: timestamp + 1814400n}]}, {version: 1, title: slug, description: 'Local Step 5 financial claim fixture', milestones: [{criteria: 'Verify the result'}]}, 'https://example.test/step2.json', timestamp);
  await receipt(await wallet.writeContract({account: creator, address: registry, abi: projectRegistryAbi, functionName: 'createProject', args: [input]}));
  const id = projectIdFor(creator, slug), record = await client.readContract({address: registry, abi: projectRegistryAbi, functionName: 'getProject', args: [id]});
  await write(creator, coordinator, 'ReviewCoordinator', 'registerProject', [id]);
  await write(creator, token, 'MockUSDC', 'approve', [record.escrow, 100_000_000n]);
  await write(creator, record.escrow, 'MilestoneEscrow', 'contribute', [100_000_000n]);
  await write(creator, record.escrow, 'MilestoneEscrow', 'activateProject');
  await write(creator, record.escrow, 'MilestoneEscrow', 'submitEvidence', [0n, keccak256(toBytes(slug)), 'https://example.test/evidence']);
  projects.push({projectId: id, escrow: record.escrow});
}
const fixture = {rpc, token, registry, coordinator, coordinatorDeploymentBlock, staking, creator, reviewer, observer, projects};
writeFileSync('/tmp/trustlaunch-step5-anvil.json', JSON.stringify(fixture, null, 2));
console.log(JSON.stringify({status: 'PASS', fixture: '/tmp/trustlaunch-step5-anvil.json', ...fixture}, null, 2));
