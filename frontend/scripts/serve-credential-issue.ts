/** Local-only MetaMask signing page for the single D2 demo mint (CredentialNFT.issue). Never signs; never retries.
 * Refuses to start unless CREDENTIAL_ISSUE_LIVE=1 (real Sepolia RPCs, Owner-approved run) or
 * CREDENTIAL_ISSUE_TEST_RPC=<loopback Anvil fork URL> (test mode; separate receipt file). */
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildSync} from 'esbuild';
import {decodeFunctionResult, encodeFunctionData, getAddress, keccak256, parseAbi, type Hex} from 'viem';
import {CHAIN_HEX, COORDINATOR, deployFees, REGISTRY} from '../src/preflight/credentialDeploy';
import {buildIssueTransaction, CREDENTIAL_CODE_KECCAK, CREDENTIAL_NFT, credentialAbi, D2_CREATOR, D2_ESCROW, D2_PROJECT_ID, D2_TOKEN_ID,
  freshSignerNonce, ISSUE_CALLDATA, ISSUE_GAS_LIMIT, issueBoundary, SIGNER, verifyIssueReceipt, verifyMinted, type IssueTransaction} from '../src/preflight/credentialIssue';

const DIR = resolve(import.meta.dirname, '../../.verification/phase6-credential-nft-issue-d2');
const LIVE_RPCS = ['https://ethereum-sepolia-rpc.publicnode.com', 'https://sepolia.gateway.tenderly.co'];
export function resolveIssueMode(env: Record<string, string | undefined>) {
  const test = env.CREDENTIAL_ISSUE_TEST_RPC?.trim();
  if (test) {
    const url = new URL(test);
    if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || env.CREDENTIAL_ISSUE_LIVE) throw Error('Test RPC must be a loopback http Anvil fork, never combined with LIVE');
    return {mode: 'ANVIL_FORK_TEST' as const, rpcs: [url.href, url.href], receiptPath: resolve(DIR, 'ISSUE_RECEIPT.anvil-fork-test.json')};
  }
  if (env.CREDENTIAL_ISSUE_LIVE === '1') return {mode: 'LIVE_SEPOLIA' as const, rpcs: LIVE_RPCS, receiptPath: resolve(DIR, 'ISSUE_RECEIPT.json')};
  throw Error('Refusing to start: set CREDENTIAL_ISSUE_LIVE=1 only after explicit Owner approval (or CREDENTIAL_ISSUE_TEST_RPC for an Anvil fork).');
}

async function rpc<T>(url: string, method: string, params: unknown[] = []): Promise<T> {
  const r = await fetch(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params}), signal: AbortSignal.timeout(20_000)});
  const j = await r.json() as {result?: T; error?: {message: string}};
  if (j.error || !('result' in j)) throw Error(`${new URL(url).host} ${method}: ${j.error?.message ?? 'no result'}`);
  return j.result as T;
}
const escrowAbi = parseAbi(['function projectState() view returns (uint8)', 'function reviewer() view returns (address)', 'function creator() view returns (address)']);
const registryAbi = parseAbi(['function projectIdByEscrow(address) view returns (bytes32)']);
async function read<T>(url: string, to: string, abi: any, functionName: string, args: unknown[] = [], block = 'latest', from?: string): Promise<T> {
  const data = encodeFunctionData({abi, functionName, args} as never);
  const out = await rpc<Hex>(url, 'eth_call', [{to, data, ...from ? {from} : {}}, block]);
  return decodeFunctionResult({abi, functionName, data: out} as never) as T;
}
const nonces = (rpcs: string[]) => Promise.all(rpcs.map(async url => ({rpc: url,
  latest: Number(await rpc<Hex>(url, 'eth_getTransactionCount', [SIGNER, 'latest'])), pending: Number(await rpc<Hex>(url, 'eth_getTransactionCount', [SIGNER, 'pending']))})));
const stringify = (v: unknown) => JSON.stringify(v, (_, x) => typeof x === 'bigint' ? x.toString() : x, 2);

