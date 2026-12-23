/** Full rehearsal of the v2 signing queue on a private Sepolia fork, through the real page, with a fake wallet and injected faults.
 *   LD_LIBRARY_PATH=<browser libs> bun run v2:rehearsal -- --chain <id> --out <dir> [--part main|second|strangers]
 * The parts use separate forks and may run at the same time; without --part all run, one after the other.
 * Nothing leaves the machine except the read-only requests of the Anvil fork. */
import {spawn, type ChildProcess} from 'node:child_process';
import {createServer} from 'node:http';
import {cpSync, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {chromium, type Page} from 'playwright';
import {encodeFunctionData, encodeAbiParameters, getAddress, getContractAddress, keccak256, decodeFunctionResult, type Hex} from 'viem';
import {STEPS, type ContractName, type PlanContext, type Role} from '../src/preflight/v2Deploy';
import type {Session, StepStatus} from '../src/preflight/v2Queue';
import {freePort, httpRpc, json, loadArtifacts, loadChain, loadDemo, parseArgs, readJson, startAnvil} from './v2-common';
import {forkSource} from './v2-fork-source';

const args = parseArgs(process.argv.slice(2), ['smoke'], ['chain', 'out', 'part']), {chainId, chain} = loadChain(args.chain), artifacts = loadArtifacts();
if (args.part !== undefined && !['main', 'second', 'strangers'].includes(String(args.part))) throw Error('--part phải là main, second hoặc strangers');
if (typeof args.out !== 'string') throw Error('--out <thư mục> là bắt buộc');
const out = resolve(args.out); mkdirSync(out, {recursive: true});
const sleep = (ms: number) => new Promise(done => setTimeout(done, ms));
const deadline = async <T>(what: string, work: () => Promise<T | false | undefined | null>, ms = 90_000): Promise<T> => {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(150)) {const v = await work().catch(() => undefined); if (v) return v;}
  throw Error(`Hết giờ chờ: ${what}`);
};
type Row = {scenario: string; injected: string; expected: string; observed: string; ok: boolean};
const rows: Row[] = [];
const record = (scenario: string, injected: string, expected: string, observed: string, ok: boolean) => {rows.push({scenario, injected, expected, observed, ok}); console.log(`${ok ? 'ĐẠT ' : 'HỎNG'} ${scenario}: ${observed}`);};

/** JSON-RPC proxy in front of the fork, so one "provider" can die, lag or hide data while the other stays healthy. */
type Fault = {dead?: boolean; lag?: number; forgedHash?: boolean; hideReceipts?: boolean};
async function proxy(target: string) {
  const port = await freePort(), state: {fault: Fault} = {fault: {}};
  const server = createServer(async (req, res) => {
    let raw = ''; for await (const c of req) raw += c;
    const f = state.fault; if (f.dead) {req.socket.destroy(); return;}
    const body = JSON.parse(raw), reply = await (await fetch(target, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: raw})).json();
    if (f.lag && body.method === 'eth_blockNumber') reply.result = `0x${(Number(BigInt(reply.result)) - f.lag).toString(16)}`;
    if (f.forgedHash && body.method === 'eth_getBlockByNumber' && reply.result) reply.result.hash = `0x${'ab'.repeat(32)}`;
    if (f.hideReceipts && body.method === 'eth_getTransactionReceipt') reply.result = null;
    res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(reply));
  });
  await new Promise<void>(done => server.listen(port, '127.0.0.1', done));
  return {url: `http://127.0.0.1:${port}`, state, close: () => server.close()};
}

/** A local IPFS gateway, so the check of the public files runs in the rehearsal too. `pinned` holds what it serves, by CID. */
const demoFiles = loadDemo().files, pinned = new Map(demoFiles.map(f => [f.cid, Buffer.from(f.bytes)]));
const ipfs = createServer((req, res) => {const bytes = pinned.get(req.url!.replace('/ipfs/', '')); res.statusCode = bytes ? 200 : 404; res.setHeader('Content-Type', 'text/plain'); res.end(bytes ?? 'not found');}), ipfsPort = await freePort();
await new Promise<void>(done => ipfs.listen(ipfsPort, '127.0.0.1', done));

const anvil = await startAnvil(['--fork-url', (await forkSource(chain.rpcs)).url, '--chain-id', String(chainId), '--block-time', '1', '--slots-in-an-epoch', '1', '--no-storage-caching']);
const rpc = httpRpc(anvil.url), A = await proxy(anvil.url), B = await proxy(anvil.url);
const children = new Set<ChildProcess>();
process.once('exit', () => {for (const c of children) c.kill('SIGKILL'); anvil.stop();});
const nonce = async (r: Role) => Number(BigInt(await rpc.call<Hex>('eth_getTransactionCount', [chain.roles[r].address, 'latest'])));
const pauseMining = () => rpc.call('evm_setIntervalMining', [0]), resumeMining = () => rpc.call('evm_setIntervalMining', [1]);

