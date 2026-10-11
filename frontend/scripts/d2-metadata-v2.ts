// Evidence preparation and explicit off-chain publication only. No wallet or RPC.
import {readFileSync, writeFileSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parse} from 'dotenv';
import {encodeFunctionData, decodeFunctionData, keccak256} from 'viem';
import {buildRegistryCreateInput, prepareProjectMetadata, verifyProjectMetadata, projectRegistryAbi} from '../src/blockchain/registry';
import {REMEDIATED_STACK} from '../src/blockchain/config';

const out = '../docs/evidence/phase3-secure-redeployment/d2/00-preparation/';
const save = (name: string, value: unknown) => writeFileSync(out + name, JSON.stringify(value, (_, v) => typeof v === 'bigint' ? v.toString() : v, 2) + '\n');
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');
const historical = readFileSync(out + 'd2-metadata-v1.json');
const v1 = JSON.parse(historical.toString('utf8'));
const priorManifest = JSON.parse(readFileSync(out + 'd2-metadata-manifest.json', 'utf8'));
if (sha(historical) !== priorManifest.sha256 || keccak256(historical) !== priorManifest.keccak256) throw Error('Historical hashes differ');
const metadata = {...v1, slug: 'phase3-sepolia-d2', goal: {amount: '1', token: 'mUSDC', raw: '1000000'}, reviewerBudget: {amount: '20', token: 'mUSDC', raw: '20000000'}};
for (const address of [REMEDIATED_STACK.registry, REMEDIATED_STACK.coordinator, REMEDIATED_STACK.staking]) if (!metadata.description.includes(address)) throw Error('Generation reference mismatch');
if (metadata.milestones.length !== 1 || !metadata.description.includes('Old Project D is historical and superseded.')) throw Error('Content mismatch');
const prepared = prepareProjectMetadata(metadata);
const bytes = Buffer.from(prepared.bytes);
verifyProjectMetadata(bytes, prepared.hash);
if (!bytes.equals(Buffer.from(JSON.stringify(JSON.parse(bytes.toString('utf8')))))) throw Error('Non deterministic bytes');
if (existsSync(out + 'd2-metadata-v2.json') && !readFileSync(out + 'd2-metadata-v2.json').equals(bytes)) throw Error('Existing v2 differs; refusing overwrite');
writeFileSync(out + 'd2-metadata-v2.json', bytes);
save('d2-metadata-v1.historical.json', {status: 'HISTORICAL DRAFT / SUPERSEDED', canonicalCandidate: false, file: 'd2-metadata-v1.json', bytes: historical.length, sha256: sha(historical), keccak256: keccak256(historical), originalManifest: priorManifest, publishedByThisTask: false});
const manifest = {status: 'CANONICAL PAYLOAD CANDIDATE; PUBLICATION PENDING', canonicalCandidate: 'd2-metadata-v2.json', schemaVersion: 1, artifactRevision: 2, bytes: bytes.length, sha256: sha(bytes), keccak256: prepared.hash, criteriaHashes: prepared.criteriaHashes, encoding: 'UTF-8 JSON.stringify insertion order; existing v1 fields first, then slug, goal, reviewerBudget; no BOM/no newline', canonicalJSONBytes: bytes.toString('utf8'), canonicalBytesHex: '0x' + bytes.toString('hex'), v1Status: 'HISTORICAL DRAFT / SUPERSEDED', metadataURI: null as string | null, cid: null as string | null};
if (!existsSync(out + 'd2-metadata-v2-manifest.json')) save('d2-metadata-v2-manifest.json', manifest);

if (process.argv.includes('--publish')) {
  if (existsSync(out + 'd2-metadata-v2-pin-response.json')) throw Error('Publication response exists; do not repeat upload');
  const env = parse(readFileSync('.env'));
  if (!env.UPLOAD_ACCESS_TOKEN) throw Error('Upload access token unavailable');
  const endpoint = 'https://trustlaunch-pinning.tienmanh1728.workers.dev/v1/pins';
  const response = await fetch(endpoint, {method: 'POST', headers: {authorization: `Bearer ${env.UPLOAD_ACCESS_TOKEN}`, origin: 'https://trustlaunch.pages.dev', 'content-type': 'application/json'}, body: bytes, signal: AbortSignal.timeout(30000)});
  const result = await response.json();
  save('d2-metadata-v2-pin-response.json', {checkedAt: new Date().toISOString(), endpoint, status: response.status, result});
  if (!response.ok || result.hash !== prepared.hash || result.size !== bytes.length || !/^ipfs:\/\/(?:b[a-z2-7]{20,}|Qm[1-9A-HJ-NP-Za-km-z]{44})$/.test(result.uri)) throw Error('Publication outcome unverified; inspect response before any retry');
  console.log(JSON.stringify({publication: 'PASS', ...result}));
}

