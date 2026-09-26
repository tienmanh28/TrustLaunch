import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import process from 'node:process';
import {
  BaseError,
  ContractFunctionRevertedError,
  createPublicClient,
  createWalletClient,
  decodeEventLog,
  encodeAbiParameters,
  http,
  keccak256,
  toBytes,
  type Abi,
  type Address,
  type Hash,
  type Hex,
  type TransactionReceipt,
} from 'viem';
import {foundry} from 'viem/chains';
import {escrowConfigForProject} from '../src/blockchain/config';
import {SepoliaGateway} from '../src/blockchain/gateway';
import {buildRegistryCreateInput, prepareProjectMetadata, projectRegistryAbi} from '../src/blockchain/registry';
import {RegistryGateway} from '../src/blockchain/registryGateway';

type Artifact = {abi: Abi; bytecode: {object: Hex}};
type Project = {
  creator: Address;
  escrow: Address;
  slugHash: Hex;
  metadataHash: Hex;
  metadataURI: string;
};

const contractsRoot = resolve(import.meta.dirname, '../../contracts');
const rpcUrl = process.env.ANVIL_RPC_URL?.trim() || 'http://127.0.0.1:18545';

function artifact(name: string): Artifact {
  const path = resolve(contractsRoot, 'out', `${name}.sol`, `${name}.json`);
  const value = JSON.parse(readFileSync(path, 'utf8')) as Artifact;
  if (!Array.isArray(value.abi) || !/^0x[0-9a-f]+$/i.test(value.bytecode?.object ?? '')) {
    throw new Error(`Invalid Foundry artifact: ${name}`);
  }
  return value;
}

const tokenArtifact = artifact('MockUSDC');
const registryArtifact = artifact('ProjectRegistry');
const escrowArtifact = artifact('MilestoneEscrow');
const publicClient = createPublicClient({chain: foundry, transport: http(rpcUrl)});
const walletClient = createWalletClient({chain: foundry, transport: http(rpcUrl)});

function sameAddress(actual: Address, expected: Address, label: string): void {
  assert.equal(actual.toLowerCase(), expected.toLowerCase(), label);
}

async function read<T>(address: Address, abi: Abi, functionName: string, args: readonly unknown[] = []): Promise<T> {
  return publicClient.readContract({address, abi, functionName, args} as never) as Promise<T>;
}

async function successReceipt(hash: Hash): Promise<TransactionReceipt> {
  const receipt = await publicClient.waitForTransactionReceipt({hash, timeout: 60_000});
  assert.equal(receipt.status, 'success', `Transaction reverted: ${hash}`);
  return receipt;
}

async function deploy(name: 'MockUSDC' | 'ProjectRegistry', account: Address, args: readonly unknown[]): Promise<{address: Address; hash: Hash; blockNumber: string}> {
  const selected = name === 'MockUSDC' ? tokenArtifact : registryArtifact;
  const hash = await walletClient.deployContract({
    account,
    abi: selected.abi,
    bytecode: selected.bytecode.object,
    args,
  } as never);
  const receipt = await successReceipt(hash);
  assert.ok(receipt.contractAddress, `${name} receipt has no contract address`);
  const code = await publicClient.getCode({address: receipt.contractAddress});
  assert.ok(code && code !== '0x', `${name} deployment has no code`);
  return {address: receipt.contractAddress, hash, blockNumber: receipt.blockNumber.toString()};
}

function createdProject(receipt: TransactionReceipt, registry: Address): {projectId: Hex; creator: Address; escrow: Address} {
  const matches = receipt.logs.flatMap(log => {
    if (log.address.toLowerCase() !== registry.toLowerCase()) return [];
    try {
      const event = decodeEventLog({abi: registryArtifact.abi, topics: log.topics, data: log.data});
      if (event.eventName !== 'ProjectCreated') return [];
      return [event.args as unknown as {projectId: Hex; creator: Address; escrow: Address}];
    } catch {
      return [];
    }
  });
  assert.equal(matches.length, 1, 'Expected one canonical ProjectCreated event');
  return matches[0]!;
}