/** D2 must still be eligible, not yet issued, and the deployed CredentialNFT unchanged — on every RPC, at one block. */
async function requireEligible(rpcs: string[], tag: string) {
  for (const url of rpcs) {
    if (keccak256(await rpc<Hex>(url, 'eth_getCode', [CREDENTIAL_NFT, tag])) !== CREDENTIAL_CODE_KECCAK) throw Error(`${url}: CredentialNFT bytecode changed; STOP`);
    if (getAddress(await read<string>(url, CREDENTIAL_NFT, credentialAbi, 'coordinator', [], tag)) !== COORDINATOR
      || getAddress(await read<string>(url, CREDENTIAL_NFT, credentialAbi, 'registry', [], tag)) !== REGISTRY) throw Error(`${url}: CredentialNFT bindings changed; STOP`);
    if (await read<Hex>(url, REGISTRY, registryAbi, 'projectIdByEscrow', [D2_ESCROW], tag) !== D2_PROJECT_ID) throw Error(`${url}: D2 projectId changed; STOP`);
    if (await read<number>(url, D2_ESCROW, escrowAbi, 'projectState', [], tag) !== 3) throw Error(`${url}: D2 is no longer Completed; STOP`);
    if (getAddress(await read<string>(url, D2_ESCROW, escrowAbi, 'reviewer', [], tag)) !== COORDINATOR
      || getAddress(await read<string>(url, D2_ESCROW, escrowAbi, 'creator', [], tag)) !== D2_CREATOR) throw Error(`${url}: D2 reviewer/creator changed; STOP`);
    if (await read<boolean>(url, CREDENTIAL_NFT, credentialAbi, 'isIssued', [D2_PROJECT_ID], tag)) throw Error(`${url}: D2 credential is already issued; nothing to do. STOP`);
    if (await read<bigint>(url, CREDENTIAL_NFT, credentialAbi, 'issue', [D2_PROJECT_ID], tag, SIGNER) !== D2_TOKEN_ID) throw Error(`${url}: simulated issue() did not return the expected tokenId; STOP`);
  }
}

