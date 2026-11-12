// Fresh, local Anvil fixture only; never writes deployment manifests, reads keys or signs with key material.
// All writes use the owned Anvil node's unlocked accounts. Leaves both credentials UNISSUED so issue() can be
// exercised afterwards (cast, browser or tests): project "completed" is eligible, project "refundable" is not.
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync} from 'node:fs';
import {BaseError, ContractFunctionRevertedError, createPublicClient, createTestClient, createWalletClient, http, keccak256, toBytes, type Abi, type Address, type Hex} from 'viem';
import {foundry} from 'viem/chains';
import {buildRegistryCreateInput, projectIdFor, projectRegistryAbi} from '../src/blockchain/registry';

const rpc = process.env.ANVIL_RPC_URL || 'http://127.0.0.1:18549';
const client = createPublicClient({chain: foundry, cacheTime: 0, pollingInterval: 100, transport: http(rpc)}); // automining Anvil: poll receipts fast
const wallet = createWalletClient({chain: foundry, transport: http(rpc)});
const testClient = createTestClient({chain: foundry, mode: 'anvil', transport: http(rpc)});
assert.equal(await client.getChainId(), 31337);
assert.match(await client.request({method: 'web3_clientVersion'}), /^anvil\//i);
assert.equal(await client.getBlockNumber(), 0n, 'Use fresh Anvil');
const [creator, reviewer, contributor, caller] = await wallet.getAddresses();
assert.ok(creator && reviewer && contributor && caller, 'Fixture needs four unlocked local accounts.');

function artifact(name: string) {
  return JSON.parse(readFileSync(new URL(`../../contracts/out/${name}.sol/${name}.json`, import.meta.url), 'utf8')) as {abi: Abi; bytecode: {object: Hex}};
}
async function receipt(hash: Hex) {const r = await client.waitForTransactionReceipt({hash}); assert.equal(r.status, 'success'); return r;}
const deploymentBlocks = new Map<Address, bigint>();
async function deploy(name: string, args: unknown[]) {
  const a = artifact(name);
  const r = await receipt(await wallet.deployContract({account: creator, abi: a.abi, bytecode: a.bytecode.object, args} as never));
  assert.ok(r.contractAddress);
  deploymentBlocks.set(r.contractAddress, r.blockNumber);
  return r.contractAddress;
}
// Anvil 1.8.4's eth_estimateGas can return less than some calls need (observed 2026-11-13: ReviewCoordinator.proposeReview
// ran out of gas at exactly the estimate). Local fixture only: send with 25% headroom over the node's own estimate.
async function withHeadroom(request: {account: Address; address: Address; abi: Abi; functionName: string; args: readonly unknown[]}) {
  const gas = await client.estimateContractGas(request as never);
  return receipt(await wallet.writeContract({...request, gas: gas * 5n / 4n} as never));
}
async function write(account: Address, address: Address, name: string, fn: string, args: unknown[] = []) {
  return withHeadroom({account, address, abi: artifact(name).abi, functionName: fn, args});
}
async function read<T>(address: Address, name: string, fn: string, args: unknown[] = []) {
  return client.readContract({address, abi: artifact(name).abi, functionName: fn, args} as never) as Promise<T>;
}

const token = await deploy('MockUSDC', [10_000_000_000n]);
const registry = await deploy('ProjectRegistry', [token]);
const coordinator = await deploy('ReviewCoordinator', [registry]);
const staking = await read<Address>(coordinator, 'ReviewCoordinator', 'staking');
const credentialNFT = await deploy('CredentialNFT', [coordinator]);
assert.equal((await read<Address>(credentialNFT, 'CredentialNFT', 'registry')).toLowerCase(), registry.toLowerCase());

await write(creator, token, 'MockUSDC', 'transfer', [reviewer, 1_000_000_000n]);
await write(creator, token, 'MockUSDC', 'transfer', [contributor, 1_000_000_000n]);
await write(reviewer, token, 'MockUSDC', 'approve', [staking, 100_000_000n]);
await write(reviewer, staking, 'ReviewerStaking', 'stake', [100_000_000n]);
await write(creator, token, 'MockUSDC', 'approve', [coordinator, 80_000_000n]); // 2 projects x 2 milestones x 2 attempts x 10

const ALLOCATION = 50_000_000n, MILESTONES = 2;
async function createProject(slug: string) {
  const timestamp = (await client.getBlock()).timestamp;
  // Deadlines 10 and 20 days out: wider than the 2*review+retry+1 spacing the create input now enforces.
  const input = buildRegistryCreateInput(creator, {slug, reviewer: coordinator, fundingGoal: ALLOCATION * BigInt(MILESTONES), fundingDeadline: timestamp + 86_400n,
    reviewPeriod: 172_800n, retryPeriod: 172_800n,
    milestones: [{allocation: ALLOCATION, submissionDeadline: timestamp + 864_000n}, {allocation: ALLOCATION, submissionDeadline: timestamp + 1_728_000n}]},
  {version: 1, title: slug, description: 'Local CredentialNFT fixture', milestones: [{criteria: 'First deliverable'}, {criteria: 'Second deliverable'}]},
  'https://example.test/credential.json', timestamp);
  await withHeadroom({account: creator, address: registry, abi: projectRegistryAbi as Abi, functionName: 'createProject', args: [input]});
  const projectId = projectIdFor(creator, slug);
  const {escrow} = await client.readContract({address: registry, abi: projectRegistryAbi, functionName: 'getProject', args: [projectId]});
  await write(creator, coordinator, 'ReviewCoordinator', 'registerProject', [projectId]);
  await write(contributor, token, 'MockUSDC', 'approve', [escrow, ALLOCATION * BigInt(MILESTONES)]);
  await write(contributor, escrow, 'MilestoneEscrow', 'contribute', [ALLOCATION * BigInt(MILESTONES)]);
  await write(caller, escrow, 'MilestoneEscrow', 'activateProject');
  return {projectId, escrow};
}
async function approveMilestone(projectId: Hex, escrow: Address, milestone: number) {
  await write(creator, escrow, 'MilestoneEscrow', 'submitEvidence', [BigInt(milestone), keccak256(toBytes(`${projectId}:${milestone}`)), 'https://example.test/evidence']);
  await write(creator, coordinator, 'ReviewCoordinator', 'proposeReview', [projectId, BigInt(milestone), reviewer]);
  const proposal = await read<{id: Hex}>(coordinator, 'ReviewCoordinator', 'getProposal', [projectId]);
  await write(reviewer, coordinator, 'ReviewCoordinator', 'acceptReview', [proposal.id]);
  const {openReview} = await read<{openReview: Hex}>(coordinator, 'ReviewCoordinator', 'getProject', [projectId]);
  await write(reviewer, coordinator, 'ReviewCoordinator', 'recordDecision', [openReview, true, keccak256(toBytes('fixture rationale'))]);
  await write(caller, escrow, 'MilestoneEscrow', 'finalizeMilestone', [BigInt(milestone)]);
}
const state = (escrow: Address) => read<number>(escrow, 'MilestoneEscrow', 'projectState');

// Positive fixture: both milestones approved through the Coordinator -> Completed (3).
const completed = await createProject('credential-completed');
for (let i = 0; i < MILESTONES; ++i) await approveMilestone(completed.projectId, completed.escrow, i);
assert.equal(await state(completed.escrow), 3);

// Negative fixture: milestone 0 released, then the creator misses milestone 1 -> Refundable (2) with partial release.
const refundable = await createProject('credential-refundable');
await approveMilestone(refundable.projectId, refundable.escrow, 0);
const m1 = await read<{submissionDeadline: bigint}>(refundable.escrow, 'MilestoneEscrow', 'getMilestone', [1n]);
await testClient.setNextBlockTimestamp({timestamp: m1.submissionDeadline + 1n});
await testClient.mine({blocks: 1});
await write(caller, refundable.escrow, 'MilestoneEscrow', 'processMilestoneTimeout', [1n]);
assert.equal(await state(refundable.escrow), 2);
const partialRelease = await read<bigint>(refundable.escrow, 'MilestoneEscrow', 'totalReleaseCredited');
assert.equal(partialRelease, ALLOCATION);

// Self-check by simulation only (eth_call); nothing is minted here.
const credentialAbi = artifact('CredentialNFT').abi;
const simulated = await client.simulateContract({account: caller, address: credentialNFT, abi: credentialAbi, functionName: 'issue', args: [completed.projectId]});
const expectedTokenId = simulated.result as bigint;
assert.equal(expectedTokenId, await read<bigint>(credentialNFT, 'CredentialNFT', 'tokenIdFor', [completed.projectId]));
let negativeError = '';
try {
  await client.simulateContract({account: caller, address: credentialNFT, abi: credentialAbi, functionName: 'issue', args: [refundable.projectId]});
} catch (cause) {
  const reverted = cause instanceof BaseError ? cause.walk(e => e instanceof ContractFunctionRevertedError) : undefined;
  negativeError = reverted instanceof ContractFunctionRevertedError ? `${reverted.data?.errorName}(${(reverted.data?.args ?? []).join(', ')})` : String(cause);
}
assert.match(negativeError, /^ProjectNotCompleted\(/);
for (const p of [completed, refundable]) assert.equal(await read<boolean>(credentialNFT, 'CredentialNFT', 'isIssued', [p.projectId]), false);

const registryDeploymentBlock = deploymentBlocks.get(registry)!.toString();
const coordinatorDeploymentBlock = deploymentBlocks.get(coordinator)!.toString();
const fixture = {
  rpc, token, registry, registryDeploymentBlock, coordinator, coordinatorDeploymentBlock, staking, credentialNFT,
  creator, reviewer, contributor, caller,
  projects: {
    completed: {...completed, projectState: 3, expectedTokenId: expectedTokenId.toString()},
    refundable: {...refundable, projectState: 2, totalReleaseCredited: partialRelease.toString(), simulatedIssueRevert: negativeError},
  },
  // Full DApp dev server (Anvil) configuration for the read-only badge and the Mint button.
  env: {
    VITE_ONCHAIN_CHAIN_ID: '31337', VITE_SEPOLIA_RPC_URL: rpc,
    VITE_SEPOLIA_REGISTRY_ADDRESS: registry, VITE_SEPOLIA_REGISTRY_DEPLOYMENT_BLOCK: registryDeploymentBlock, VITE_SEPOLIA_MOCK_USDC_ADDRESS: token,
    VITE_SEPOLIA_REVIEWER_STAKING_ADDRESS: staking, VITE_SEPOLIA_REVIEW_COORDINATOR_ADDRESS: coordinator,
    VITE_SEPOLIA_REVIEW_COORDINATOR_DEPLOYMENT_BLOCK: coordinatorDeploymentBlock, VITE_CREDENTIAL_NFT_ADDRESS: credentialNFT,
  },
};
const output = '/tmp/trustlaunch-credential-anvil.json';
writeFileSync(output, JSON.stringify(fixture, null, 2));
console.log(JSON.stringify({status: 'PASS', fixture: output, ...fixture}, null, 2));
