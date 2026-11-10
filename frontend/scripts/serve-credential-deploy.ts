/** Local-only MetaMask signing page for the single CredentialNFT deployment. Never signs; never retries.
 * Refuses to start unless CREDENTIAL_DEPLOY_LIVE=1 (real Sepolia RPCs, Owner-approved run) or
 * CREDENTIAL_DEPLOY_TEST_RPC=<loopback Anvil fork URL> (test mode; separate receipt file). */
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildSync} from 'esbuild';
import {encodeFunctionData, getAddress, parseAbi, type Hex} from 'viem';
import {boundary, buildDeployTransaction, COORDINATOR, DEPLOYER, deployFees, GAS_LIMIT, INITCODE_KECCAK, PREDICTED_ADDRESS, REGISTRY,
  requireReviewedNonce, verifyDeployReceipt, verifyInitcode, CHAIN_HEX, type DeployTransaction} from '../src/preflight/credentialDeploy';

const DIR = resolve(import.meta.dirname, '../../.verification/phase6-credential-nft-deploy');
const LIVE_RPCS = ['https://ethereum-sepolia-rpc.publicnode.com', 'https://sepolia.gateway.tenderly.co'];
export function resolveMode(env: Record<string, string | undefined>) {
  const test = env.CREDENTIAL_DEPLOY_TEST_RPC?.trim();
  if (test) {
    const url = new URL(test);
    if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || env.CREDENTIAL_DEPLOY_LIVE) throw Error('Test RPC must be a loopback http Anvil fork, never combined with LIVE');
    return {mode: 'ANVIL_FORK_TEST' as const, rpcs: [url.href, url.href], receiptPath: resolve(DIR, 'DEPLOY_RECEIPT.anvil-fork-test.json')};
  }
  if (env.CREDENTIAL_DEPLOY_LIVE === '1') return {mode: 'LIVE_SEPOLIA' as const, rpcs: LIVE_RPCS, receiptPath: resolve(DIR, 'DEPLOY_RECEIPT.json')};
  throw Error('Refusing to start: set CREDENTIAL_DEPLOY_LIVE=1 only after explicit Owner approval (or CREDENTIAL_DEPLOY_TEST_RPC for an Anvil fork).');
}

async function rpc<T>(url: string, method: string, params: unknown[] = []): Promise<T> {
  const r = await fetch(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params}), signal: AbortSignal.timeout(20_000)});
  const j = await r.json() as {result?: T; error?: {message: string}};
  if (j.error || !('result' in j)) throw Error(`${new URL(url).host} ${method}: ${j.error?.message ?? 'no result'}`);
  return j.result as T;
}
const abi = parseAbi(['function registry() view returns (address)', 'function coordinator() view returns (address)']);
const call = (url: string, to: string, fn: 'registry' | 'coordinator', block = 'latest') =>
  rpc<Hex>(url, 'eth_call', [{to, data: encodeFunctionData({abi, functionName: fn})}, block]).then(r => getAddress(`0x${r.slice(-40)}`));
const nonces = (rpcs: string[]) => Promise.all(rpcs.map(async url => ({rpc: url,
  latest: Number(await rpc<Hex>(url, 'eth_getTransactionCount', [DEPLOYER, 'latest'])), pending: Number(await rpc<Hex>(url, 'eth_getTransactionCount', [DEPLOYER, 'pending']))})));
const stringify = (v: unknown) => JSON.stringify(v, (_, x) => typeof x === 'bigint' ? x.toString() : x, 2);