class Desk {
  child?: ChildProcess; log = ''; port = 0;
  constructor(readonly dir: string, readonly page: Page) {}
  async start(extra: string[] = []) {
    this.port ||= await freePort(); this.log = '';
    const child = spawn('bun', ['scripts/v2-deploy.ts', '--chain', String(chainId), '--port', String(this.port), '--fork-rpc', `${A.url},${B.url}`, '--gateways', `http://127.0.0.1:${ipfsPort}/ipfs/`, '--state', this.dir, ...extra],
      {cwd: resolve(import.meta.dirname, '..'), stdio: ['ignore', 'pipe', 'pipe'], env: {...process.env, V2_DEPLOY_LIVE: ''}});
    children.add(child); this.child = child; let exit: number | null | undefined;
    child.stdout!.on('data', d => {this.log += d;}); child.stderr!.on('data', d => {this.log += d;}); child.once('exit', code => {exit = code ?? -1; children.delete(child);});
    await deadline('server mở cổng', async () => {if (exit !== undefined) throw Error(); return this.log.includes('LISTENING');}, 30_000).catch(() => {throw Error(`server không chạy: ${this.log.slice(-600)}`);});
  }
  /** kill -9: no handler runs, like a power cut for this process. */
  async kill() {const c = this.child!; const gone = new Promise(done => c.once('exit', done)); c.kill('SIGKILL'); await gone;}
  session() {return readJson<Session>(resolve(this.dir, 'session.json'));}
  status(id: string): StepStatus {return this.session().steps.find(s => s.id === id)!.status;}
  open() {return this.page.goto(`http://127.0.0.1:${this.port}/`);}
  select(r: Role) {return this.page.selectOption('#fork-account', chain.roles[r].address);}
  faults(f: Record<string, unknown>) {return this.page.evaluate(v => {(window as unknown as {v2ForkFaults: unknown}).v2ForkFaults = v;}, f);}
  recheck() {return this.page.click('#recheck');}
  locked() {return this.page.locator('#sign').isDisabled();}
  /** Force a fresh check, then wait until the button is locked and the failing check names the expected reason. */
  async blocked(reason: RegExp) {
    return deadline(`khoá vì ${reason}`, async () => {await this.recheck(); await sleep(500); const t = await this.page.locator('#checks li[data-ok=false]').allInnerTexts(); const hit = t.find(x => reason.test(x)); return hit && await this.locked() ? hit : false;});
  }
  async ready(id: string) {
    const i = STEPS.findIndex(s => s.id === id);
    await deadline(`đến bước ${id}`, async () => await this.page.locator('#status').getAttribute('data-step') === String(i + 1), 120_000);
    await this.select(STEPS[i].role);
    await deadline(`nút ký bước ${id} mở`, async () => {if (await this.page.locator('#sign').isEnabled()) return true; await this.recheck(); await sleep(400); return false;})
      .catch(async cause => {throw Error(`${cause.message}: ${(await this.page.locator('#checks li[data-ok=false]').allInnerTexts()).join(' | ')} ${await this.page.locator('#error').innerText()} ${await this.page.locator('#server').innerText()}`);});
  }
  click() {return this.page.click('#sign');}
  reach(id: string, status: StepStatus) {return deadline(`${id} ${status}`, async () => this.status(id) === status);}
  async sign(id: string) {await this.ready(id); await this.click(); await this.reach(id, 'CONFIRMED');}
}

