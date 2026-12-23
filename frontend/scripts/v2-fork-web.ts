/** A complete private copy of "after the v2 deployment": Sepolia fork, v2 deployed on it through the real signing page
 * (scripts/v2-deploy.ts), the manifest that tool wrote, and both websites built with that manifest.
 *   LD_LIBRARY_PATH=<browser libs> bun scripts/v2-fork-web.ts --chain 11155111 --out <dir>
 * It writes <dir>/fork-web.json and keeps running until it is stopped; scripts/v2-fork-e2e.ts drives the websites.
 * The public RPC forgets the state of the fork block after about 25 minutes ("historical state ... not available"): start a new one then.
 * Nothing is signed or sent to a real network: the fork impersonates the accounts, and no key is read. */
import {spawn, spawnSync} from 'node:child_process';
import {createServer} from 'node:http';
import {existsSync, mkdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import {extname, join, resolve} from 'node:path';
import {chromium} from 'playwright';
import {keccak256, toBytes, getAddress, type Address} from 'viem';
import {STEPS} from '../src/preflight/v2Deploy';
import type {Session} from '../src/preflight/v2Queue';
import {freePort, httpRpc, json, loadChain, parseArgs, readJson, startAnvil} from './v2-common';

export type ForkWeb = {chainId: number; anvil: string; full: string; owner: string; accounts: Record<'creator' | 'contributor' | 'reviewer' | 'visitor', Address>; startBlock: number;
  registry: Address; coordinator: Address; staking: Address; nft: Address; token: Address};
/** Fresh addresses that exist only in this rehearsal; none of the demo wallets. */
export const forkAccount = (name: string) => getAddress(`0x${keccak256(toBytes(`trustlaunch-fork-e2e:${name}`)).slice(26)}`);

async function serve(root: string): Promise<string> {
  const types: Record<string, string> = {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.webp': 'image/webp', '.md': 'text/markdown'};
  const server = createServer((req, res) => {
    const path = join(root, decodeURIComponent(new URL(req.url!, 'http://x').pathname));
    const file = path.startsWith(root) && existsSync(path) && statSync(path).isFile() ? path : join(root, 'index.html');
    res.writeHead(200, {'content-type': types[extname(file)] ?? 'application/octet-stream'}); res.end(readFileSync(file));
  });
  const port = await freePort(); await new Promise<void>(done => server.listen(port, '127.0.0.1', done));
  return `http://127.0.0.1:${port}`;
}

if (import.meta.main) {
  const args = parseArgs(process.argv.slice(2), [], ['chain', 'out']), {chainId, chain} = loadChain(args.chain), front = resolve(import.meta.dirname, '..');
  if (typeof args.out !== 'string') throw Error('--out <thư mục> là bắt buộc');
  const out = resolve(args.out); mkdirSync(out, {recursive: true});
  if (existsSync(resolve(out, 'state'))) throw Error(`${out}/state đã có; dùng thư mục mới`);
  // Anvil reads the public RPC for every block it mines. One hung request would freeze the fork for its default 45 s; give up after 5 s and retry.
  const anvil = await startAnvil(['--fork-url', chain.rpcs[0], '--chain-id', String(chainId), '--block-time', '1', '--slots-in-an-epoch', '1', '--no-storage-caching', '--timeout', '5000']);
  process.once('exit', () => anvil.stop()); for (const s of ['SIGINT', 'SIGTERM'] as const) process.once(s, () => process.exit(0));
  const rpc = httpRpc(anvil.url), startBlock = Number(BigInt(await rpc.call<string>('eth_blockNumber'))), port = await freePort(), state = resolve(out, 'state');

  // The deployment itself: the real page and queue, with the rehearsal wallet, up to the check after deployment.
  const desk = spawn('bun', ['scripts/v2-deploy.ts', '--chain', String(chainId), '--port', String(port), '--fork-rpc', `${anvil.url},${anvil.url}`, '--state', state], {cwd: front, stdio: ['ignore', 'pipe', 'inherit'], env: {...process.env, V2_DEPLOY_LIVE: ''}});
  process.once('exit', () => desk.kill('SIGKILL'));
  await new Promise<void>((done, fail) => {desk.stdout!.on('data', d => {if (String(d).includes('LISTENING')) done();}); desk.once('exit', () => fail(Error('v2-deploy.ts đã dừng')));});
  const browser = await chromium.launch(), page = await browser.newPage(), session = () => readJson<Session>(resolve(state, 'session.json')), sleep = (ms: number) => new Promise(done => setTimeout(done, ms));
  await page.goto(`http://127.0.0.1:${port}/`);
  for (const [i, step] of STEPS.slice(0, 2).entries()) {
    await page.locator(`#status[data-step="${i + 1}"]`).waitFor({timeout: 120_000}); await page.selectOption('#fork-account', chain.roles[step.role].address);
    for (let n = 0; session().steps[i].status !== 'CONFIRMED'; n++) {
      if (n > 240) throw Error(`Bước ${step.id} chưa xong: ${await page.locator('#checks').innerText()}`);
      if (session().steps[i].status === 'PENDING' && await page.locator('#sign').isEnabled()) await page.click('#sign').catch(() => undefined); else if (n % 8 === 7) await page.click('#recheck').catch(() => undefined);
      await sleep(400);
    }
  }
  const manifests = resolve(state, 'deployments'), path = resolve(manifests, String(chainId), 'v2.json');
  for (let n = 0; !existsSync(path); n++) {if (n > 240) throw Error(`Chưa có manifest: ${json(session().verification)}`); await sleep(500);}
  await browser.close(); desk.kill('SIGKILL');
  const bundle = resolve(out, 'deploymentBundle.json'), synced = spawnSync('bun', ['scripts/sync-deployments.ts', '--from', manifests, '--out', bundle], {cwd: front, encoding: 'utf8'});
  if (synced.status) throw Error(synced.stderr);
  console.log('Đã deploy v2 lên fork và sinh manifest tạm; đang build hai website.');
  await Promise.all(['full', 'owner'].map(mode => new Promise<void>((done, fail) => {
    let log = ''; const child = spawn('npx', ['vite', 'build', '--mode', mode], {cwd: front, env: {...process.env, V2_DEPLOYMENTS_BUNDLE: bundle}});
    child.stdout.on('data', d => {log += d;}); child.stderr.on('data', d => {log += d;}); child.once('exit', code => code ? fail(Error(log.slice(-2000))) : done());
  })));
  const names = ['creator', 'contributor', 'reviewer', 'visitor'] as const, accounts = Object.fromEntries(names.map(n => [n, forkAccount(n)])) as ForkWeb['accounts'], v = session().values;
  for (const a of Object.values(accounts)) {await rpc.call('anvil_impersonateAccount', [a]); await rpc.call('anvil_setBalance', [a, '0x56bc75e2d63100000']);}
  const web: ForkWeb = {chainId, anvil: anvil.url, full: await serve(resolve(front, 'dist-full-fork')), owner: await serve(resolve(front, 'dist-fork')), accounts, startBlock,
    registry: getAddress(v.registry!), coordinator: getAddress(v.coordinator!), staking: getAddress(v.staking!), nft: getAddress(v.nft!), token: getAddress(chain.fundingToken)};
  writeFileSync(resolve(out, 'fork-web.json'), json(web)); console.log(`READY ${resolve(out, 'fork-web.json')}`);
}