export async function startCredentialIssueServer(env = process.env) {
  const {mode, rpcs, receiptPath} = resolveIssueMode(env);
  if (existsSync(receiptPath)) throw Error(`${receiptPath} already exists; the mint was already recorded. STOP`);
  for (const url of rpcs) if (await rpc<Hex>(url, 'eth_chainId') !== CHAIN_HEX) throw Error(`${url} is not Sepolia; STOP`);
  const block = Math.min(...await Promise.all(rpcs.map(async url => Number(await rpc<Hex>(url, 'eth_blockNumber'))))) - (mode === 'LIVE_SEPOLIA' ? 2 : 0);
  const tag = `0x${block.toString(16)}`;
  await requireEligible(rpcs, tag);
  freshSignerNonce(await nonces(rpcs));
  const fees = deployFees(await Promise.all(rpcs.map(async url => {
    const b = await rpc<{hash: string; baseFeePerGas: Hex}>(url, 'eth_getBlockByNumber', [tag, false]);
    return {rpc: url, blockHash: b.hash, baseFeeWei: BigInt(b.baseFeePerGas), priorityWei: BigInt(await rpc<Hex>(url, 'eth_maxPriorityFeePerGas'))};
  })));
  const maxCost = ISSUE_GAS_LIMIT * fees.maxFeePerGas;
  for (const url of rpcs) if (BigInt(await rpc<Hex>(url, 'eth_getBalance', [SIGNER, tag])) < 10n * maxCost) throw Error('Signer balance below 10x max cost; STOP');
  const summary = {action: 'CredentialNFT.issue(D2) — permissionless demo mint', mode, chain: 'Sepolia (11155111)', to: `CredentialNFT ${CREDENTIAL_NFT}`,
    signerPaysGasOnly: SIGNER, credentialRecipient: `${D2_CREATOR} (D2 creator, NOT the signer)`, projectId: D2_PROJECT_ID, tokenId: D2_TOKEN_ID.toString(),
    calldata: ISSUE_CALLDATA, gasLimit: ISSUE_GAS_LIMIT.toString(), maxFeePerGasWei: fees.maxFeePerGas.toString(),
    maxPriorityFeePerGasWei: fees.maxPriorityFeePerGas.toString(), maxCostWei: maxCost.toString(), value: '0 ETH', observedAtBlock: String(block)};

  let state: {status: string; detail?: string; hash?: Hex} = {status: 'READY_FOR_OWNER_SIGNATURE'};
  let prepared: IssueTransaction | undefined;
  const finish = (record: Record<string, unknown>) => {mkdirSync(DIR, {recursive: true}); writeFileSync(receiptPath, stringify(record) + '\n', {flag: 'wx'});};
  async function watch(hash: Hex, sent: IssueTransaction) {
    const deadline = Date.now() + 30 * 60_000;
    try {
      for (;;) {
        if (Date.now() > deadline) throw Error('No receipt on both RPCs within 30 minutes. Do NOT resend; check the hash on a block explorer.');
        const seen = await Promise.all(rpcs.map(async url => ({rpc: url, tx: await rpc<any>(url, 'eth_getTransactionByHash', [hash]), receipt: await rpc<any>(url, 'eth_getTransactionReceipt', [hash])})));
        if (seen.every(o => o.tx && o.receipt)) {
          const result = verifyIssueReceipt(hash, sent, seen);
          const at = seen[0].receipt.blockNumber as string;
          const reads = result.status === 'SUCCESS' ? await Promise.all(rpcs.map(async url => ({rpc: url,
            owner: getAddress(await read<string>(url, CREDENTIAL_NFT, credentialAbi, 'ownerOf', [D2_TOKEN_ID], at)),
            locked: await read<boolean>(url, CREDENTIAL_NFT, credentialAbi, 'locked', [D2_TOKEN_ID], at),
            issued: await read<boolean>(url, CREDENTIAL_NFT, credentialAbi, 'isIssued', [D2_PROJECT_ID], at)}))) : [];
          if (result.status === 'SUCCESS') verifyMinted(reads);
          const status = result.status === 'SUCCESS' ? 'MINTED_VERIFIED' : 'REVERTED';
          finish({status, mode, hash, result, tokenId: D2_TOKEN_ID, recipient: D2_CREATOR, postMintReads: reads, gasUsed: BigInt(seen[0].receipt.gasUsed), summary, recordedUTC: new Date().toISOString()});
          state = {status, hash, detail: status === 'MINTED_VERIFIED' ? `token ${D2_TOKEN_ID} owned by ${D2_CREATOR}, locked` : 'See receipt record'};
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

  const client = buildSync({entryPoints: [resolve(import.meta.dirname, '../src/preflight/credentialIssueClient.ts')], bundle: true, write: false, platform: 'browser', format: 'iife', target: 'es2022'}).outputFiles[0].text;
  const style = 'body{font:15px system-ui;max-width:760px;margin:2rem auto;padding:0 1rem}pre{background:#f4f4f5;padding:1rem;white-space:pre-wrap;word-break:break-all}button{font-size:1rem;padding:.7rem 1.2rem}#error{color:#b91c1c}.note{background:#fef3c7;padding:.7rem 1rem}';
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>CredentialNFT D2 mint (local)</title><style>${style}</style></head><body>
<h1>CredentialNFT demo mint for project D2 — one MetaMask signature</h1><p><strong>Mode: ${mode}</strong>. Local page on 127.0.0.1:4339; not part of the public app.</p>
<p class="note">Your wallet only pays gas. The credential is minted to D2's creator ${D2_CREATOR}, not to you.</p>
<pre id="summary">Loading…</pre><p id="wallet">Looking for MetaMask…</p><button id="sign" disabled>Sign in MetaMask</button>
<p id="status"></p><pre id="hash"></pre><p id="error" role="alert"></p><script src="/credential-issue-client.js"></script></body></html>`;
  const styleHash = createHash('sha256').update(style).digest('base64');

  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', `default-src 'none'; script-src 'self'; style-src 'sha256-${styleHash}'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`);
    const send = (code: number, v: unknown) => {res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(stringify(v));};
    try {
      issueBoundary(req.method ?? '', req.headers.host, req.headers.origin, req.url ?? '', req.headers['content-type']);
      if (req.headers['sec-fetch-site'] === 'cross-site') throw Error('Cross-site request denied');
      if (req.url === '/') {res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html); return;}
      if (req.url === '/credential-issue-client.js') {res.setHeader('Content-Type', 'text/javascript; charset=utf-8'); res.end(client); return;}
      if (req.url === '/api/issue/status') return send(200, state);
      if (req.url === '/api/issue/tx') {
        if (state.hash) return send(409, {error: 'A transaction hash was already received; no second transaction is prepared.'});
        const latest = `0x${(Number(await rpc<Hex>(rpcs[0], 'eth_blockNumber')) - (mode === 'LIVE_SEPOLIA' ? 2 : 0)).toString(16)}`;
        await requireEligible(rpcs, latest); // fresh, right before MetaMask is asked
        prepared = buildIssueTransaction(freshSignerNonce(await nonces(rpcs)), fees);
        return send(200, {tx: prepared, summary: {...summary, nonce: String(Number(BigInt(prepared.nonce)))}});
      }
      if (req.url === '/api/issue/hash') {
        if (state.hash || !prepared) return send(409, {error: state.hash ? 'Hash already recorded; STOP' : 'No transaction was prepared; STOP'});
        let body = ''; for await (const chunk of req) {body += chunk; if (body.length > 1000) throw Error('Body too large');}
        const {hash} = JSON.parse(body) as {hash?: unknown};
        if (typeof hash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(hash)) throw Error('Invalid transaction hash');
        state = {status: 'WAITING_FOR_RECEIPT', hash: hash as Hex}; void watch(hash as Hex, prepared);
        return send(202, state);
      }
    } catch (cause) {send(400, {error: cause instanceof Error ? cause.message : String(cause)});}
  });
  await new Promise<void>(r => server.listen(4339, '127.0.0.1', r));
  console.log(stringify({status: 'LISTENING', url: 'http://127.0.0.1:4339', mode, summary}));
  return {server, summary, state: () => state};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) startCredentialIssueServer().catch(cause => {console.error(`REFUSED: ${cause instanceof Error ? cause.message : cause}`); process.exit(1);});