const browser = await chromium.launch();
async function faults(desk: Desk, page: Page, sign: (id: string) => Promise<void>) {
  const address = chain.roles.deployer.address, seen = async (r: Role) => `nonce ${r} ${await nonce(r)}`;
  const journal = () => readFileSync(resolve(desk.dir, 'journal.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l) as {event: string; step?: string});
  const armedOnce = (id: string) => journal().filter(e => e.event === 'armed' && e.step === id).length;
  /** The step stays locked over several page refreshes. */
  const staysLocked = async (id: string, status: StepStatus) => {for (let i = 0; i < 8; i++) {await sleep(400); if (desk.status(id) !== status || !await desk.locked()) return false;} return true;};
  const refused = async (extra: string[]) => {const log = await desk.start(extra).then(() => '', (e: Error) => e.message); if (!log) await desk.kill(); return log.split('DỪNG: ')[1]?.trim() ?? '';};

  pinned.clear(); // like the real start: each file is published only when its step comes
  // ---- step 1: nothing signed yet
  await desk.ready('deploy-core');
  await desk.select('creator'); let why = await desk.blocked(/Ví đang chọn/); record('Sai ví', 'chọn ví creator ở bước của deployer', 'khoá, nêu ví cần', why, desk.status('deploy-core') === 'PENDING');
  await desk.select('deployer'); await desk.faults({chainId: '0x1'}); why = await desk.blocked(/Chain của ví/); record('Sai chain', 'ví ở chain 1', 'khoá, nêu chain cần', why, true); await desk.faults({});
  B.state.fault = {lag: 20}; why = await desk.blocked(/lệch nhau/); record('Hai RPC lệch: một bên trễ 20 block', 'RPC B trả block cũ', 'khoá', why, true);
  B.state.fault = {forgedHash: true}; why = await desk.blocked(/khác nhau/); record('Hai RPC lệch: hash block khác nhau', 'RPC B trả hash khác', 'khoá', why, true);
  B.state.fault = {dead: true}; why = await desk.blocked(/không trả lời/); record('Một RPC chết', 'RPC B ngắt kết nối', 'khoá, không dùng một RPC', why, true); B.state.fault = {};
  const balance = await rpc.call<Hex>('eth_getBalance', [address, 'latest']);
  await rpc.call('anvil_setBalance', [address, '0x38d7ea4c68000']); why = await desk.blocked(/Số dư/); record('Không đủ ETH', 'số dư deployer còn 0,001 ETH', 'khoá', why, true); await rpc.call('anvil_setBalance', [address, balance]);
  const other = await browser.newPage(); await other.route('**/fork-wallet.js', r => r.abort());
  await other.addInitScript(() => {
    const w = window as unknown as {asked: number}; w.asked = 0;
    const announce = () => window.dispatchEvent(new CustomEvent('eip6963:announceProvider', {detail: {info: {rdns: 'io.metamask', name: 'MetaMask'}, provider: {isMetaMask: true, request: () => {w.asked++; return Promise.resolve([]);}}}}));
    window.addEventListener('eip6963:requestProvider', announce);
  });
  await other.goto(`http://127.0.0.1:${desk.port}/`); await sleep(2500);
  const asked = await other.evaluate(() => (window as unknown as {asked: number}).asked), closed = await other.locator('#sign').isDisabled(); await other.close();
  record('MetaMask mở trang diễn tập', 'ví io.metamask tự giới thiệu', 'không gọi ví, nút khoá', `${asked} lời gọi tới ví, nút ${closed ? 'khoá' : 'mở'}`, asked === 0 && closed);

  const n0 = await nonce('deployer');
  await desk.ready('deploy-core'); await desk.kill(); await sleep(2500); const dark = await desk.locked(); await desk.start(); await desk.ready('deploy-core');
  record('Tắt server 1a: trước khi bấm ký', 'kill -9 khi PENDING', 'nút khoá khi mất server; bật lại vẫn ở bước 1', `nút ${dark ? 'khoá' : 'mở'} khi mất server; bật lại PENDING; ${await seen('deployer')}`, dark && desk.status('deploy-core') === 'PENDING' && await nonce('deployer') === n0);
  await desk.faults({reject: true}); await desk.click(); await deadline('ghi từ chối', async () => desk.session().steps[0].attempts.length === 1); await desk.faults({});
  record('Từ chối ký', 'ví trả lỗi 4001', 'về PENDING, nonce không đổi, ký lại được', `${desk.status('deploy-core')}; ${await seen('deployer')}`, desk.status('deploy-core') === 'PENDING' && await nonce('deployer') === n0);
  await desk.ready('deploy-core'); await desk.faults({neverSend: true}); await desk.click(); await desk.reach('deploy-core', 'ARMED'); await desk.kill(); await desk.start(); await desk.open();
  let held = await staysLocked('deploy-core', 'ARMED'); await desk.kill(); const noFlag = await refused(['--release', '1']); await sleep(2500); await desk.start(['--release', '1', '--i-checked-wallet-activity']); await desk.open();
  record('Tắt server 1b: đã đưa cho ví, ví chưa gửi', 'kill -9 khi ARMED', 'khoá tới khi Owner mở bằng dòng lệnh', `giữ khoá: ${held}; mở khoá thiếu cờ: "${noFlag.slice(0, 60)}…"; sau mở khoá ${desk.status('deploy-core')}`, held && /i-checked/.test(noFlag) && desk.status('deploy-core') === 'PENDING' && await nonce('deployer') === n0);
  await sign('deploy-core');

  // ---- step 2: sent, no receipt
  await desk.ready('deploy-nft'); await pauseMining(); await desk.click(); await desk.reach('deploy-nft', 'SENT'); await desk.kill(); await desk.start(); await desk.open(); held = await staysLocked('deploy-nft', 'SENT');
  await resumeMining(); await desk.reach('deploy-nft', 'CONFIRMED');
  record('Tắt server 2a: đã gửi, chưa có receipt', 'kill -9 khi SENT, chưa có block', 'không cho ký lại, tự nhận receipt', `giữ khoá: ${held}; sau đó CONFIRMED; số lần đưa cho ví: ${armedOnce('deploy-nft')}`, held && armedOnce('deploy-nft') === 1);

  /** Before a step that writes a file hash: not pinned, then pinned with one byte more, then right. The step's signer stays selected. */
  const unpinned = async (id: string, name: string) => {
    const f = demoFiles.find(x => x.name === name)!, r = STEPS.find(x => x.id === id)!.role;
    pinned.delete(f.cid); await deadline(`đến bước ${id}`, async () => await page.locator('#status').getAttribute('data-step') === String(STEPS.findIndex(x => x.id === id) + 1)); await desk.select(r);
    const missing = await desk.blocked(/Không tải được/); pinned.set(f.cid, Buffer.concat([f.bytes, Buffer.from('\n')])); const other = await desk.blocked(/khác file đã duyệt/);
    const before = await nonce(r); pinned.set(f.cid, Buffer.from(f.bytes)); await desk.ready(id);
    record(`File ${name} chưa công khai trước bước ${STEPS.findIndex(x => x.id === id) + 1}`, 'gateway không có file; sau đó trả file thừa một byte', 'khoá cả hai lần, mở khi file đúng', `${missing.slice(0, 90)}… | ${other.slice(0, 90)}… | mở lại`, armedOnce(id) === 0 && await nonce(r) === before);
  };

  // ---- step 3: sent, but the hash never reached the server
  await unpinned('create-project', 'metadata.json');
  await desk.ready('create-project'); const creatorBefore = await nonce('creator'); await pauseMining(); await desk.faults({dropHash: true}); await desk.click();
  await deadline('giao dịch vào mempool', async () => Number(BigInt(await rpc.call<Hex>('eth_getTransactionCount', [chain.roles.creator.address, 'pending']))) === creatorBefore + 1);
  await desk.kill(); await sleep(5500); const early = await refused(['--release', '3', '--i-checked-wallet-activity']); await desk.start(); await desk.open(); held = await staysLocked('create-project', 'ARMED');
  await resumeMining(); await desk.reach('create-project', 'CONFIRMED');
  record('Tắt server 2b: đã gửi, server chưa kịp nhận hash', 'kill -9, mất luôn hash ở trang', 'không cho ký lại hay mở khoá; tìm giao dịch theo nonce', `giữ khoá: ${held}; mở khoá bị từ chối: "${early.slice(0, 70)}…"; tìm lại theo nonce: ${journal().some(e => e.event === 'recovered-by-nonce')}`, held && /Nonce/.test(early) && armedOnce('create-project') === 1);

  // ---- step 4 and 5: receipt exists
  await desk.ready('approve-budget'); A.state.fault = B.state.fault = {hideReceipts: true}; await desk.click(); await desk.reach('approve-budget', 'SENT');
  const hash = desk.session().steps[3].hash!; await deadline('receipt trên chain', () => rpc.call('eth_getTransactionReceipt', [hash])); await desk.kill(); A.state.fault = B.state.fault = {}; await desk.start(); await desk.open(); await desk.reach('approve-budget', 'CONFIRMED');
  record('Tắt server 3a: chain có receipt, server chưa đọc', 'kill -9 sau khi vào block', 'tự nhận CONFIRMED', `CONFIRMED; số lần đưa cho ví: ${armedOnce('approve-budget')}`, armedOnce('approve-budget') === 1);
  await sign('register-project'); const n1 = await nonce('creator'); await desk.kill(); await desk.start(); await desk.open(); await desk.ready('faucet-contributor');
  record('Tắt server 3b: đã ghi receipt', 'kill -9 sau CONFIRMED', 'sang bước kế, không ký lại', `bước hiện tại 6; ${await seen('creator')}`, desk.status('register-project') === 'CONFIRMED' && await nonce('creator') === n1);

  // ---- step 6: wallet reports an error although it did send
  await desk.faults({failAfterSend: true}); await desk.click(); await desk.reach('faucet-contributor', 'CONFIRMED'); await desk.faults({});
  record('Ví báo lỗi nhưng đã gửi', 'lỗi -32000 sau khi gửi', 'không cho ký lại, tìm theo nonce', `CONFIRMED; số lần đưa cho ví: ${armedOnce('faucet-contributor')}`, armedOnce('faucet-contributor') === 1);
  await sign('approve-contribution');

  // ---- step 8: passes the preflight, reverts in the block
  await desk.ready('contribute');
  const slot = keccak256(encodeAbiParameters([{type: 'address'}, {type: 'uint256'}], [getAddress(address), 1n])), held0 = await rpc.call<Hex>('eth_getStorageAt', [chain.fundingToken, slot, 'latest']); // MockUSDC.balanceOf is slot 1
  await pauseMining(); await desk.click(); await desk.reach('contribute', 'SENT'); await rpc.call('anvil_setStorageAt', [chain.fundingToken, slot, `0x${'0'.repeat(64)}`]); await resumeMining(); await desk.reach('contribute', 'REVERTED');
  why = await deadline('trang báo revert', async () => {const t = await page.locator('#status').innerText(); return /revert/.test(t) && await desk.locked() ? t : false;}); await rpc.call('anvil_setStorageAt', [chain.fundingToken, slot, held0]); held = await staysLocked('contribute', 'REVERTED');
  await desk.kill(); await desk.start(['--release', '8', '--i-checked-wallet-activity']); await desk.open(); await sign('contribute');
  record('Giao dịch revert', 'mất số dư mUSDC sau khi gửi', 'khoá hàng đợi; chỉ ký lại sau khi Owner mở khoá', `${why}; giữ khoá: ${held}; sau mở khoá ký lại với nonce mới, CONFIRMED`, held && desk.status('contribute') === 'CONFIRMED');
  for (const s of STEPS.slice(8)) {if (s.id === 'submit-evidence') await unpinned(s.id, 'evidence.md'); if (s.id === 'record-decision') await unpinned(s.id, 'rationale.md'); await sign(s.id);}
}
/** A second, separate session on the same fork: situations that end or shift a session. */
async function secondSession(dir: string) {
  const page = await browser.newPage(), desk = new Desk(dir, page), from = chain.roles.deployer.address; await desk.start(); await desk.open(); await desk.ready('deploy-core');
  await rpc.call('anvil_impersonateAccount', [from]); const outside = await rpc.call<Hex>('eth_sendTransaction', [{from, to: from, value: '0x0'}]);
  const why = await desk.blocked(/Nonce của deployer/); await desk.kill();
  await deadline('giao dịch ngoài hàng đợi vào block', () => rpc.call('eth_getTransactionReceipt', [outside])); // the tool rightly refuses to start while it is pending
  await desk.start(['--reconcile']); await desk.open(); await desk.ready('deploy-core');
  record('Ví gửi giao dịch ngoài hàng đợi', 'deployer tự chuyển 0 ETH', 'khoá; --reconcile tra trên chain rồi đi tiếp', why, true);
  await desk.faults({data: `${encodeFunctionData({abi: artifacts.MockUSDC.abi, functionName: 'faucet'})}00`}); await desk.click(); await deadline('dừng', async () => desk.session().halted);
  await sleep(2500); record('Ví gửi nội dung khác bản đã duyệt', 'ví đổi calldata', 'dừng hẳn phiên', desk.session().halted!.slice(0, 160), await desk.locked() && existsSync(resolve(dir, 'session.json')));
  await desk.kill(); await page.close();
}
/** A third session: other accounts use the new contracts before and between our own signatures. */
async function strangerSession(dir: string) {
  const stranger = getAddress('0x00000000000000000000000000000000057a49e5'), page = await browser.newPage(), desk = new Desk(dir, page), id = (x: string) => STEPS.findIndex(s => s.id === x);
  await rpc.call('anvil_impersonateAccount', [stranger]); await rpc.call('anvil_setBalance', [stranger, '0x56bc75e2d63100000']);
  const send = async (to: string, data: Hex, tip: Hex = '0x3b9aca00') => rpc.call<Hex>('eth_sendTransaction', [{from: stranger, to, data, gas: '0x1c9c380', maxFeePerGas: '0x174876e800', maxPriorityFeePerGas: tip}]);
  const succeeded = (hash: Hex) => deadline('giao dịch của người lạ', async () => {const r = await rpc.call<{status: Hex} | null>('eth_getTransactionReceipt', [hash]); return r && (r.status === '0x1' || Promise.reject(Error('revert')));});
  const plan = (slug?: string): PlanContext => {const {demo} = loadDemo(); return {chain, artifacts, demo: slug ? {...demo, slug} : demo, values: desk.session().values, timestamp: Math.floor(Date.now() / 1000)};};
  const read = async (contract: ContractName, to: string, functionName: string, a: unknown[] = []) => decodeFunctionResult({abi: artifacts[contract].abi, functionName, data: await rpc.call<Hex>('eth_call', [{to, data: encodeFunctionData({abi: artifacts[contract].abi, functionName, args: a})}, 'latest'])});
  const count = () => Promise.all((['deployer', 'creator', 'reviewer'] as Role[]).map(nonce)), start = await count();
  const external = async (step: string) => deadline(`${step} do người khác`, async () => {const s = desk.session().steps[id(step)]; return s.status === 'CONFIRMED' && s.external && !s.receipt ? s : false;});

  await desk.start(); await desk.open(); await desk.sign('deploy-core');
  const foreign = STEPS[id('create-project')].build(plan('du-an-cua-nguoi-la')); await succeeded(await send(foreign.to!, foreign.data));
  await desk.sign('deploy-nft');
  const failed = await deadline('kiểm sau deploy báo dự án lạ', async () => {const v = desk.session().verification; return v.status === 'FAILED' && v.detail!;}), closed = await desk.blocked(/Chờ kiểm contract/);
  await desk.kill(); await desk.start(['--allow-projects']); await desk.open(); await desk.sign('create-project');
  const v = desk.session().values, predicted = getContractAddress({from: getAddress(v.registry!), nonce: 1n}), actual = getAddress(v.escrow!), recorded = await read('ProjectRegistry', v.registry!, 'getProject', [v.projectId]) as {escrow: string; creator: string};
  const [first] = [await read('ProjectRegistry', v.registry!, 'getProject', [await read('ProjectRegistry', v.registry!, 'projectIdAt', [0n])])] as [{escrow: string; creator: string}];
  record('Dự án lạ sau deploy, chạy --allow-projects', 'người lạ tạo dự án ngay sau bước 1', 'khoá khi chưa có cờ; có cờ thì địa chỉ Escrow lấy từ chain, không phải địa chỉ dự đoán',
    `${failed} → ${closed ? 'khoá' : ''}; dự đoán ${predicted} là Escrow của người lạ; đã ghi ${actual}`,
    /projectCount/.test(failed) && getAddress(first.escrow) === predicted && getAddress(first.creator) === stranger && actual !== predicted && getAddress(recorded.escrow) === actual && getAddress(recorded.creator) === getAddress(chain.roles.creator.address));

  for (const s of STEPS.slice(id('approve-budget'), id('contribute'))) await desk.sign(s.id);
  // Step 8. The stranger holds test tokens and has approved the Escrow; nothing below touches our three wallets.
  const usdc = (fn: string, a: unknown[] = []) => encodeFunctionData({abi: artifacts.MockUSDC.abi, functionName: fn, args: a}), goal = BigInt(loadDemo().demo.goal);
  const give = (amount: bigint, tip?: Hex) => send(actual, encodeFunctionData({abi: artifacts.MilestoneEscrow.abi, functionName: 'contribute', args: [amount]}), tip);
  const total = async () => BigInt(await read('MilestoneEscrow', actual, 'totalContributed') as bigint), asked = (d: Desk) => d.page.locator('#details tr:has(th:text-is("requestedAmount")) td').innerText();
  await succeeded(await send(chain.fundingToken, usdc('faucet'))); await succeeded(await send(chain.fundingToken, usdc('approve', [actual, goal])));
  await desk.ready('contribute'); let before = await count(); await desk.kill();

  // Full funding by someone else, on a copy of the session; the fork then returns to this point for the partial case.
  const point = await rpc.call<string>('evm_snapshot'), copy = `${dir}-full`; cpSync(dir, copy, {recursive: true});
  const full = new Desk(copy, page); await full.start(['--allow-projects']); await full.open(); await full.ready('contribute'); await succeeded(await give(goal));
  const skipped = await deadline('bước 8 do người khác góp đủ', async () => {const s = full.session().steps[id('contribute')]; return s.status === 'CONFIRMED' && s.external && !s.receipt ? s : false;});
  const unused = await nonce('deployer') === before[0]; await full.sign('activate-project');
  record('Người lạ góp đủ vốn trước bước 8', `người lạ góp ${goal} khi trang đang chờ ký`, 'bỏ qua bước 8, không ký, không tính nonce; bước 9 ký bình thường',
    `bước 8 xong ở block ${skipped.external!.blockNumber}, nonce deployer không đổi: ${unused}; bước 9 ${full.status('activate-project')}`, unused && full.status('activate-project') === 'CONFIRMED');
  await full.kill(); if (await rpc.call<boolean>('evm_revert', [point]) !== true) throw Error('evm_revert');

  await desk.start(['--allow-projects']); await desk.open(); await desk.ready('contribute'); const first8 = await asked(desk); await succeeded(await give(4_000_000n));
  const rest = await deadline('trang hiện phần còn thiếu', async () => {await desk.recheck(); await sleep(500); const t = await asked(desk); return t !== first8 && !await desk.locked() ? t : false;});
  await pauseMining(); await desk.click(); await desk.reach('contribute', 'SENT'); const chen = await give(1_000_000n, '0x174876e800'); await resumeMining(); await succeeded(chen); await desk.reach('contribute', 'REVERTED');
  await desk.kill(); await desk.start(['--allow-projects', '--release', '8', '--i-checked-wallet-activity']); await desk.open(); await desk.ready('contribute'); const last8 = await asked(desk); await desk.sign('contribute');
  const own = BigInt(await read('MilestoneEscrow', actual, 'contributions', [chain.roles.deployer.address]) as bigint);
  record('Người lạ góp một phần trước bước 8, rồi chen thêm khi ta đã ký', 'góp 4000000 lúc chờ ký, góp 1000000 cùng block với giao dịch của ta', 'chỉ góp phần thiếu; giao dịch cũ revert, không mất token; sau mở khoá góp nốt',
    `số tiền trang đưa ra: ${first8} → ${rest} → ${last8}; deployer góp ${own}, tổng ${await total()}`, first8.trim() === String(goal) && rest.trim() === String(goal - 4_000_000n) && last8.trim() === String(goal - 5_000_000n) && own === goal - 5_000_000n && await total() === goal);

  await desk.ready('activate-project'); before = await count();
  await succeeded(await send(actual, STEPS[id('activate-project')].build(plan()).data)); await external('activate-project'); await desk.ready('faucet-reviewer');
  record('Người lạ gọi trước bước 9', 'người lạ kích hoạt dự án khi trang đang chờ ký', 'sang bước 10, không ký, không tính nonce', `bước 9 xong ở block ${desk.session().steps[8].external!.blockNumber}; nonce deployer ${before[0]} → ${await nonce('deployer')}`, await nonce('deployer') === before[0]);

  for (const s of STEPS.slice(id('faucet-reviewer'), id('finalize-milestone'))) await desk.sign(s.id);
  await desk.ready('finalize-milestone'); before = await count(); await pauseMining(); await desk.click(); await desk.reach('finalize-milestone', 'SENT');
  const fast = await send(actual, STEPS[id('finalize-milestone')].build(plan()).data, '0x174876e800'); await resumeMining(); await succeeded(fast); const done = await external('finalize-milestone');
  record('Người lạ chen trước bước 17 đã ký', 'cùng block, người lạ trả phí cao hơn nên giao dịch của ta revert', 'sang bước 18, nonce đã dùng được tính đúng một lần', `lần gửi của ta: ${done.attempts.map(a => a.outcome).join()}; nonce deployer ${before[0]} → ${await nonce('deployer')}`,
    done.attempts.length === 1 && done.attempts[0].outcome === 'REVERTED' && await nonce('deployer') === before[0] + 1);

  await desk.ready('issue-credential'); before = await count(); await desk.kill(); // the stranger acts while the server is down
  await succeeded(await send(v.nft!, STEPS[id('issue-credential')].build(plan()).data)); await desk.start(['--allow-projects']); await desk.open(); await external('issue-credential');
  const token = desk.session().values.tokenId!, owner = getAddress(await read('CredentialNFT', v.nft!, 'ownerOf', [BigInt(token)]) as string);
  record('Người lạ gọi trước bước 18, server đang tắt', 'người lạ mint credential', 'sang bước 19, tokenId đọc từ chain, NFT vẫn thuộc creator', `tokenId ${token.slice(0, 12)}…, ownerOf ${owner}`,
    String(await read('CredentialNFT', v.nft!, 'tokenIdFor', [v.projectId])) === token && owner === getAddress(chain.roles.creator.address) && await nonce('deployer') === before[0]);
  await desk.sign('withdraw-funds'); await desk.sign('claim-rewards');
  const used = (await count()).map((n, i) => n - start[i]), wanted = (['deployer', 'creator', 'reviewer'] as Role[]).map(r => desk.session().steps.filter((s, i) => STEPS[i].role === r && !s.external).length + desk.session().steps.filter((_, i) => STEPS[i].role === r).flatMap(s => s.attempts).filter(a => a.outcome === 'REVERTED').length);
  record('Trọn hàng đợi khi có người lạ', '', 'mọi bước xong, số giao dịch của ba ví đúng', `deployer, creator, reviewer: ${used.join(', ')} giao dịch, cần ${wanted.join(', ')}`, used.join() === wanted.join() && desk.session().steps.every(s => s.status === 'CONFIRMED'));
  await page.screenshot({path: resolve(out, 'page-strangers.png'), fullPage: true}); await desk.kill(); await page.close();
}
async function mainSession() {
  const start = {deployer: await nonce('deployer'), creator: await nonce('creator'), reviewer: await nonce('reviewer')};
  const page = await browser.newPage(), consoleErrors: string[] = []; page.on('pageerror', e => consoleErrors.push(e.message));
  const desk = new Desk(resolve(out, 'state'), page); await desk.start(); await desk.open();
  const signed: {n: number; id: string; role: Role; call: string; gasLimit: string; maxCostEth: string}[] = [];
  const cells = async (name: string) => (await page.locator(`#details tr:has(th:text-is("${name}")) td`).innerText()).trim();
  const sign = async (id: string) => {
    await desk.ready(id); const i = STEPS.findIndex(s => s.id === id);
    signed.push({n: i + 1, id, role: STEPS[i].role, call: await cells('Gọi hàm'), gasLimit: await cells('Gas limit'), maxCostEth: await cells('Phí tối đa')});
    if (i === 0) await page.screenshot({path: resolve(out, 'page-step1.png'), fullPage: true});
    await desk.click(); await desk.reach(id, 'CONFIRMED');
  };
  if (args.smoke) for (const s of STEPS) await sign(s.id);
  else await faults(desk, page, sign);

  await deadline('v2-demo.json', async () => readJson(resolve(out, `state/deployments/${chainId}/v2-demo.json`)));
  const s = desk.session(), call = async (contract: 'MilestoneEscrow' | 'CredentialNFT', to: string, functionName: string, a: unknown[] = []) =>
    rpc.call<Hex>('eth_call', [{to, data: encodeFunctionData({abi: artifacts[contract].abi, functionName, args: a})}, 'latest']);
  const state = Number(BigInt(await call('MilestoneEscrow', s.values.escrow!, 'projectState'))), owner = getAddress(`0x${(await call('CredentialNFT', s.values.nft!, 'ownerOf', [BigInt(s.values.tokenId!)])).slice(26)}`);
  record('Trọn hàng đợi', `${STEPS.length} bước ký qua trang`, 'dự án Completed (3), NFT thuộc creator', `projectState ${state}, ownerOf ${owner}, kiểm sau deploy: ${s.verification.detail}`,
    state === 3 && owner === getAddress(chain.roles.creator.address) && s.verification.status === 'OK' && s.steps.every(x => x.status === 'CONFIRMED'));
  for (const r of ['deployer', 'creator', 'reviewer'] as Role[]) {
    const own = s.steps.filter((_, i) => STEPS[i].role === r), wanted = own.length + own.flatMap(x => x.attempts).filter(a => a.outcome === 'REVERTED').length, used = await nonce(r) - start[r];
    record(`Không gửi trùng: ${r}`, 'đếm nonce cả buổi', `${wanted} giao dịch`, `${used} giao dịch`, used === wanted);
  }
  record('Trang không lỗi JavaScript', '', '0 lỗi', `${consoleErrors.length} lỗi ${consoleErrors.join('; ')}`, consoleErrors.length === 0);
  await page.screenshot({path: resolve(out, 'page-done.png'), fullPage: true}); await desk.kill();
  writeFileSync(resolve(out, 'signed.json'), json(signed.map(x => ({...x, gasUsed: s.steps[x.n - 1].receipt!.gasUsed}))));
}
let failed: unknown;
try {
  if (!args.part || args.part === 'main') await mainSession();
  if (!args.smoke && (!args.part || args.part === 'second')) await secondSession(resolve(out, 'state-2'));
  if (!args.smoke && (!args.part || args.part === 'strangers')) await strangerSession(resolve(out, 'state-3'));
} catch (cause) {failed = cause; console.error(cause instanceof Error ? cause.stack : cause);}
writeFileSync(resolve(out, 'scenarios.json'), json(rows));
await browser.close(); A.close(); B.close(); ipfs.close();
console.log(json({rows: rows.length, failed: rows.filter(r => !r.ok).map(r => r.scenario), aborted: failed instanceof Error ? failed.message : undefined}));
process.exit(failed || rows.some(r => !r.ok) ? 1 : 0);