async function expectCustomRevert(
  address: Address,
  abi: Abi,
  functionName: string,
  args: readonly unknown[],
  account: Address,
  expectedName: string,
): Promise<void> {
  try {
    await publicClient.simulateContract({address, abi, functionName, args, account} as never);
    assert.fail(`${functionName} unexpectedly succeeded`);
  } catch (error) {
    const reverted = error instanceof BaseError
      ? error.walk(cause => cause instanceof ContractFunctionRevertedError)
      : null;
    if (!(reverted instanceof ContractFunctionRevertedError)) throw error;
    assert.equal(reverted.data?.errorName, expectedName, `${functionName} reverted for an unexpected reason`);
  }
}

const chainId = await publicClient.getChainId();
assert.equal(chainId, 31337, 'Smoke test must run on Anvil chain 31337');
const clientVersion = await publicClient.request({method: 'web3_clientVersion'});
assert.match(clientVersion, /^anvil\//i, 'Smoke test requires an Anvil RPC endpoint');
const accounts = await walletClient.getAddresses();
assert.ok(accounts.length >= 4, 'Anvil must expose at least four unlocked test accounts');
const [creator, reviewerA, reviewerB, contributor] = accounts as [Address, Address, Address, Address];
assert.equal(new Set([creator, reviewerA, reviewerB, contributor].map(value => value.toLowerCase())).size, 4);
assert.equal(await publicClient.getBlockNumber(), 0n, 'Use a fresh Anvil chain for reproducible results');

const tokenDeployment = await deploy('MockUSDC', creator, [0n]);
const registryDeployment = await deploy('ProjectRegistry', creator, [tokenDeployment.address]);
const token = tokenDeployment.address;
const registry = registryDeployment.address;
sameAddress(await read<Address>(registry, registryArtifact.abi, 'fundingToken'), token, 'Registry token mismatch');

const timestamp = (await publicClient.getBlock()).timestamp;
const fundingGoal = 1_000_000_000n;

function projectInput(slug: string, reviewer: Address) {
  const metadata = {
    version: 1 as const,
    title: `TrustLaunch ${slug}`,
    description: `Anvil smoke project ${slug}`,
    milestones: [{criteria: `${slug}-first`}, {criteria: `${slug}-second`}],
  };
  const input = buildRegistryCreateInput(creator, {
    slug,
    reviewer,
    fundingGoal,
    fundingDeadline: timestamp + 7n * 86_400n,
    reviewPeriod: 2n * 86_400n,
    retryPeriod: 3n * 86_400n,
    milestones: [
      {allocation: 400_000_000n, submissionDeadline: timestamp + 21n * 86_400n},
      {allocation: 600_000_000n, submissionDeadline: timestamp + 35n * 86_400n},
    ],
  }, metadata, `https://metadata.example.test/${slug}.json`, timestamp);
  return {input, metadataBytes: prepareProjectMetadata(metadata).bytes};
}

const preparedInputs = [projectInput('smoke-alpha', reviewerA), projectInput('smoke-beta', reviewerB)];
const inputs = preparedInputs.map(prepared => prepared.input);
const projects: Array<{slug: string; id: Hex; escrow: Address; reviewer: Address; transactionHash: Hash}> = [];

for (const input of inputs) {
  const expectedId = keccak256(encodeAbiParameters(
    [{type: 'address'}, {type: 'bytes32'}],
    [creator, keccak256(toBytes(input.slug))],
  ));
  const onchainId = await read<Hex>(registry, registryArtifact.abi, 'projectIdFor', [creator, input.slug]);
  assert.equal(onchainId, expectedId, 'Project ID formula mismatch');

  const hash = await walletClient.writeContract({
    account: creator,
    address: registry,
    abi: projectRegistryAbi,
    functionName: 'createProject',
    args: [input],
  } as never);
  const event = createdProject(await successReceipt(hash), registry);
  assert.equal(event.projectId, expectedId);
  sameAddress(event.creator, creator, 'Event creator mismatch');

  const record = await read<Project>(registry, registryArtifact.abi, 'getProject', [expectedId]);
  sameAddress(record.creator, creator, 'Registered creator mismatch');
  sameAddress(record.escrow, event.escrow, 'Registered escrow mismatch');
  assert.equal(record.slugHash, keccak256(toBytes(input.slug)));
  assert.equal(record.metadataHash, input.metadataHash);
  assert.equal(record.metadataURI, input.metadataURI);
  const escrowCode = await publicClient.getCode({address: record.escrow});
  assert.ok(escrowCode && escrowCode !== '0x', 'Created escrow has no code');
  sameAddress(await read<Address>(record.escrow, escrowArtifact.abi, 'creator'), creator, 'Escrow creator mismatch');
  sameAddress(await read<Address>(record.escrow, escrowArtifact.abi, 'reviewer'), input.reviewer, 'Escrow reviewer mismatch');
  sameAddress(await read<Address>(record.escrow, escrowArtifact.abi, 'fundingToken'), token, 'Escrow token mismatch');
  assert.equal(await read<bigint>(record.escrow, escrowArtifact.abi, 'fundingGoal'), fundingGoal);
  assert.equal(await read<Hex>(registry, registryArtifact.abi, 'projectIdByEscrow', [record.escrow]), expectedId);
  projects.push({slug: input.slug, id: expectedId, escrow: record.escrow, reviewer: input.reviewer, transactionHash: hash});
}

assert.notEqual(projects[0]!.id, projects[1]!.id, 'Projects share an ID');
assert.notEqual(projects[0]!.escrow, projects[1]!.escrow, 'Projects share an escrow');
assert.equal(await read<bigint>(registry, registryArtifact.abi, 'projectCount'), 2n);
for (let index = 0; index < projects.length; index += 1) {
  assert.equal(await read<Hex>(registry, registryArtifact.abi, 'projectIdAt', [BigInt(index)]), projects[index]!.id);
}

await expectCustomRevert(registry, registryArtifact.abi, 'createProject', [inputs[0]], creator, 'DuplicateProject');
assert.equal(await read<bigint>(registry, registryArtifact.abi, 'projectCount'), 2n);

const faucetHash = await walletClient.writeContract({account: contributor, address: token, abi: tokenArtifact.abi, functionName: 'faucet'} as never);
await successReceipt(faucetHash);
const contribution = 100_000_000n;
const approvalHash = await walletClient.writeContract({
  account: contributor, address: token, abi: tokenArtifact.abi, functionName: 'approve', args: [projects[0]!.escrow, contribution],
} as never);
await successReceipt(approvalHash);
const contributionHash = await walletClient.writeContract({
  account: contributor, address: projects[0]!.escrow, abi: escrowArtifact.abi, functionName: 'contribute', args: [contribution],
} as never);
await successReceipt(contributionHash);

assert.equal(await read<bigint>(projects[0]!.escrow, escrowArtifact.abi, 'totalContributed'), contribution);
assert.equal(await read<bigint>(projects[1]!.escrow, escrowArtifact.abi, 'totalContributed'), 0n);
assert.equal(await read<bigint>(token, tokenArtifact.abi, 'balanceOf', [projects[0]!.escrow]), contribution);
assert.equal(await read<bigint>(token, tokenArtifact.abi, 'balanceOf', [projects[1]!.escrow]), 0n);
assert.equal(await read<bigint>(token, tokenArtifact.abi, 'balanceOf', [registry]), 0n);

const registryDeploymentBlock = BigInt(registryDeployment.blockNumber);
const registryGateway = new RegistryGateway({
  chainId: 31337,
  rpcUrl,
  registryAddress: registry,
  registryDeploymentBlock,
  mockUSDCAddress: token,
});
const page = await registryGateway.listProjectIds();
assert.equal(page.total, 2n, 'Frontend gateway project count mismatch');
assert.deepEqual(page.projectIds, projects.map(project => project.id), 'Frontend gateway discovery mismatch');

const originalFetch = globalThis.fetch;
const metadataByUri = new Map(inputs.map((input, index) => [input.metadataURI, preparedInputs[index]!.metadataBytes]));
globalThis.fetch = async (request, init) => {
  const uri = typeof request === 'string' ? request : request instanceof URL ? request.toString() : request.url;
  const metadataBytes = metadataByUri.get(uri);
  if (metadataBytes) return new Response(new Blob([new Uint8Array(metadataBytes)]), {status: 200});
  return originalFetch(request, init);
};
try {
  for (let index = 0; index < projects.length; index += 1) {
    const expected = projects[index]!;
    const project = await registryGateway.readProject(expected.id);
    sameAddress(project.escrow, expected.escrow, 'Frontend gateway escrow mismatch');
    const metadata = await registryGateway.readVerifiedMetadata(project);
    assert.equal(metadata.title, `TrustLaunch ${expected.slug}`, 'Frontend metadata verification mismatch');
    const escrowGateway = new SepoliaGateway(escrowConfigForProject(registryGateway.config, project.escrow));
    const snapshot = await escrowGateway.read(contributor);
    assert.equal(snapshot.totalContributed, index === 0 ? contribution : 0n, 'Frontend escrow snapshot crossed projects');
    const events = await escrowGateway.readEvents(snapshot.blockNumber);
    assert.equal(events.events.filter(event => event.eventName === 'ContributionReceived').length, index === 0 ? 1 : 0,
      'Frontend event history crossed projects');
  }
} finally {
  globalThis.fetch = originalFetch;
}

await expectCustomRevert(projects[0]!.escrow, escrowArtifact.abi, 'approveMilestone', [0n], registry, 'Unauthorized');
await expectCustomRevert(projects[0]!.escrow, escrowArtifact.abi, 'withdrawReleasedFunds', [], registry, 'Unauthorized');
assert.ok(!registryArtifact.abi.some(item => item.type === 'function' && /withdraw|release|approveMilestone/i.test(item.name)));

let settlement: {transactionHashes: Hash[]; projectState: number; creatorWithdrawn: string; otherProjectContributed: string} | undefined;
if (process.env.FULL_FLOW === '1') {
  const first = projects[0]!.escrow;
  const remaining = fundingGoal - contribution;
  const hashes: Hash[] = [];
  async function write(account: Address, address: Address, abi: Abi, functionName: string, args: readonly unknown[] = []) {
    const hash = await walletClient.writeContract({account, address, abi, functionName, args} as never);
    await successReceipt(hash);
    hashes.push(hash);
  }
  await write(contributor, token, tokenArtifact.abi, 'approve', [first, remaining]);
  await write(contributor, first, escrowArtifact.abi, 'contribute', [remaining]);
  await write(contributor, first, escrowArtifact.abi, 'activateProject');
  for (let milestone = 0; milestone < 2; milestone += 1) {
    await write(creator, first, escrowArtifact.abi, 'submitEvidence', [BigInt(milestone), keccak256(toBytes(`proof-${milestone}`)), `https://example.test/proof-${milestone}`]);
    await write(reviewerA, first, escrowArtifact.abi, 'approveMilestone', [BigInt(milestone)]);
    await write(contributor, first, escrowArtifact.abi, 'finalizeMilestone', [BigInt(milestone)]);
  }
  await write(creator, first, escrowArtifact.abi, 'withdrawReleasedFunds');
  const projectState = Number(await read<bigint>(first, escrowArtifact.abi, 'projectState'));
  const creatorWithdrawn = await read<bigint>(first, escrowArtifact.abi, 'totalCreatorWithdrawn');
  const otherProjectContributed = await read<bigint>(projects[1]!.escrow, escrowArtifact.abi, 'totalContributed');
  assert.equal(projectState, 3, 'First project did not complete');
  assert.equal(creatorWithdrawn, fundingGoal, 'Creator did not withdraw the approved total');
  assert.equal(await read<bigint>(token, tokenArtifact.abi, 'balanceOf', [first]), 0n, 'Settled escrow still holds funds');
  assert.equal(otherProjectContributed, 0n, 'Second project accounting changed');
  assert.equal(Number(await read<bigint>(projects[1]!.escrow, escrowArtifact.abi, 'projectState')), 0,
    'Second project state changed');
  const completed = await new SepoliaGateway(escrowConfigForProject(registryGateway.config, first)).read(contributor);
  assert.equal(completed.projectState, projectState, 'Frontend gateway did not reconstruct completed state');
  settlement = {transactionHashes: hashes, projectState, creatorWithdrawn: creatorWithdrawn.toString(),
    otherProjectContributed: otherProjectContributed.toString()};
}

console.log(JSON.stringify({
  status: 'passed',
  chainId,
  token: tokenDeployment,
  registry: registryDeployment,
  creator,
  contributor,
  projects,
  funding: {faucetHash, approvalHash, contributionHash, firstEscrowContribution: contribution.toString(), secondEscrowContribution: '0'},
  settlement,
  checks: ['independent escrow addresses', 'canonical IDs and discovery events', 'creator and reviewer roles', 'duplicate ID rejected', 'isolated balances', 'frontend RPC discovery and project routing', 'metadata and criteria hash verification', 'frontend escrow snapshots and event isolation', 'registry has no privileged approve or withdrawal path'],
}, null, 2));
