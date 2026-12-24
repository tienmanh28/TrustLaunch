/** v2 deployment and demo: one command, one local signing page, one signature at a time.
 *   bun run v2:deploy -- --chain <id> [--fork]            rehearsal on a private Anvil fork (default)
 *   bun run v2:deploy -- --chain <id> --check             read-only: balances, nonces, step 1 checks on the real RPCs, demo files on public IPFS gateways
 *   V2_DEPLOY_LIVE=1 bun run v2:deploy -- --chain <id>    real network, MetaMask only, needs the Owner's approval; shut for a finished deployment (FINISHED)
 *   ... --release <n> --i-checked-wallet-activity         unlock step n after the Owner checked the wallet's activity list
 *   ... --reconcile                                        after the wallet sent something outside the queue: look it up and go on
 *   ... --recheck                                          after CẦN KIỂM: compare every signed transaction and the state with the finalized chain
 *   ... --rpc tenderly,thirdweb                            use these approved providers (chains.json), in this order; the session continues
 * This process never holds a key and never sends a transaction to a real network. */
import {createHash, randomUUID} from 'node:crypto';
import {existsSync} from 'node:fs';
import {createServer, type IncomingMessage, type ServerResponse} from 'node:http';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildSync} from 'esbuild';
import {boundary, ESTIMATED_GAS, eth, fees, GAS_FACTORS, hex, isLoopback, PORT, resolveMode, scaleGas, STEPS, type Mode, type Role} from '../src/preflight/v2Deploy';
import {V2Queue, type PublicFile, type QueueDeps, type Rpc, type Session, type Verification} from '../src/preflight/v2Queue';
import {RpcDown} from '../src/preflight/v2Rpc';
import {chooseRpcs, DEPLOYMENTS, fileStore, git, httpRpc, json, loadArtifacts, loadChain, loadDemo, parseArgs, planDigest, requirePins, startAnvil, STATE_ROOT, writeAtomic} from './v2-common';
import {buildManifest, writeManifest} from './v2-manifest';
import {publishedCheck} from './v2-published';
import {verifyDeployment} from './v2-verify-deployment';

const FLAGS = ['fork', 'check', 'i-checked-wallet-activity', 'allow-projects', 'reconcile', 'recheck'], VALUES = ['chain', 'port', 'fork-rpc', 'state', 'release', 'gateways', 'rpc'];
/** Inputs that decide what gets signed. In live mode they must be exactly what is committed. */
const REVIEWED = ['contracts/src', 'contracts/lib', 'contracts/foundry.toml', 'contracts/remappings.txt', 'contracts/deployments/chains.json', 'contracts/deployments/v2-bytecode.json', 'contracts/deployments/demo-v2',
  'frontend/src/preflight', 'frontend/scripts', 'frontend/bun.lock'];

export function plan(argv: string[], env: Record<string, string | undefined>) {
  const args = parseArgs(argv, FLAGS, VALUES), {chainId, chain} = loadChain(args.chain), mode: Mode = resolveMode(env, !!args.fork);
  if (mode === 'LIVE' && ['port', 'fork-rpc', 'state', 'gateways'].some(k => k in args)) throw Error('--port, --fork-rpc, --state và --gateways chỉ dùng cho diễn tập');
  const forkRpcs = typeof args['fork-rpc'] === 'string' ? args['fork-rpc'].split(',') : undefined;
  if (forkRpcs && (forkRpcs.length < 2 || !forkRpcs.every(isLoopback))) throw Error('--fork-rpc cần ít nhất hai địa chỉ http://127.0.0.1:<cổng>, cách nhau bằng dấu phẩy');
  if (forkRpcs && !args.state) throw Error('--fork-rpc cần --state <thư mục> để có thể chạy tiếp');
  const gateways = typeof args.gateways === 'string' ? args.gateways.split(',') : undefined;
  if (gateways && !gateways.every(g => g.endsWith('/ipfs/') && isLoopback(g.slice(0, -5)))) throw Error('--gateways cần địa chỉ http://127.0.0.1:<cổng>/ipfs/');
  if (mode === 'FORK' && args.rpc !== undefined && !args.check) throw Error('--rpc chỉ dùng cho mạng thật hoặc --check; diễn tập dùng --fork-rpc');
  if (['release', 'reconcile', 'recheck'].filter(k => k in args).length > 1) throw Error('Mỗi lần chỉ dùng một trong --release, --reconcile, --recheck');
  const rpcs = chooseRpcs(chain.rpcs, args.rpc);
  const release = args.release === undefined ? undefined : Number(args.release);
  if (release !== undefined && (!Number.isInteger(release) || !args['i-checked-wallet-activity'])) throw Error('--release <số bước> cần kèm --i-checked-wallet-activity: Owner phải tự xem mục Activity của ví và chắc rằng giao dịch đó không có ở đấy');
  return {args, mode, chainId, chain, rpcs, forkRpcs, gateways, release, port: args.port ? Number(args.port) : PORT};
}

