import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {parse} from 'dotenv';
import {createPublicClient, http, keccak256, encodeFunctionData, decodeFunctionData} from 'viem';
import {sepolia} from 'viem/chains';
import {uploadPublicMetadata, verifyPublicPin} from '../src/blockchain/publicPinning';
import {buildRegistryCreateInput, projectRegistryAbi, projectIdFor, verifyProjectMetadata} from '../src/blockchain/registry';

// No wallet client, signing, private key, or transaction submission capability.
const root = resolve(import.meta.dirname, '../..');
const path = resolve(root, 'docs/evidence/phase2-project-c/preparation-2026-10-05.json');
const report = JSON.parse(readFileSync(path, 'utf8'));
const save = () => writeFileSync(path, JSON.stringify(report, (_, v) => typeof v === 'bigint' ? String(v) : v, 2) + '\n');
const expectedHash = '0x39fc4279f9a5e09addeef93849f539c19d53ce274c43ea65d6021f2b34e52487';
const source = resolve(import.meta.dirname, '../', '../docs/metadata/phase2-sepolia/project-c-v1.json');
const bytes = readFileSync(source);
if (bytes.length !== 403 || bytes.at(-1) === 10 || keccak256(bytes) !== expectedHash) throw new Error('Canonical mismatch: STOP');
const metadata = verifyProjectMetadata(bytes, expectedHash);
const endpoint = 'https://trustlaunch-pinning.tienmanh1728.workers.dev/v1/pins';
const origin = 'https://trustlaunch.pages.dev';

// curl transport for the existing implementation. Sensitive headers travel only
// through stdin, never process arguments, diagnostics, or evidence. No retries.
const curlFetch: typeof fetch = async (url, init = {}) => {
  const body = init.body instanceof Blob ? Buffer.from(await init.body.arrayBuffer()) : Buffer.from(String(init.body ?? ''));
  const headers = new Headers(init.headers);
  const target = String(url);
  if (target === endpoint) headers.set('origin', origin);
  const quote = (v: string) => '"' + v.replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('\n', '\\n').replaceAll('\r', '\\r') + '"';
  let config = `url = ${quote(target)}\nrequest = ${quote(init.method ?? 'GET')}\n`;
  for (const [key, value] of headers) config += `header = ${quote(key + ': ' + value)}\n`;
  if (init.body != null) config += `data-binary = ${quote(body.toString('utf8'))}\n`;
  const result = spawnSync('curl', ['--config', '-', '--silent', '--show-error', '--max-time', '25', '--write-out', '\n%{http_code}'], {input: config, maxBuffer: 1048576});
  if (result.status !== 0) throw new Error('Transport incomplete; curl exit ' + result.status + '; no automatic upload retry');
  const output = result.stdout;
  const split = output.lastIndexOf(10);
  return new Response(output.subarray(0, split), {status: Number(output.subarray(split + 1).toString())});
};

