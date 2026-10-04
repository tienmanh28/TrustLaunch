import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createPublicClient, http, getAddress} from 'viem';
import {sepolia} from 'viem/chains';
import {prepareProjectMetadata, verifyProjectMetadata, projectIdFor, projectRegistryAbi, buildRegistryCreateInput} from '../src/blockchain/registry';

// Preparation and public RPC reads only. No wallet client or signing capability.
const root = resolve(import.meta.dirname, '../..');
const manifest = JSON.parse(readFileSync(resolve(root, 'contracts/deployments/sepolia/registry-manifest.json'), 'utf8'));
const creator = getAddress('0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce');
const reviewer = getAddress('0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69');
const metadata = {version: 1 as const, title: 'TrustLaunch Phase 2 Sepolia C',
  description: 'Testnet project C verifies real-wallet creation on the public HTTPS origin, metadata integrity, receipt/event and live Registry discovery/detail/deep-link/reload.',
  milestones: [{criteria: 'Record the Project C creation receipt and Registry event'},
    {criteria: 'Record public live list, detail, direct-link and reload verification'}]};
const prepared = prepareProjectMetadata(metadata);
verifyProjectMetadata(prepared.bytes, prepared.hash);
const when = (iso: string) => BigInt(Date.parse(iso) / 1000);
const terms = {slug: 'phase2-sepolia-c', reviewer, fundingGoal: 1000000n,
  fundingDeadline: when('2026-10-12T00:00:00Z'), reviewPeriod: 172800n, retryPeriod: 259200n,
  milestones: [{allocation: 400000n, submissionDeadline: when('2026-10-19T00:00:00Z')},
    {allocation: 600000n, submissionDeadline: when('2026-10-26T00:00:00Z')}]};
const stringify = (value: unknown) => JSON.stringify(value, (_, v) => typeof v === 'bigint' ? String(v) : v, 2);
const source = 'docs/metadata/phase2-sepolia/project-c-v1.json';
writeFileSync(resolve(root, source), prepared.bytes);
const report: Record<string, unknown> = {status: 'PREPARED_AWAITING_PIN_APPROVAL', chainId: 11155111,
  registry: manifest.registry.address, token: manifest.fundingToken, creator, reviewer,
  projectIdExpected: projectIdFor(creator, terms.slug), terms, metadataSource: source, metadata,
  metadataBytes: prepared.bytes.length, metadataHashAlgorithm: 'Keccak-256 over UTF-8 JSON.stringify bytes; no BOM or trailing newline',
  metadataHash: prepared.hash, criteriaHashes: prepared.criteriaHashes, exactLocalByteHashVerification: 'PASS',
  metadataCID: null, metadataURI: null, transactionValueWei: '0', tokenTransferRaw: '0',
  simulation: 'NOT_RUN: final public metadata URI is not available', gasEstimate: null};
writeFileSync(resolve(root, 'docs/evidence/phase2-project-c/preparation-2026-10-05.json'), stringify(report) + '\n');
const client = createPublicClient({chain: sepolia, transport: http('https://ethereum-sepolia-rpc.publicnode.com', {timeout: 15000, retryCount: 0})});
try {
  const chainId = await client.getChainId();
  if (chainId !== 11155111 || manifest.chainId !== chainId) throw new Error('Chain mismatch');
  const block = await client.getBlock();
  const registry = getAddress(manifest.registry.address);
  const code = await client.getCode({address: registry, blockNumber: block.number});
  const token = await client.readContract({address: registry, abi: projectRegistryAbi, functionName: 'fundingToken', blockNumber: block.number});
  if (!code || code === '0x' || token.toLowerCase() !== manifest.fundingToken.toLowerCase()) throw new Error('Registry/token mismatch');
  // Validate terms using a marked placeholder; this URI is never simulated or sent.
  buildRegistryCreateInput(creator, terms, metadata, 'https://example.invalid/PENDING-PIN-NOT-FOR-SIGNING', block.timestamp);
  let absent = false;
  try { await client.readContract({address: registry, abi: projectRegistryAbi, functionName: 'getProject', args: [projectIdFor(creator, terms.slug)], blockNumber: block.number}); }
  catch (error) { if (error instanceof Error && /UnknownProject/.test(error.message)) absent = true; else throw error; }
  if (!absent) throw new Error('Project C already exists; do not create again');
  report.rpcPreflight = {status: 'PASS', block: block.number, blockTimestamp: block.timestamp,
    registryCodePresent: true, fundingTokenMatches: true, projectCAbsent: true, termsValid: true};
} catch (error) { report.rpcPreflight = {status: 'INCOMPLETE', error: error instanceof Error ? error.message : String(error)}; }
writeFileSync(resolve(root, 'docs/evidence/phase2-project-c/preparation-2026-10-05.json'), stringify(report) + '\n');
console.log(stringify(report));
