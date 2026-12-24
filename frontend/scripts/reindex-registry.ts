import {Database} from 'bun:sqlite';
import type deploymentShape from '../src/blockchain/phase3Deployment.json';
import {coordinatorAbi} from '../src/blockchain/coordinatorAbi';
import {reviewerStakingAbi} from '../src/blockchain/reviewerAbi';
import type {ReviewerHistoryIdentity} from '../src/blockchain/reviewerHistory';
const reviewerEnabled = process.env.INDEX_REVIEWER_HISTORY === '1';
import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createPublicClient, http, isAddress, parseAbiItem, type Address} from 'viem';
import {milestoneEscrowAbi} from '../src/blockchain/abi';
import {chainForId} from '../src/blockchain/config';
import {isMissingGetter} from '../src/blockchain/contributionGuard';
import {v2Deployment} from '../src/blockchain/deployments';
import {projectRegistryAbi} from '../src/blockchain/registry';
import {IndexStore, type ChainLog} from '../src/indexer/store';
import {syncIndex, type IndexSource} from '../src/indexer/sync';

async function main(): Promise<void> {
const rpcUrl = process.env.INDEX_RPC_URL;
const chainId = Number(process.env.INDEX_CHAIN_ID);
const registry = process.env.INDEX_REGISTRY_ADDRESS as Address | undefined;
const deploymentBlockInput = process.env.INDEX_DEPLOYMENT_BLOCK;
const dbPath = process.env.INDEX_DB_PATH || './trustlaunch-index.sqlite';
const watch = process.argv.includes('--watch');
const interval = Number(process.env.INDEX_POLL_INTERVAL_MS || '10000');
if (!rpcUrl || !Number.isSafeInteger(chainId) || !registry || !isAddress(registry)
  || !deploymentBlockInput || !/^\d+$/.test(deploymentBlockInput)
  || watch && (!Number.isSafeInteger(interval) || interval < 1000 || interval > 60000)) {
  throw new Error('Set INDEX_RPC_URL, INDEX_CHAIN_ID, INDEX_REGISTRY_ADDRESS, INDEX_DEPLOYMENT_BLOCK and optional INDEX_DB_PATH.');
}
const deploymentBlock = BigInt(deploymentBlockInput);
const deployment = JSON.parse(readFileSync(resolve(import.meta.dirname, '../src/blockchain/phase3Deployment.json'), 'utf8')) as typeof deploymentShape;
if (reviewerEnabled) {
  if (chainId !== deployment.chainId || registry.toLowerCase() !== deployment.registry.address.toLowerCase() || deploymentBlock !== BigInt(deployment.registry.blockNumber)) throw new Error('Reviewer history requires verified active deployment');
}
let expectedFundingToken: Address | undefined;
const v2 = v2Deployment(chainId);
if (v2 && registry.toLowerCase() === v2.registry.toLowerCase()) {
  if (reviewerEnabled || deploymentBlock !== v2.registryBlock) throw new Error('v2 indexer config differs from the v2 deployment manifest.');
  expectedFundingToken = v2.fundingToken;
} else if (chainId === 11155111) {
  const root = resolve(import.meta.dirname, '../..');
  // Explicit local R4 manifest; hosted defaults remain unchanged.
  const manifestPath = reviewerEnabled
    ? resolve(root, 'frontend/src/blockchain/phase3Deployment.json')
    : process.env.INDEX_LOCAL_R4 === '1'
      ? resolve(root, 'frontend/scripts/r4-indexer.local.json')
      : resolve(root, 'contracts/deployments/sepolia/registry-manifest.json');
  if (!existsSync(manifestPath)) throw new Error('Verified Sepolia Registry manifest is missing; do not index a guessed address.');
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
    schemaVersion: number; network: string; chainId: number; fundingToken: Address;
    registry: {address: Address; blockNumber: number};
  };
  const phase1 = JSON.parse(readFileSync(resolve(root, 'contracts/deployments/sepolia/manifest.json'), 'utf8')) as {
    contracts: {mockUSDC: {address: Address}};
  };
  expectedFundingToken = phase1.contracts.mockUSDC.address;
  if (manifest.schemaVersion !== 1 || manifest.network !== 'sepolia' || manifest.chainId !== chainId
    || !isAddress(manifest.registry?.address ?? '') || !isAddress(manifest.fundingToken ?? '')
    || !isAddress(expectedFundingToken ?? '')
    || manifest.registry.address.toLowerCase() !== registry.toLowerCase()
    || !Number.isSafeInteger(manifest.registry.blockNumber)
    || BigInt(manifest.registry.blockNumber) !== deploymentBlock
    || manifest.fundingToken.toLowerCase() !== expectedFundingToken.toLowerCase()) {
    throw new Error('Sepolia indexer config differs from verified Registry or Phase 1 token manifest.');
  }
}
const endpoint = new URL(rpcUrl);
if (!['http:', 'https:'].includes(endpoint.protocol)) throw new Error('INDEX_RPC_URL must use HTTP(S).');
const client = createPublicClient({chain: chainForId(chainId), transport: http(rpcUrl, {timeout: 15_000, retryCount: 0})});
if (await client.getChainId() !== chainId) throw new Error('RPC chain differs from INDEX_CHAIN_ID');
const [registryCode, liveToken] = await Promise.all([
  client.getCode({address: registry}),
  client.readContract({address: registry, abi: projectRegistryAbi, functionName: 'fundingToken'}),
]);
if (!registryCode || registryCode === '0x') throw new Error('Registry has no code on indexer RPC');
if (expectedFundingToken && liveToken.toLowerCase() !== expectedFundingToken.toLowerCase()) {
  throw new Error('Live Registry funding token differs from Phase 1 Sepolia token');
}
const db = new Database(dbPath, {create: true});
try {
let reviewerIdentity: ReviewerHistoryIdentity | undefined;
if (reviewerEnabled) {
  const coordinator = deployment.reviewCoordinator.address as Address, staking = deployment.reviewerStaking.address as Address;
  const cutoff = await client.getBlock({blockTag:'finalized'});
  const read = (address: Address, abi: any, functionName: string) => client.readContract({address,abi,functionName,blockNumber:cutoff.number} as never) as Promise<any>;
  const [policyHash,reward,reg,tok,child,parent,stakeToken] = await Promise.all([read(coordinator,coordinatorAbi,'policyHash'),read(coordinator,coordinatorAbi,'REWARD_PER_REVIEW'),read(coordinator,coordinatorAbi,'registry'),read(coordinator,coordinatorAbi,'token'),read(coordinator,coordinatorAbi,'staking'),read(staking,reviewerStakingAbi,'coordinator'),read(staking,reviewerStakingAbi,'token')]);
  for (const [actual,expected] of [[reg,registry],[tok,liveToken],[child,staking],[parent,coordinator],[stakeToken,liveToken]]) if(actual.toLowerCase()!==expected.toLowerCase()) throw new Error('Reviewer live binding mismatch');
  reviewerIdentity={chainId,registry,coordinator,staking,token:liveToken,deploymentBlock:String(deployment.reviewCoordinator.blockNumber),policyHash,rewardPerReview:String(reward)};
}
const store = new IndexStore(db, chainId, registry, reviewerIdentity);
const createdEvent = parseAbiItem('event ProjectCreated(bytes32 indexed projectId, address indexed creator, address indexed escrow, bytes32 slugHash, bytes32 metadataHash, string metadataURI)');
const source: IndexSource = {
  reviewerEvents: reviewerIdentity ? async (fromBlock,toBlock) => toBlock < BigInt(reviewerIdentity!.deploymentBlock) ? [] : client.getLogs({address:[reviewerIdentity!.coordinator,reviewerIdentity!.staking],fromBlock:fromBlock<BigInt(reviewerIdentity!.deploymentBlock)?BigInt(reviewerIdentity!.deploymentBlock):fromBlock,toBlock}) as Promise<ChainLog[]> : undefined,
  head: async () => reviewerEnabled ? (await client.getBlock({blockTag:'finalized'})).number! : client.getBlockNumber(),
  blockHash: async blockNumber => {
    const block = await client.getBlock({blockNumber});
    if (!block.hash) throw new Error('Block has no hash');
    return block.hash;
  },
  registryEvents: async (fromBlock, toBlock) => client.getLogs({address: registry, event: createdEvent, fromBlock, toBlock}) as Promise<ChainLog[]>,
  reviewerBinding: async address => {
    const [reviewer, enrollmentRegistry] = await Promise.all([
      client.readContract({address, abi: milestoneEscrowAbi, functionName: 'reviewer'}),
      client.readContract({address, abi: milestoneEscrowAbi, functionName: 'enrollmentRegistry'}).catch(cause => {if (isMissingGetter(cause)) return null; throw cause;}),
    ]);
    return {reviewer, enrollmentRegistry};
  },
  escrowEvents: async (addresses, fromBlock, toBlock) => client.getLogs({address: addresses, fromBlock, toBlock}) as Promise<ChainLog[]>,
};
let stopping = false;
let wake = () => {};
const stop = () => {stopping = true; wake();};
process.once('SIGTERM', stop);
try {
  let lastReportedBlock: bigint | null = null;
  do {
    try {
      const result = await syncIndex(store, source, deploymentBlock);
      if (!watch || result.indexedBlock !== lastReportedBlock) {
        console.log(JSON.stringify({chainId, registry, head: result.head.toString(), indexedBlock: result.indexedBlock?.toString() ?? null,
          projects: store.projectCount(), activity: store.activity().length, reviewerEvents: store.reviewer?.entries().length, dbPath}));
        lastReportedBlock = result.indexedBlock;
      }
    } catch (cause) {
      if (!watch || cause instanceof Error && /reorg|conflicting|cursor|indexer page|unmined|unexpected registry/i.test(cause.message)) throw cause;
      console.error('Indexer poll failed; retrying without advancing failed data.');
    }
    if (watch && !stopping) await new Promise<void>(resolve => {
      const timer = setTimeout(resolve, interval);
      wake = () => {clearTimeout(timer); resolve();};
    });
  } while (watch && !stopping);
} finally {
  process.removeListener('SIGTERM', stop);
}
} finally {
  db.close();
}
}
void main().catch(() => {
  // Never log raw RPC exceptions: they may include endpoint credentials.
  console.error('Indexer startup or synchronization failed; verify configuration, database identity and RPC.');
  process.exitCode = 1;
});
