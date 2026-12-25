// Read-only profiling of disposable Anvil. Never changes deployment manifests.
import assert from 'node:assert/strict';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import type {Address, Hash} from 'viem';
import {ReviewerGateway} from '../src/blockchain/reviewerGateway';
import {readProjectReview} from '../src/blockchain/reviewGateway';

const f = JSON.parse(readFileSync(process.env.REVIEW_FIXTURE_PATH || '/tmp/trustlaunch-step5-anvil.json', 'utf8')) as {
  rpc: string; registry: Address; token: Address; coordinator: Address; staking: Address;
  coordinatorDeploymentBlock: string; creator: Address; reviewer: Address; projects: {projectId: Hash}[];
};
assert.ok(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(f.rpc));
const config = {chainId: 31337 as const, rpcUrl: f.rpc, registryAddress: f.registry, mockUSDCAddress: f.token,
  registryDeploymentBlock: 2n, coordinatorAddress: f.coordinator, stakingAddress: f.staking,
  coordinatorDeploymentBlock: BigInt(f.coordinatorDeploymentBlock)};
const gateway = new ReviewerGateway(config);
assert.equal(await gateway.publicClient.getChainId(), 31337);
assert.match(await gateway.publicClient.request({method: 'web3_clientVersion'}), /^anvil\//i);

let requests: {method: string; params?: unknown[]}[] = [], logical: {name: string; block: string}[] = [];
const originalFetch = globalThis.fetch;
globalThis.fetch = (async (input, init) => {
  const body = init?.body ?? (input instanceof Request ? await input.clone().text() : undefined);
  if (typeof body === 'string') {
    const parsed = JSON.parse(body);
    if (parsed.method) requests.push({method: parsed.method, params: parsed.params});
  }
  return originalFetch(input, init);
}) as typeof fetch;
const originalRead = gateway.publicClient.readContract;
gateway.publicClient.readContract = ((args: Parameters<typeof originalRead>[0]) => {
  logical.push({name: args.functionName, block: String(args.blockNumber)});
  return originalRead(args);
}) as typeof originalRead;
const results = [];
for (const path of ['dashboard / global reward / compensation', 'public project panel', 'project action preflight / refund / close']) {
  for (let run = 0; run < 5; run++) {
    requests = []; logical = [];
    const began = performance.now();
    const snapshot = path.startsWith('dashboard') ? await gateway.read(f.reviewer)
      : await readProjectReview(gateway, f.projects[0].projectId, path.startsWith('public') ? undefined : f.creator);
    assert.ok(logical.every(call => call.block === String(snapshot.blockNumber)), 'mixed block reads');
    assert.ok(!requests.some(call => call.method === 'eth_getLogs'), 'critical log scan');
    results.push({path, run, durationMs: Math.round(performance.now() - began), block: String(snapshot.blockNumber),
      logicalContractReads: logical.length, logicalReads: [...logical], rpcRequests: requests.length,
      methods: Object.fromEntries([...new Set(requests.map(r => r.method))].map(method => [method, requests.filter(r => r.method === method).length])),
      ethCallBlockTags: [...new Set(requests.filter(r => r.method === 'eth_call').map(r => r.params?.[1]))],
      multicallGroups: requests.filter(r => r.method === 'eth_call' && String((r.params?.[0] as {to?: string})?.to).toLowerCase() === '0xca11bde05977b3631167028862be2a173976ca11').length});
  }
}
globalThis.fetch = originalFetch;
const report = {scope: 'ANVIL / LOCAL ONLY — NOT SEPOLIA ACCEPTANCE', chainId: 31337, config,
  measurement: 'Gateway critical snapshots only; excludes parent Registry/escrow page, discovery, metadata, provider inspection and simulation. All project write classes share readProjectReview; staking/global claims share read. No writes sent.',
  fallback: 'Anvil has no configured Multicall3 deployment; pinned individual eth_call requests are counted honestly.', results};
mkdirSync('../docs/evidence/phase3-frontend-final-review', {recursive: true});
writeFileSync(process.env.REVIEW_RPC_EVIDENCE_PATH || '../docs/evidence/phase3-frontend-final-review/rpc-reads.json', JSON.stringify(report, (_key, value) => typeof value === 'bigint' ? String(value) : value, 2));
console.log(JSON.stringify(results.map(({logicalReads, ...result}) => result), null, 2));
