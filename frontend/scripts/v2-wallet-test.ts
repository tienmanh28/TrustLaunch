/** Wallet test page, for the Owner to run before the v2 deployment:
 *   bun run v2:wallet-test -- --chain <id> --live      real network, MetaMask only, 0 ETH to the same wallet
 *   bun run v2:wallet-test -- --chain <id>             rehearsal on a private Anvil fork with a fake wallet (default)
 * This process holds no key and sends nothing to a real network; MetaMask does, after one click and one approval. */
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {resolve} from 'node:path';
import {buildSync} from 'esbuild';
import {boundary, FORK_WALLET, isLoopback, type Mode} from '../src/preflight/v2Deploy';
import {describeResult, planTest, WALLET_TEST_PORT, type SeenReceipt, type SeenTransaction} from '../src/preflight/v2WalletTest';
import {httpRpc, json, loadChain, parseArgs, startAnvil, STATE_ROOT, writeAtomic} from './v2-common';

const args = parseArgs(process.argv.slice(2), ['live'], ['chain', 'port']), {chainId, chain} = loadChain(args.chain), mode: Mode = args.live ? 'LIVE' : 'FORK', port = args.port ? Number(args.port) : WALLET_TEST_PORT;
const TEST_WALLET = '0x00000000000000000000000000000000007e57a1', EMPTY_WALLET = '0x00000000000000000000000000000000000e3a57';
let urls = chain.rpcs.slice(0, 2);
if (mode === 'FORK') {
  const anvil = await startAnvil(['--fork-url', chain.rpcs[0], '--chain-id', String(chainId), '--block-time', '1', '--no-storage-caching']); process.once('exit', anvil.stop);
  urls = [anvil.url, anvil.url]; for (const [a, v] of [[TEST_WALLET, '0x56bc75e2d63100000'], [EMPTY_WALLET, '0x1']]) await httpRpc(anvil.url).call('anvil_setBalance', [a, v]);
}
const rpcs = urls.map((u, i) => httpRpc(u, mode === 'FORK' ? `fork-${'AB'[i]}` : undefined)), both = <T>(m: string, p: unknown[] = []) => Promise.all(rpcs.map(r => r.call<T>(m, p)));
async function plan(account: string, walletChainId: string) {
  if ((await both<string>('eth_chainId')).some(id => Number(id) !== chainId)) throw Error('RPC sai chain');
  const known = /^0x[0-9a-fA-F]{40}$/.test(account);
  const [blocks, tips, balances, latest, pending] = await Promise.all([both<{baseFeePerGas: string; gasLimit: string}>('eth_getBlockByNumber', ['latest', false]), both<string>('eth_maxPriorityFeePerGas'),
    known ? both<string>('eth_getBalance', [account, 'latest']) : [], known ? both<string>('eth_getTransactionCount', [account, 'latest']) : [], known ? both<string>('eth_getTransactionCount', [account, 'pending']) : []]);
  const max = (v: string[]) => v.map(BigInt).reduce((a, b) => a > b ? a : b);
  return planTest({chainId, chain, account, walletChainId, baseFee: max(blocks.map(b => b.baseFeePerGas)), blockGasLimit: BigInt(blocks[0].gasLimit), tips: tips.map(BigInt), balances: balances.map(BigInt), nonces: [...latest, ...pending].map(Number)});
}
async function result(hash: string) {
  if (!/^0x[0-9a-fA-F]{64}$/.test(hash)) throw Error('Hash không hợp lệ');
  const [txs, receipts] = await Promise.all([both<SeenTransaction>('eth_getTransactionByHash', [hash]), both<SeenReceipt>('eth_getTransactionReceipt', [hash])]);
  const r = describeResult(hash, rpcs.map((rpc, i) => ({rpc: rpc.name, tx: txs[i], receipt: receipts[i]})));
  if (r.done) writeAtomic(resolve(STATE_ROOT, `wallet-test/${chainId}-${mode.toLowerCase()}-${hash.slice(0, 10)}.json`), `${json({mode, chainId, ...r})}\n`);
  return r;
}
const STYLE = `body{font:16px/1.55 system-ui;max-width:760px;margin:1.5rem auto;padding:0 1rem;color:#18181b;background:#fff}h1{font-size:1.4rem}.mode{padding:.5rem;border:2px solid #18181b;font-weight:700}dt{font-weight:600}dd{margin:0 0 .5rem}dd,li,#hash,#account{overflow-wrap:anywhere}
select{max-width:100%;font:inherit}button{font:inherit;padding:.6rem 1rem;margin:.3rem .3rem .3rem 0}#send:not(:disabled){background:#166534;color:#fff;border-color:#166534}#error,#reasons{color:#b91c1c;font-weight:600}#verdict{font-weight:700}`;
const bundle = (name: string) => buildSync({entryPoints: [resolve(import.meta.dirname, `../src/preflight/${name}.ts`)], bundle: true, write: false, platform: 'browser', format: 'iife', target: 'es2022'}).outputFiles[0].text;
const scripts: Record<string, string> = {'/client.js': bundle('v2WalletTestClient'), ...(mode === 'FORK' ? {'/fork-wallet.js': bundle('v2ForkWallet')} : {})};
const options = [[TEST_WALLET, 'ví thử'], [EMPTY_WALLET, 'ví không đủ ETH'], ...Object.entries(chain.roles).map(([r, v]) => [v.address, `ví demo ${r}`])].map(([a, n]) => `<option value="${a}">${n} ${a}</option>`).join('');
const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>TrustLaunch v2: thử ví</title><style>${STYLE}</style></head>
<body data-mode="${mode}" data-chain="0x${chainId.toString(16)}"><main><h1>Thử ví trước khi deploy v2</h1>
<p class="mode">${mode === 'LIVE' ? `MẠNG THẬT: ${chain.name} (${chainId}). Gửi 0 ETH từ ví tới chính ví đó.` : `DIỄN TẬP trên fork ${chain.name}. Không có gì ra mạng thật; MetaMask bị từ chối.`}</p>
<p>Mục đích: biết MetaMask và mạng có nhận gas limit của bước deploy số 1 hay không. Dùng một ví phụ, không dùng ba ví demo.</p>
${mode === 'FORK' ? `<p><label>Ví diễn tập: <select id="fork-account">${options}</select></label></p>` : ''}
<dl><dt>Gas limit</dt><dd id="gas">…</dd><dt>Số ETH tối thiểu phải có trong ví</dt><dd id="minimum">…</dd><dt>Chi phí thật tối đa (21.000 gas)</dt><dd id="cost">…</dd></dl>
<p id="wallet">Đang tìm MetaMask…</p><p id="account"></p><button id="connect" disabled>Kết nối ví</button><button id="recheck">Kiểm lại</button><ul id="reasons"></ul><button id="send" disabled>Gửi giao dịch thử 0 ETH</button>
<p id="error" role="alert"></p><h2>Kết quả</h2><p id="verdict" role="status">Chưa gửi.</p><p id="hash"></p><ul id="result"></ul></main>
${mode === 'FORK' ? '<script src="/fork-wallet.js"></script>' : ''}<script src="/client.js"></script></body></html>`;
const csp = `default-src 'none'; script-src 'self'; style-src 'sha256-${createHash('sha256').update(STYLE).digest('base64')}'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`;
const server = createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('Content-Security-Policy', csp);
  const send = (code: number, v: unknown) => {res.statusCode = code; res.setHeader('Content-Type', 'application/json'); res.end(json(v));};
  try {
    boundary(mode, port, {method: req.method, host: req.headers.host, origin: req.headers.origin, path: req.url, contentType: req.headers['content-type'], site: req.headers['sec-fetch-site'] as string | undefined}, {get: ['/', '/client.js'], post: ['/api/plan', '/api/result']});
    if (req.url === '/') {res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html); return;}
    if (req.method === 'GET') {res.setHeader('Content-Type', 'text/javascript; charset=utf-8'); res.end(scripts[req.url!]); return;}
    let raw = ''; for await (const chunk of req) {raw += chunk; if (raw.length > 10_000) throw Error('Yêu cầu quá lớn');}
    const b = JSON.parse(raw) as Record<string, unknown>;
    if (req.url === '/api/plan') return send(200, await plan(String(b.account ?? ''), String(b.chainId ?? '')));
    if (req.url === '/api/result') return send(200, await result(String(b.hash ?? '')));
    if (req.url === '/api/fork-wallet' && mode === 'FORK' && urls.every(isLoopback)) {
      const [tx] = b.params as [{from: string}]; if (b.method !== 'eth_sendTransaction') throw Error('Phương thức không được phép');
      await rpcs[0].call('anvil_impersonateAccount', [tx.from]); return send(200, {result: await rpcs[0].call('eth_sendTransaction', [tx])});
    }
    send(404, {error: 'Không có đường dẫn này'});
  } catch (cause) {send(400, {error: cause instanceof Error ? cause.message : String(cause)});}
});
server.once('error', cause => {console.error(`DỪNG: không mở được cổng ${port}: ${cause.message}`); process.exit(1);});
process.once('SIGINT', () => process.exit(130)); process.once('SIGTERM', () => process.exit(143));
server.listen(port, '127.0.0.1', () => console.log(json({status: 'LISTENING', url: `http://127.0.0.1:${port}`, mode, wallet: mode === 'LIVE' ? 'io.metamask' : FORK_WALLET})));