export async function startCredentialDeployServer(env = process.env) {
  const {mode, rpcs, receiptPath} = resolveMode(env);
  if (existsSync(receiptPath)) throw Error(`${receiptPath} already exists; a deployment was already recorded. STOP`);
  const plan = JSON.parse(readFileSync(resolve(DIR, 'DEPLOY_PLAN.json'), 'utf8'));
  if (plan.bytecode.initCodeKeccak256 !== INITCODE_KECCAK || getAddress(plan.deployer.address) !== DEPLOYER || BigInt(plan.proposed.gasLimit) !== GAS_LIMIT
    || getAddress(plan.constructor.reviewCoordinator) !== COORDINATOR) throw Error('DEPLOY_PLAN.json differs from the reviewed constants; STOP');
  const data = verifyInitcode(readFileSync(resolve(DIR, 'initcode.hex'), 'utf8'));
  for (const url of rpcs) if (await rpc<Hex>(url, 'eth_chainId') !== CHAIN_HEX) throw Error(`${url} is not Sepolia; STOP`);
  requireReviewedNonce(await nonces(rpcs));
  const block = Math.min(...await Promise.all(rpcs.map(async url => Number(await rpc<Hex>(url, 'eth_blockNumber'))))) - (mode === 'LIVE_SEPOLIA' ? 2 : 0);
  const tag = `0x${block.toString(16)}`;
  const fees = deployFees(await Promise.all(rpcs.map(async url => {
    const b = await rpc<{hash: string; baseFeePerGas: Hex}>(url, 'eth_getBlockByNumber', [tag, false]);
    return {rpc: url, blockHash: b.hash, baseFeeWei: BigInt(b.baseFeePerGas), priorityWei: BigInt(await rpc<Hex>(url, 'eth_maxPriorityFeePerGas'))};
  })));
  for (const url of rpcs) if (await call(url, COORDINATOR, 'registry', tag) !== REGISTRY) throw Error(`${url}: coordinator.registry() changed; STOP`);
  const maxCost = GAS_LIMIT * fees.maxFeePerGas;
  for (const url of rpcs) if (BigInt(await rpc<Hex>(url, 'eth_getBalance', [DEPLOYER, tag])) < 10n * maxCost) throw Error('Deployer balance below 10x max cost; STOP');
  const tx: DeployTransaction = buildDeployTransaction(data, fees);
  const summary = {action: 'Deploy CredentialNFT (contract creation, no recipient)', mode, chain: 'Sepolia (11155111)', from: DEPLOYER, nonce: '14',
    gasLimit: GAS_LIMIT.toString(), maxFeePerGasWei: fees.maxFeePerGas.toString(), maxPriorityFeePerGasWei: fees.maxPriorityFeePerGas.toString(),
    maxCostWei: maxCost.toString(), value: '0 ETH', constructorArg: `ReviewCoordinator ${COORDINATOR}`, initcodeKeccak: INITCODE_KECCAK,
    predictedAddress: PREDICTED_ADDRESS, observedAtBlock: String(block)};

  let state: {status: string; detail?: string; hash?: Hex} = {status: 'READY_FOR_OWNER_SIGNATURE'};
  const finish = (record: Record<string, unknown>) => {writeFileSync(receiptPath, stringify(record) + '\n', {flag: 'wx'});};
  async function watch(hash: Hex) {
    const deadline = Date.now() + 30 * 60_000;
    try {
      for (;;) {
        if (Date.now() > deadline) throw Error('No receipt on both RPCs within 30 minutes. Do NOT resend; check the hash on a block explorer.');
        const seen = await Promise.all(rpcs.map(async url => ({rpc: url, tx: await rpc<any>(url, 'eth_getTransactionByHash', [hash]), receipt: await rpc<any>(url, 'eth_getTransactionReceipt', [hash])})));
        if (seen.every(o => o.tx && o.receipt)) {
          const result = verifyDeployReceipt(hash, tx, seen);
          const reads = result.status === 'SUCCESS' ? await Promise.all(rpcs.map(async url => ({rpc: url,
            coordinator: await call(url, result.contractAddress, 'coordinator', seen[0].receipt.blockNumber),
            registry: await call(url, result.contractAddress, 'registry', seen[0].receipt.blockNumber)}))) : [];
          const bound = reads.every(r => r.coordinator === COORDINATOR && r.registry === REGISTRY);
          const status = result.status === 'SUCCESS' && bound ? 'DEPLOYED_VERIFIED' : result.status === 'REVERTED' ? 'REVERTED' : 'STOPPED';
          finish({status, mode, hash, result, postDeployReads: reads, gasUsed: BigInt(seen[0].receipt.gasUsed), predictedAddress: PREDICTED_ADDRESS, summary, recordedUTC: new Date().toISOString()});
          state = {status, hash, detail: status === 'DEPLOYED_VERIFIED' ? `CredentialNFT at ${result.contractAddress}${result.matchesPrediction ? ' (as predicted)' : ` (prediction was ${PREDICTED_ADDRESS})`}` : 'See receipt record'};
          return;
        }
        state = {status: 'WAITING_FOR_RECEIPT', hash};
        await new Promise(r => setTimeout(r, 3000));
      }
    } catch (cause) {
      const detail = cause instanceof Error ? cause.message : String(cause);
      state = {status: 'STOPPED', hash, detail};
      try {finish({status: 'STOPPED', mode, hash, detail, summary, recordedUTC: new Date().toISOString()});} catch { /* keep first record */ }
    }
  }

  const client = buildSync({entryPoints: [resolve(import.meta.dirname, '../src/preflight/credentialDeployClient.ts')], bundle: true, write: false, platform: 'browser', format: 'iife', target: 'es2022'}).outputFiles[0].text;
  const style = 'body{font:15px system-ui;max-width:760px;margin:2rem auto;padding:0 1rem}pre{background:#f4f4f5;padding:1rem;white-space:pre-wrap;word-break:break-all}button{font-size:1rem;padding:.7rem 1.2rem}#error{color:#b91c1c}';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>CredentialNFT deploy (local)</title><style>${style}</style></head><body>
<h1>CredentialNFT deploy — one MetaMask signature</h1><p><strong>Mode: ${mode}</strong>. Local page on ${'127.0.0.1:4338'}; not part of the public app.</p>
<pre id="summary">Loading…</pre><p id="wallet">Looking for MetaMask…</p><button id="sign" disabled>Sign in MetaMask</button>
<p id="status"></p><pre id="hash"></pre><p id="error" role="alert"></p><script src="/credential-deploy-client.js"></script></body></html>`;
  const styleHash = createHash('sha256').update(style).digest('base64');

  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', `default-src 'none'; script-src 'self'; style-src 'sha256-${styleHash}'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`);
    const send = (code: number, v: unknown) => {res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(stringify(v));};
    try {
      boundary(req.method ?? '', req.headers.host, req.headers.origin, req.url ?? '', req.headers['content-type']);
      if (req.headers['sec-fetch-site'] === 'cross-site') throw Error('Cross-site request denied');
      if (req.url === '/') {res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html); return;}
      if (req.url === '/credential-deploy-client.js') {res.setHeader('Content-Type', 'text/javascript; charset=utf-8'); res.end(client); return;}
      if (req.url === '/api/deploy/status') return send(200, state);
      if (req.url === '/api/deploy/tx') {
        if (state.hash) return send(409, {error: 'A transaction hash was already received; no second transaction is prepared.'});
        requireReviewedNonce(await nonces(rpcs)); // fresh, right before MetaMask is asked
        return send(200, {tx, summary});
      }
      if (req.url === '/api/deploy/hash') {
        if (state.hash) return send(409, {error: 'Hash already recorded; STOP'});
        let body = ''; for await (const chunk of req) {body += chunk; if (body.length > 1000) throw Error('Body too large');}
        const {hash} = JSON.parse(body) as {hash?: unknown};
        if (typeof hash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(hash)) throw Error('Invalid transaction hash');
        state = {status: 'WAITING_FOR_RECEIPT', hash: hash as Hex}; void watch(hash as Hex);
        return send(202, state);
      }
    } catch (cause) {send(400, {error: cause instanceof Error ? cause.message : String(cause)});}
  });
  await new Promise<void>(r => server.listen(4338, '127.0.0.1', r));
  console.log(stringify({status: 'LISTENING', url: 'http://127.0.0.1:4338', mode, summary}));
  return {server, tx, summary, state: () => state};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) startCredentialDeployServer().catch(cause => {console.error(`REFUSED: ${cause instanceof Error ? cause.message : cause}`); process.exit(1);});