if (process.argv.includes('--verify-build')) {
  const publication = JSON.parse(readFileSync(out + 'd2-metadata-v2-pin-response.json', 'utf8'));
  const {uri, hash, size} = publication.result;
  if (publication.status !== 201 || hash !== prepared.hash || size !== bytes.length || !/^ipfs:\/\/(?:b[a-z2-7]{20,}|Qm[1-9A-HJ-NP-Za-km-z]{44})$/.test(uri)) throw Error('Invalid publication evidence');
  const cid = uri.slice(7);
  const readbacks: unknown[] = [];
  let matched = false;
  for (const gateway of ['https://gateway.pinata.cloud/ipfs/', 'https://ipfs.io/ipfs/', 'https://ipfs.filebase.io/ipfs/']) {
    try {
      const response = await fetch(gateway + cid, {signal: AbortSignal.timeout(15000)});
      const publicBytes = Buffer.from(await response.arrayBuffer());
      const match = response.ok && publicBytes.equals(bytes);
      readbacks.push({url: gateway + cid, status: response.status, bytes: publicBytes.length, sha256: sha(publicBytes), keccak256: keccak256(publicBytes), byteForByteMatch: match, checkedAt: new Date().toISOString()});
      if (match) { writeFileSync(out + 'd2-metadata-v2.public-readback.json', publicBytes); matched = true; break; }
    } catch { readbacks.push({url: gateway + cid, status: 'FETCH FAILED'}); }
  }
  save('d2-metadata-v2-public-readback-check.json', {cid, readbacks, publicReadback: matched ? 'PASS' : 'FAIL', byteForByteMatch: matched});
  if (!matched) throw Error('No public byte-for-byte readback; canonical calldata blocked');
  const form = JSON.parse(readFileSync(out + 'd2-form-state.json', 'utf8'));
  const creator = '0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce';
  const input = buildRegistryCreateInput(creator, {slug: metadata.slug, reviewer: REMEDIATED_STACK.coordinator, fundingGoal: BigInt(metadata.goal.raw), fundingDeadline: BigInt(form.fundingDeadline), reviewPeriod: BigInt(form.reviewPeriod), retryPeriod: BigInt(form.retryPeriod), milestones: [{allocation: 1000000n, submissionDeadline: BigInt(form.milestones[0].submissionDeadline)}]}, metadata, uri, BigInt(Math.floor(Date.now() / 1000)));
  const data = encodeFunctionData({abi: projectRegistryAbi, functionName: 'createProject', args: [input]});
  const decoded = decodeFunctionData({abi: projectRegistryAbi, data});
  if (decoded.functionName !== 'createProject' || encodeFunctionData({abi: projectRegistryAbi, functionName: 'createProject', args: decoded.args}) !== data || input.milestones.length !== 1 || input.fundingGoal !== 1000000n || input.milestones[0].allocation !== 1000000n || input.reviewer !== '0x7526bDd1F33f98fb30FA60eaeA404A2023713555' || metadata.reviewerBudget.raw !== '20000000' || input.metadataHash !== prepared.hash || input.metadataURI !== uri) throw Error('ProjectInput/calldata assertion failed');
  save('d2-project-input.canonical.json', input);
  save('d2-calldata.unsigned.json', {status: 'BUILT / UNSIGNED / NOT BROADCAST', chainId: 11155111, from: creator, to: REMEDIATED_STACK.registry, value: '0', selector: data.slice(0, 10), data, decoded, reviewerBudgetExpectation: {amount: '20', token: 'mUSDC', raw: '20000000', scope: 'Expectation; not a createProject ABI field'}, signatures: 0, broadcasts: 0, blockchainWrites: 0, d2Created: false});
  save('d2-metadata-v2-manifest.json', {...manifest, status: 'CANONICAL PAYLOAD CANDIDATE / PUBLIC BYTES VERIFIED', cid, metadataURI: uri});
  const check = {status: 'PASS', canonicalPayloadCandidate: 'd2-metadata-v2.json', v1Status: 'HISTORICAL DRAFT / SUPERSEDED', bytes: bytes.length, sha256: sha(bytes), keccak256: prepared.hash, cid, canonicalURI: uri, publicReadback: 'PASS', byteForByteMatch: true, projectInput: 'PASS', calldata: 'BUILT', milestoneCount: 1, goalRaw: '1000000', allocationRaw: '1000000', reviewer: input.reviewer, reviewerBudgetRaw: '20000000', readyForFreshSepoliaPreflight: true, freshSepoliaPreflightPerformed: false, signatures: 0, blockchainWrites: 0, d2Created: false};
  save('d2-metadata-v2-publication-check.json', check);
  console.log(JSON.stringify(check));
}
console.log(JSON.stringify({bytes: bytes.length, sha256: sha(bytes), keccak256: prepared.hash}));
