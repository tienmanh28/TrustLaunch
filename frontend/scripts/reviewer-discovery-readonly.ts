// Uses UI discovery/hydration with a strict read-only RPC allowlist.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {ReviewerGateway} from '../src/blockchain/reviewerGateway';
import {discoverInvitations} from '../src/blockchain/reviewDiscovery';
import deployment from '../src/blockchain/phase3Deployment.json';
import {createPublicClient, createTransport, decodeEventLog, type Address} from 'viem';
import {sepolia} from 'viem/chains';
import {coordinatorAbi} from '../src/blockchain/coordinatorAbi';
import {productionRpcTransport} from '../src/blockchain/rpcTransport';
const root = resolve(import.meta.dirname, '../..');
const nativeFetch = globalThis.fetch;
const methods: Record<string, number> = {};
globalThis.fetch = async (input, init) => {
  if (String(input) === '/historical/reviewer-sepolia-v1.json') return new Response(readFileSync(resolve(root, 'frontend/public/historical/reviewer-sepolia-v1.json'), 'utf8'));
  if (init?.body) for (const b of [JSON.parse(String(init.body))].flat()) {
    if (!['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_call','eth_getLogs','eth_blockNumber'].includes(b.method)) throw new Error('Read-only check refuses ' + b.method);
    methods[b.method] = (methods[b.method] ?? 0) + 1;
  }
  return nativeFetch(input, init);
};
const gateway = new ReviewerGateway({chainId:11155111, registryAddress:deployment.registry.address as Address,
  registryDeploymentBlock:BigInt(deployment.registry.blockNumber), coordinatorAddress:deployment.reviewCoordinator.address as Address,
  coordinatorDeploymentBlock:BigInt(deployment.reviewCoordinator.blockNumber), stakingAddress:deployment.reviewerStaking.address as Address,
  mockUSDCAddress:deployment.fundingToken as Address});
// Instrument the production transport itself; its fetcher is captured at import.
Object.defineProperty(gateway, 'publicClient', {value: createPublicClient({chain: sepolia, cacheTime: 0,
  batch: {multicall: true}, transport: options => {
    const transport = productionRpcTransport(gateway.config)(options);
    return createTransport({...transport.config, request: async args => {
      if (!['eth_chainId','eth_getBlockByNumber','eth_getCode','eth_call','eth_getLogs','eth_blockNumber'].includes(args.method)) throw new Error('Read-only check refuses ' + args.method);
      methods[args.method] = (methods[args.method] ?? 0) + 1;
      return await transport.request(args) as never;
    }});
  }})});
const account = '0x87Dd4D01056B295dEAe4396d8A7603175361A270';
const snapshot = await gateway.read(account);
let result = await discoverInvitations(gateway, account, undefined, 0, undefined, snapshot.blockNumber);
while (!result.complete) result = await discoverInvitations(gateway, account, result.cursor, 0, undefined, snapshot.blockNumber);
const cards = [...result.cards];
for (let page=1; page*10<result.total; page++) cards.push(...(await discoverInvitations(gateway, account, result.cursor, page, undefined, snapshot.blockNumber)).cards);
const card = cards.find(s=>s.projectId==='0x22d7edcc6b25f222062febd29053830bf99622a0edc4b0768007122715459840');
if (!card || card.review.state!==1 || card.review.snapshot.attempt!==1 || card.lock[2]!==1 || card.account?.bond!==100_000_000n) throw new Error('D2-M active review not auto-discovered');
const events = [];
for (let fromBlock=gateway.config.coordinatorDeploymentBlock!; fromBlock<=snapshot.blockNumber; fromBlock+=2000n) {
  const toBlock=fromBlock+1999n<snapshot.blockNumber?fromBlock+1999n:snapshot.blockNumber;
  const logs=await gateway.publicClient.getLogs({address:gateway.config.coordinatorAddress,fromBlock,toBlock});
  events.push(...logs.filter(l=>l.topics.some(t=>t.toLowerCase()==='0x'+account.slice(2).toLowerCase().padStart(64,'0'))));
}
const report={status:'PASS',account,manualProjectIdInput:false,complete:result.complete,snapshotBlock:snapshot.blockNumber,
  originalFirstScanEnd:gateway.config.coordinatorDeploymentBlock!+19999n,
  walletEvents:events.map(l=>({blockNumber:l.blockNumber,transactionHash:l.transactionHash,...decodeEventLog({abi:coordinatorAbi,data:l.data,topics:l.topics})})),
  activeReview:{projectId:card.projectId,reviewId:card.reviewId,state:card.review.state,attempt:card.review.snapshot.attempt,
    deadline:card.review.snapshot.deadline,deadlineUTC:new Date(Number(card.review.snapshot.deadline)*1000).toISOString(),
    collateralLocked:card.account.bond,lockState:card.lock[2],evidenceHash:card.review.snapshot.evidenceHash},
  methods,liveTransactions:0,walletSignatures:0,deployments:0};
const bytes=JSON.stringify(report,(_,v)=>typeof v==='bigint'?String(v):v,2)+'\n';
mkdirSync(resolve(root,'docs/evidence/phase3-reviewer-discovery-2026-10-09'),{recursive:true});
writeFileSync(resolve(root,'docs/evidence/phase3-reviewer-discovery-2026-10-09/live.json'),bytes);
console.log(bytes);