const mode = process.argv[2];
if (mode === 'pin') {
  if (report.metadataCID || report.pinningCheckpoint.status !== 'NOT_ATTEMPTED') throw new Error('Upload already attempted: do not retry');
  const env = parse(readFileSync(resolve(root, 'frontend/.env')));
  if (!env.UPLOAD_ACCESS_TOKEN) throw new Error('Local upload token unavailable');
  report.pinningCheckpoint = {...report.pinningCheckpoint, status: 'ATTEMPT_STARTED', blocker: null, localExactBytesVerification: 'PASS', attemptStartedAt: new Date().toISOString()};
  report.status = 'PIN_ATTEMPT_IN_PROGRESS'; save();
  const pin = await uploadPublicMetadata(endpoint, env.UPLOAD_ACCESS_TOKEN, bytes, curlFetch);
  report.metadataCID = pin.uri.slice(7); report.metadataURI = pin.uri;
  report.pinningCheckpoint = {...report.pinningCheckpoint, status: 'PASS', responseReceivedAt: new Date().toISOString(), workerResponse: pin};
  report.status = 'PIN_PASS_READBACK_PENDING'; save();
  console.log(JSON.stringify(pin));
} else if (mode === 'readback') {
  const pin = report.pinningCheckpoint.workerResponse;
  if (!pin) throw new Error('Verified pin required');
  let evidence;
  const verifiedFetch: typeof fetch = async (url, init) => {
    const response = await curlFetch(url, init);
    if (response.ok) {
      const returned = new Uint8Array(await response.clone().arrayBuffer());
      if (returned.length !== 403 || !Buffer.from(returned).equals(bytes) || returned.at(-1) === 10 || keccak256(returned) !== expectedHash) throw new Error('Public integrity mismatch');
      evidence = {status: 'PASS', gateway: String(url), httpStatus: response.status, byteLength: returned.length, hash: keccak256(returned), byteForByteEqual: true, trailingNewline: false, verifiedAt: new Date().toISOString()};
    }
    return response;
  };
  await verifyPublicPin(pin, verifiedFetch);
  if (!evidence) throw new Error('Public readback evidence missing');
  report.pinningCheckpoint.publicReadback = evidence;
  report.pinningCheckpoint.metadataConsistency = 'PASS'; report.status = 'PIN_READBACK_PASS_PREFLIGHT_PENDING'; save();
  console.log(JSON.stringify(evidence));
} else if (mode === 'preflight') {
  if (report.pinningCheckpoint.publicReadback?.status !== 'PASS') throw new Error('Public readback required');
  const manifest = JSON.parse(readFileSync(resolve(root, 'contracts/deployments/sepolia/registry-manifest.json'), 'utf8'));
  if (report.registry !== manifest.registry.address || report.registry !== '0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e' || manifest.chainId !== 11155111 || report.creator !== '0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce' || report.reviewer !== '0xA52992d10d8E9a6bb0689109E953F0BAb98CBF69') throw new Error('Authoritative configuration mismatch');
  const client = createPublicClient({chain: sepolia, transport: http('https://ethereum-sepolia-rpc.publicnode.com', {fetchFn: curlFetch, retryCount: 0, timeout: 30000})});
  if (await client.getChainId() !== 11155111) throw new Error('Wrong chain');
  const block = await client.getBlock();
  const localNow = BigInt(Math.floor(Date.now() / 1000));
  const t = report.terms;
  if (t.slug !== 'phase2-sepolia-c' || t.fundingGoal !== '1000000' || t.fundingDeadline !== '1791763200' || t.reviewPeriod !== '172800' || t.retryPeriod !== '259200' || t.reviewer !== report.reviewer || JSON.stringify(t.milestones) !== JSON.stringify([{allocation:'400000',submissionDeadline:'1792368000'},{allocation:'600000',submissionDeadline:'1792972800'}])) throw new Error('Canonical terms mismatch');
  const terms = {...t, fundingGoal: BigInt(t.fundingGoal), fundingDeadline: BigInt(t.fundingDeadline), reviewPeriod: BigInt(t.reviewPeriod), retryPeriod: BigInt(t.retryPeriod), milestones: t.milestones.map((m: any) => ({allocation: BigInt(m.allocation), submissionDeadline: BigInt(m.submissionDeadline)}))};
  const input = buildRegistryCreateInput(report.creator, terms, metadata, report.metadataURI, block.timestamp);
  if (input.metadataHash !== expectedHash || terms.fundingDeadline - block.timestamp < 86400n || terms.fundingDeadline - localNow < 86400n) throw new Error('Hash mismatch or deadline unsafe: STOP');
  const code = await client.getCode({address: report.registry, blockNumber: block.number});
  const token = await client.readContract({address: report.registry, abi: projectRegistryAbi, functionName: 'fundingToken', blockNumber: block.number});
  if (!code || code === '0x' || token.toLowerCase() !== manifest.fundingToken.toLowerCase()) throw new Error('Registry/token mismatch');
  const id = projectIdFor(report.creator, terms.slug);
  if (id !== report.projectIdExpected) throw new Error('Project ID mismatch');
  let absent = false;
  try {await client.readContract({address: report.registry, abi: projectRegistryAbi, functionName: 'getProject', args: [id], blockNumber: block.number});}
  catch (e) {if (e instanceof Error && e.message.includes('UnknownProject')) absent = true; else throw e;}
  if (!absent) throw new Error('Project already exists');
  const data = encodeFunctionData({abi: projectRegistryAbi, functionName: 'createProject', args: [input]});
  const decoded = decodeFunctionData({abi: projectRegistryAbi, data});
  if (decoded.functionName !== 'createProject') throw new Error('Encoding mismatch');
  const simulation = await client.simulateContract({address: report.registry, abi: projectRegistryAbi, functionName: 'createProject', args: [input], account: report.creator, blockNumber: block.number});
  if (simulation.result[0] !== id || simulation.result[1] === '0x0000000000000000000000000000000000000000') throw new Error('Unexpected simulation result');
  const gas = await client.estimateContractGas({address: report.registry, abi: projectRegistryAbi, functionName: 'createProject', args: [input], account: report.creator, blockNumber: block.number});
  const balance = await client.getBalance({address: report.creator, blockNumber: block.number});
  const gasPrice = await client.getGasPrice();
  if (balance < gas * gasPrice) throw new Error('Creator ETH balance insufficient for current gas estimate');
  report.finalPreflight = {status: 'PASS', checkedAt: new Date().toISOString(), block: block.number, blockTimestamp: block.timestamp, hostTimestamp: localNow, fundingDeadlineMarginSeconds: terms.fundingDeadline - block.timestamp, deadlineConstraints: 'PASS', projectCAbsent: absent, registryCodePresent: true, fundingTokenMatches: true, chainId: 11155111, sender: report.creator, productionOrigin: origin, input, calldata: data, simulationResult: {projectId: simulation.result[0], predictedEscrow: simulation.result[1], predictedOnly: true}, gasEstimate: gas, gasPriceWei: gasPrice, creatorBalanceWei: balance, estimatedGasCostWei: gas * gasPrice};
  report.simulation = 'PASS'; report.gasEstimate = gas; report.status = 'SIGNING_GATE_READY'; report.signingGate = 'READY'; report.phase2Status = 'IN_PROGRESS'; report.projectCTransaction = 'NOT_SENT'; save();
  console.log(JSON.stringify(report.finalPreflight, (_, v) => typeof v === 'bigint' ? String(v) : v, 2));
} else throw new Error('Choose pin, readback, or preflight');