/** Deployments whose signing is over. The live desk stays shut for them: every step is signed and checked against the finalized chain
 * (docs/evidence/v2-deploy-20261223/DOI_CHIEU_BUOC_9_20.vi.md), and finding R4-1 is still open: when two providers disagree about a transaction,
 * --reconcile can take a step that was sent for one that was not and offer it for a second signature. Fix R4-1 before any other live deployment. */
export const FINISHED: Record<number, string> = {11155111: '0x5fB25D66298be8F610F0f00Dc638C8357155BFEb'};
export function refuseFinished(p: {mode: Mode; chainId: number; args: Record<string, unknown>}) {
  const core = FINISHED[p.chainId]; if (p.mode !== 'LIVE' || !core || p.args.check) return;
  throw Error(`Bản deploy v2 trên chain ${p.chainId} (V2CoreDeployment ${core}) đã ký xong và đã đối chiếu trên chain, nên chế độ live đã khoá. Không còn bước nào cần ký. `
    + 'Công cụ còn lỗi R4-1 chưa sửa: --reconcile có thể hiểu nhầm một giao dịch đã gửi là chưa gửi và cho ký lại lần hai. Vẫn dùng được: --check (chỉ đọc) và diễn tập trên fork.');
}

async function readOnlyCheck(p: ReturnType<typeof plan>, deps: Omit<QueueDeps, 'store' | 'rpcs' | 'mode'>) {
  let memory: Session | null = null;
  const rpcs = p.rpcs.slice(0, 2).map(u => httpRpc(u)), store = {load: () => memory, save: (s: Session) => {memory = s;}, journal: () => undefined};
  const q = await V2Queue.open({...deps, mode: 'LIVE', rpcs, store});
  const check = await q.check({account: p.chain.roles.deployer.address, chainId: hex(p.chainId)});
  const block = await rpcs[0].call<{baseFeePerGas: `0x${string}`}>('eth_getBlockByNumber', ['latest', false]);
  const fee = fees(BigInt(block.baseFeePerGas), await Promise.all(rpcs.map(async r => BigInt(await r.call<string>('eth_maxPriorityFeePerGas')))), p.chain.limits);
  const wallets = await Promise.all((Object.keys(p.chain.roles) as Role[]).map(async role => {
    const address = p.chain.roles[role].address, balances = (await Promise.all(rpcs.map(r => r.call<string>('eth_getBalance', [address, 'latest'])))).map(BigInt), balance = balances[0] < balances[1] ? balances[0] : balances[1];
    const gas = STEPS.filter(s => s.role === role).reduce((n, s) => n + scaleGas(BigInt(ESTIMATED_GAS[s.id]), GAS_FACTORS[0]), 0n), cost = gas * fee.maxFeePerGas;
    return {role, address, balanceEth: eth(balance), gasLimitTotal: String(gas), maxCostEth: eth(cost), threeTimesMaxCostEth: eth(3n * cost), enough: balance >= 3n * cost};
  }));
  const files = await Promise.all(loadDemo().files.map(async f => ({name: f.name, cid: f.cid, ...await deps.published!(f.name as PublicFile).then(detail => ({ok: true, detail}), (e: Error) => ({ok: false, detail: e.message}))})));
  const {tx, ...rest} = check;
  // Every approved provider must be able to stand in, so each one simulates step 1 with the gas limit that will be signed.
  const providers = await Promise.all(p.rpcs.map(async url => {
    const rpc = httpRpc(url, undefined, true), start = Date.now(); if (!tx) return {rpc: rpc.name, ok: false, detail: 'chưa có giao dịch bước 1 để mô phỏng'};
    const request = {from: tx.from, data: tx.data, value: tx.value, gas: tx.gas};
    return Promise.all([rpc.call<string>('eth_estimateGas', [request]), rpc.call('eth_call', [request, 'latest'])]).then(([gas]) => ({rpc: rpc.name, ok: BigInt(gas) <= BigInt(tx.gas), gas: String(BigInt(gas)), ms: Date.now() - start}), (e: Error) => ({rpc: rpc.name, ok: false, detail: e.message}));
  }));
  console.log(json({mode: 'READ_ONLY', chain: p.chain.name, maxFeePerGasWei: fee.maxFeePerGas, providers, wallets, files, step1: {...rest, dataBytes: tx ? (tx.data.length - 2) / 2 : undefined}}));
  if (!check.ok || providers.filter(x => x.ok).length < 2 || wallets.some(w => !w.enough) || files.some(f => !f.ok)) process.exitCode = 1;
}

const STYLE = `body{font:15px/1.5 system-ui;max-width:1000px;margin:1.5rem auto;padding:0 1rem;color:#18181b;background:#fff}h1{font-size:1.4rem}table{border-collapse:collapse;width:100%;margin:.5rem 0}
td,th{border:1px solid #d4d4d8;padding:.3rem .5rem;text-align:left;vertical-align:top;overflow-wrap:break-word}#details td,#steps td:nth-child(4){overflow-wrap:anywhere}#steps td:not(:nth-child(2)):not(:nth-child(4)){white-space:nowrap}#details th{width:11rem;white-space:pre-wrap;font-weight:600}
tr.now{background:#fef9c3}tr[data-status=CONFIRMED]{color:#166534}tr[data-status=REVERTED],#error,#halted,#review,#stale,li[data-ok=false]{color:#b91c1c;font-weight:600}
button{font:inherit;padding:.6rem 1rem;margin:.3rem .3rem .3rem 0}#sign:not(:disabled){background:#166534;color:#fff;border-color:#166534}#checks{list-style:none;padding:0;overflow-wrap:anywhere}.mode{padding:.5rem;border:2px solid #18181b;font-weight:700}`;

export async function startV2Deploy(argv: string[], env: Record<string, string | undefined> = process.env) {
  const p = plan(argv, env); refuseFinished(p);
  const artifacts = loadArtifacts(), {demo, files} = loadDemo();
  requirePins(artifacts);
  const digest = planDigest(p.chainId, p.chain, artifacts, demo), gitCommit = git('rev-parse', 'HEAD');
  let queue: V2Queue | undefined, anvil: Awaited<ReturnType<typeof startAnvil>> | undefined, serverNote = '', dir = '', out = '', chain = p.chain;
  const base = {chainId: p.chainId, artifacts, demo, planDigest: digest, gitCommit,
    // A rehearsal skips this unless it brings its own local gateways: the files need not be pinned to practise.
    ...(p.mode === 'LIVE' || p.args.check ? {published: publishedCheck(files)} : p.gateways ? {published: publishedCheck(files, p.gateways)} : {})};
  if (p.args.check) {await readOnlyCheck(p, {...base, chain, verify: async () => ({status: 'WAITING'})}); return;}

  // Bind first: the port is the lock that keeps a second server away from the same session file. Until the session is read and compared with
  // the chain, every request gets an immediate "starting" answer: a page left open must never wait on a port that nobody serves.
  const origin = `http://127.0.0.1:${p.port}`, boot = randomUUID();
  let serve: ((req: IncomingMessage, res: ServerResponse) => Promise<void>) | undefined;
  const server = createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store'); res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('Content-Security-Policy', "default-src 'none'");
    const send = (code: number, v: unknown) => {res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(json(v));};
    try {
      boundary(p.mode, p.port, {method: req.method, host: req.headers.host, origin: req.headers.origin, path: req.url, contentType: req.headers['content-type'], site: req.headers['sec-fetch-site'] as string | undefined});
      if (!serve) return send(503, {error: 'Server đang khởi động. Đợi dòng lệnh in LISTENING rồi tải lại trang'});
    } catch (cause) {return send(400, {error: cause instanceof Error ? cause.message : String(cause)});}
    void serve(req, res).catch(cause => send(400, {error: cause instanceof Error ? cause.message : String(cause)}));
  });
  await new Promise<void>((done, fail) => {server.once('error', cause => fail(Error(`Không mở được ${origin}: ${cause.message}. Có thể một server khác đang chạy.`))); server.listen(p.port, '127.0.0.1', done);});
  try {
    let urls = p.rpcs;
    if (p.mode === 'LIVE') {
      const dirty = git('status', '--porcelain', '--', ...REVIEWED); if (dirty) throw Error(`File quyết định nội dung ký khác bản đã commit:\n${dirty}\nDỪNG`);
      dir = resolve(STATE_ROOT, `${p.chainId}/live`); out = DEPLOYMENTS;
    } else {
      chain = {...p.chain, limits: {...p.chain.limits, releaseAfterSeconds: 5}};
      dir = typeof p.args.state === 'string' ? resolve(p.args.state) : resolve(STATE_ROOT, `${p.chainId}/fork-${new Date().toISOString().replace(/[:.]/g, '-')}`); out = resolve(dir, 'deployments');
      if (p.forkRpcs) urls = p.forkRpcs;
      else {
        anvil = await startAnvil(['--fork-url', p.chain.rpcs[0], '--chain-id', String(p.chainId), '--block-time', '2', '--slots-in-an-epoch', '1', '--no-storage-caching']);
        urls = [anvil.url, anvil.url]; process.once('exit', anvil.stop);
      }
    }
    const rpcs = urls.map((u, i) => httpRpc(u, p.mode === 'FORK' ? `fork-${'ABCDEFGH'[i]}` : undefined, urls.length > 2));
    let lastFailure = 0;
    const verify = async (s: Session, pair: Rpc[]): Promise<Verification> => {
      if (s.verification.status === 'FAILED' && Date.now() - lastFailure < 60_000) return s.verification;
      const manifest = buildManifest(s, chain, artifacts), report = await verifyDeployment({chainId: p.chainId, chain, rpcs: pair, artifacts, manifest, allowProjects: !!p.args['allow-projects']});
      if (report.status === 'FAILED') lastFailure = Date.now();
      if (report.status === 'OK') {writeAtomic(resolve(dir, 'verify-deployment.json'), `${json(report)}\n`); writeManifest(out, manifest, chain, artifacts);
        if (s.verification.status !== 'OK') console.log(p.mode === 'LIVE' ? 'Đã ghi manifest v2. Để web dùng v2: chạy `bun run deployments:sync` trong frontend rồi commit deploymentBundle.json.' : `Đã ghi manifest diễn tập vào ${out}`);}
      return {status: report.status, detail: report.detail};
    };
    queue = await V2Queue.open({...base, chain, mode: p.mode, rpcs, store: fileStore(dir), verify});
    if (p.release !== undefined) {await queue.release(p.release); console.log(`Đã mở khoá bước ${p.release}.`);}

    if (p.args.reconcile) for (const line of await queue.reconcile()) console.log(line);
    if (p.args.recheck) for (const line of await queue.recheck().catch((cause: Error) => {throw Error(`CHƯA QUA --recheck: ${cause.message}`);})) console.log(line);

    const q = queue, bundle = (name: string) => buildSync({entryPoints: [resolve(import.meta.dirname, `../src/preflight/${name}.ts`)], bundle: true, write: false, platform: 'browser', format: 'iife', target: 'es2022'}).outputFiles[0].text;
    const scripts: Record<string, string> = {'/client.js': bundle('v2DeployClient'), ...(p.mode === 'FORK' ? {'/fork-wallet.js': bundle('v2ForkWallet')} : {})};
    const wallets = (Object.keys(chain.roles) as Role[]).map(r => `<option value="${chain.roles[r].address}">${r} ${chain.roles[r].address}</option>`).join('');
    const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>TrustLaunch v2: hàng đợi ký</title><style>${STYLE}</style></head>
<body data-mode="${p.mode}" data-chain="${hex(p.chainId)}" data-boot="${boot}"><h1>TrustLaunch v2: hàng đợi ký</h1>
<p class="mode">${p.mode === 'LIVE' ? `MẠNG THẬT: ${chain.name} (${p.chainId}). Mỗi chữ ký gửi một giao dịch thật.` : `DIỄN TẬP trên fork ${chain.name}. Không có giao dịch nào ra mạng thật; MetaMask bị từ chối ở chế độ này.`}</p>
${p.mode === 'FORK' ? `<p><label>Ví diễn tập: <select id="fork-account">${wallets}</select></label></p>` : ''}
<p id="stale" role="alert"></p><button id="reload" hidden>Tải lại trang</button><p id="wallet">Đang tìm ví…</p><p id="account"></p><button id="connect" disabled>Kết nối ví</button><button id="recheck">Kiểm lại</button> <span id="checking"></span>
<p id="halted" role="alert"></p><p id="review" role="alert"></p><p id="error" role="alert"></p><p id="server"></p><p id="rpcs"></p><h2>Bước hiện tại</h2><p id="status">Đang tải…</p><table><tbody id="details"></tbody></table><ul id="checks"></ul><button id="sign" disabled>Ký</button>
<p id="verification"></p><h2>Toàn bộ hàng đợi</h2><table><thead><tr><th>#</th><th>Việc</th><th>Ví</th><th>Hàm</th><th>Trạng thái</th><th>Hash</th></tr></thead><tbody id="steps"></tbody></table>
${p.mode === 'FORK' ? '<script src="/fork-wallet.js"></script>' : ''}<script src="/client.js"></script></body></html>`;
    const csp = `default-src 'none'; script-src 'self'; style-src 'sha256-${createHash('sha256').update(STYLE).digest('base64')}'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`;

    serve = async (req, res) => {
      res.setHeader('Content-Security-Policy', csp);
      const send = (code: number, v: unknown) => {res.statusCode = code; res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(json(v));};
      if (req.url === '/') {res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html); return;}
      if (req.method === 'GET') {res.setHeader('Content-Type', 'text/javascript; charset=utf-8'); res.end(scripts[req.url!]); return;}
      let raw = ''; for await (const chunk of req) {raw += chunk; if (raw.length > 200_000) throw Error('Yêu cầu quá lớn');}
      const b = JSON.parse(raw) as Record<string, unknown>, s = (k: string) => {if (typeof b[k] !== 'string') throw Error(`Thiếu ${k}`); return b[k] as string;};
      const wallet = () => ({account: s('account'), chainId: s('chainId')});
      if (req.url === '/api/state') return send(200, {...q.view(), serverNote, boot});
      if (req.url === '/api/check') return send(200, await q.check(wallet()));
      // A page from before a restart may still report what its wallet did, but it never gets a new transaction.
      if (req.url === '/api/arm' && b.boot !== boot) throw Error('Trang này mở từ trước khi server chạy lại. Bấm "Tải lại trang"');
      if (req.url === '/api/arm') return send(200, await q.arm(s('step'), wallet(), s('digest')));
      if (req.url === '/api/sent') return send(200, {status: await q.sent(s('step'), s('armId'), s('hash'))});
      if (req.url === '/api/rejected') return send(200, {status: await q.rejected(s('step'), s('armId'), b.code)});
      if (req.url === '/api/unknown') return send(200, {status: await q.unknown(s('step'), s('armId'), s('detail'))});
      if (req.url === '/api/fork-wallet' && p.mode === 'FORK' && urls.every(isLoopback)) {
        const [tx] = b.params as [{from: string}]; if (b.method !== 'eth_sendTransaction') throw Error('Phương thức không được phép');
        // The rehearsal wallet has its own way to the fork, like MetaMask: a dead provider of the tool does not stop it.
        for (const rpc of rpcs) try {await rpc.call('anvil_impersonateAccount', [tx.from]); return send(200, {result: await rpc.call('eth_sendTransaction', [tx])});}
          catch (cause) {if (!(cause instanceof RpcDown) || rpc === rpcs.at(-1)) throw cause;}
      }
      send(404, {error: 'Không có đường dẫn này'});
    };
    let stopped = false, demoWritten = existsSync(resolve(out, `${p.chainId}/v2-demo.json`));
    const loop = async () => {
      while (!stopped) {
        try {
          await q.tick(); serverNote = '';
          if (!demoWritten && q.session.steps[STEPS.findIndex(x => x.id === 'issue-credential')].status === 'CONFIRMED') {
            writeAtomic(resolve(out, `${p.chainId}/v2-demo.json`), `${json({schemaVersion: 1, chainId: p.chainId, mode: p.mode, values: q.session.values, demo, steps: q.session.steps.filter(x => x.receipt || x.external).map(x => x.external ? {id: x.id, external: true, ...x.external} : {id: x.id, hash: x.hash, ...x.receipt})})}\n`); demoWritten = true;
          }
        } catch (cause) {serverNote = `Chưa đối chiếu được với chain: ${cause instanceof Error ? cause.message : cause}`;}
        await new Promise(done => setTimeout(done, p.mode === 'LIVE' ? 4000 : 700));
      }
    };
    void loop();
    console.log(json({status: 'LISTENING', url: origin, mode: p.mode, session: q.session.id, state: dir, rpcs: p.mode === 'FORK' ? urls : rpcs.map(r => r.name)}));
    return {url: origin, queue: q, dir, close: () => {stopped = true; server.close(); anvil?.stop();}};
  } catch (cause) {server.close(); anvil?.stop(); throw cause;}
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.once('SIGINT', () => process.exit(130)); process.once('SIGTERM', () => process.exit(143));
  startV2Deploy(process.argv.slice(2)).catch(cause => {console.error(`DỪNG: ${cause instanceof Error ? cause.message : cause}`); process.exit(1);});
}
