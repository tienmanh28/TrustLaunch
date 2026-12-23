/** Node-side pieces shared by the v2 deploy, verify and rehearsal scripts: files, RPC, artifacts, bytecode pins, local Anvil. */
import {execFileSync, spawn, type ChildProcess} from 'node:child_process';
import {createHash} from 'node:crypto';
import {closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, writeSync} from 'node:fs';
import {createServer} from 'node:net';
import {homedir} from 'node:os';
import {dirname, resolve} from 'node:path';
import {getAddress, keccak256, toBytes, type Hex} from 'viem';
import type {Artifacts, ChainConfig, ContractName, Demo} from '../src/preflight/v2Deploy';
import type {Session, Store} from '../src/preflight/v2Queue';
import {RpcDown, type Rpc} from '../src/preflight/v2Rpc';

export const ROOT = resolve(import.meta.dirname, '../..');
export const DEPLOYMENTS = resolve(ROOT, 'contracts/deployments');
export const STATE_ROOT = resolve(ROOT, '.verification/v2-deploy');
export const json = (v: unknown) => JSON.stringify(v, (_, x) => typeof x === 'bigint' ? x.toString() : x, 2);
export const readJson = <T = any>(path: string): T => JSON.parse(readFileSync(path, 'utf8'));

export function parseArgs(argv: string[], flags: string[], values: string[]) {
  const out: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    const name = argv[i].replace(/^--/, '');
    if (argv[i] === '--') continue;
    if (!argv[i].startsWith('--') || !flags.includes(name) && !values.includes(name) || name in out) throw Error(`Tham số không hợp lệ: ${argv[i]}`);
    if (flags.includes(name)) out[name] = true;
    else {const value = argv[++i]; if (value === undefined || value.startsWith('--')) throw Error(`--${name} thiếu giá trị`); out[name] = value;}
  }
  return out;
}

export function loadChain(chain: unknown): {chainId: number; chain: ChainConfig} {
  const all = readJson<{schemaVersion: number; chains: Record<string, ChainConfig>}>(resolve(DEPLOYMENTS, 'chains.json'));
  if (typeof chain !== 'string' || !/^[1-9]\d*$/.test(chain) || !Object.hasOwn(all.chains, chain)) throw Error(`--chain phải là một trong: ${Object.keys(all.chains).join(', ')}`);
  const c = all.chains[chain];
  if (c.rpcs.length < 2 || new Set(c.rpcs.map(u => new URL(u).host)).size !== c.rpcs.length) throw Error('chains.json phải có ít nhất hai RPC, mỗi RPC một nhà cung cấp');
  getAddress(c.fundingToken); for (const r of Object.values(c.roles)) {getAddress(r.address); if (!/^0x(?:ef0100[0-9a-f]{40})?$/.test(r.code)) throw Error('chains.json: `code` của ví phải là 0x hoặc 0xef0100 + địa chỉ');}
  return {chainId: Number(chain), chain: c};
}

const SOURCES: Record<ContractName, string> = {V2CoreDeployment: 'src/V2CoreDeployment.sol', ProjectRegistry: 'src/ProjectRegistry.sol', ReviewCoordinator: 'src/ReviewCoordinator.sol',
  ReviewerStaking: 'src/ReviewerStaking.sol', CredentialNFT: 'src/CredentialNFT.sol', MilestoneEscrow: 'src/MilestoneEscrow.sol', MockUSDC: 'src/mocks/MockUSDC.sol'};
export const sourceOf = (name: ContractName) => `${SOURCES[name]}:${name}`;
export function loadArtifacts(contracts = resolve(ROOT, 'contracts')): Artifacts {
  return Object.fromEntries(Object.keys(SOURCES).map(name => {
    const path = resolve(contracts, `out/${name}.sol/${name}.json`);
    if (!existsSync(path)) throw Error(`Thiếu ${path}; chạy forge build trong contracts/ trước`);
    const a = readJson(path);
    return [name, {abi: a.abi, bytecode: a.bytecode.object}];
  })) as Artifacts;
}
export const PINNED: ContractName[] = ['V2CoreDeployment', 'ProjectRegistry', 'ReviewCoordinator', 'ReviewerStaking', 'CredentialNFT', 'MilestoneEscrow'];
/** keccak256 of each creation bytecode, without constructor arguments. Metadata is part of it, so any source change shows. */
export const bytecodePins = (a: Artifacts) => Object.fromEntries(PINNED.map(name => [name, {initcodeKeccak256: keccak256(a[name].bytecode), initcodeBytes: (a[name].bytecode.length - 2) / 2}]));
export function requirePins(a: Artifacts) {
  const pinned = readJson(resolve(DEPLOYMENTS, 'v2-bytecode.json')).contracts, actual = bytecodePins(a);
  const wrong = PINNED.filter(name => pinned[name]?.initcodeKeccak256 !== actual[name].initcodeKeccak256);
  if (wrong.length) throw Error(`Bytecode build ra khác bản đã duyệt trong v2-bytecode.json: ${wrong.join(', ')}. DỪNG`);
}

/** CIDv1, raw codec, sha2-256: the CID that pinning the exact file bytes as one raw block produces. */
export function rawCid(bytes: Uint8Array): string {
  const input = Buffer.concat([Buffer.from([0x01, 0x55, 0x12, 0x20]), createHash('sha256').update(bytes).digest()]), alphabet = 'abcdefghijklmnopqrstuvwxyz234567';
  let bits = 0, value = 0, out = 'b';
  for (const byte of input) {value = value << 8 | byte; bits += 8; while (bits >= 5) {out += alphabet[value >>> bits - 5 & 31]; bits -= 5; value &= (1 << bits) - 1;}}
  return bits ? out + alphabet[value << 5 - bits & 31] : out;
}
/** The demo project. The three files in `pin/` are read as they are: their exact bytes are pinned, and their hashes and CIDs go on chain. */
export function loadDemo(): {demo: Demo; files: {name: string; bytes: Uint8Array; cid: string}[]} {
  const dir = resolve(DEPLOYMENTS, 'demo-v2'), project = readJson(resolve(dir, 'project.json'));
  const files = ['metadata.json', 'evidence.md', 'rationale.md'].map(name => {const bytes = new Uint8Array(readFileSync(resolve(dir, 'pin', name))); return {name, bytes, cid: rawCid(bytes)};});
  const metadata = JSON.parse(new TextDecoder().decode(files[0].bytes));
  return {files, demo: {...project, metadataHash: keccak256(files[0].bytes), metadataURI: `ipfs://${files[0].cid}`, criteriaHash: keccak256(toBytes(metadata.milestones[0].criteria)),
    evidenceHash: keccak256(files[1].bytes), evidenceURI: `ipfs://${files[1].cid}`, rationaleHash: keccak256(files[2].bytes)}};
}
/** Everything that decides what is signed. The RPC list is left out: it only decides whom we ask, and the Owner may change it mid-session. */
export const planDigest = (chainId: number, {rpcs: _, ...chain}: ChainConfig, artifacts: Artifacts, demo: Demo): Hex => keccak256(toBytes(JSON.stringify([chainId, chain, bytecodePins(artifacts), demo])));
/** `--rpc tenderly,thirdweb`: picks providers out of the approved list by a part of their host name. Nothing outside the list is accepted. */
export function chooseRpcs(approved: string[], choice: unknown): string[] {
  if (choice === undefined) return approved;
  const hosts = approved.map(u => new URL(u).host), names = String(choice).split(',').map(x => x.trim().toLowerCase());
  const picked = names.map(name => {
    const found = /^[a-z0-9.-]+$/.test(name) ? approved.filter((_, i) => hosts[i].includes(name)) : [];
    if (found.length !== 1) throw Error(`--rpc: "${name}" không chỉ đúng một RPC đã duyệt. Danh sách: ${hosts.join(', ')}`);
    return found[0];
  });
  if (picked.length < 2 || new Set(picked).size !== picked.length) throw Error(`--rpc cần ít nhất hai nhà cung cấp khác nhau. Danh sách: ${hosts.join(', ')}`);
  return picked;
}
/** Slowest approved provider on the 82,281,202 gas simulation of step 1, 2026-12-23: 1.3 s. */
export const HANG_MS = 3_000;

/** JSON-RPC over fetch. A JSON-RPC error (for example a revert) is an answer. No answer (timeout, connection, HTTP error, rate limit) is retried,
 * because every caller only reads, and then thrown as RpcDown. With another provider in reserve, use `quick`: one try of 3 seconds. */
export function httpRpc(url: string, name = new URL(url).host, quick = false): Rpc {
  const timeout = quick ? HANG_MS : 20_000, retries = quick ? 0 : 2;
  return {name, call: async <T>(method: string, params: unknown[] = []) => {
    for (let attempt = 0; ; attempt++) {
      let body: {result?: T; error?: {code?: number; message: string; data?: unknown}};
      try {
        const r = await fetch(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params}), signal: AbortSignal.timeout(timeout)});
        if (r.status === 429 || r.status >= 500) throw Error(`HTTP ${r.status}`);
        body = await r.json();
        if (body.error && ([-32005, -32029, 429].includes(body.error.code ?? 0) || /rate.?limit|too many requests/i.test(body.error.message ?? ''))) throw Error(body.error.message);
      } catch (cause) {
        if (attempt < retries && !/^(?:anvil_|evm_|eth_send)/.test(method)) {await new Promise(done => setTimeout(done, 400 * (attempt + 1))); continue;}
        throw new RpcDown(name, `${method}: ${cause instanceof Error ? cause.message : cause}`);
      }
      if (body.error || !('result' in body)) throw Error(`${name} ${method}: ${body.error?.message ?? 'không có kết quả'}`);
      return body.result as T;
    }
  }};
}

function writeDurable(path: string, text: string, flag: 'w' | 'a') {
  const fd = openSync(path, flag, 0o600);
  try {writeSync(fd, text); fsyncSync(fd);} finally {closeSync(fd);}
}
/** Atomic replace, fsync of file and directory: after a power cut the file is either the old state or the new one. */
export function writeAtomic(path: string, text: string) {
  mkdirSync(dirname(path), {recursive: true});
  writeDurable(`${path}.tmp`, text, 'w'); renameSync(`${path}.tmp`, path);
  const dir = openSync(dirname(path), 'r'); try {fsyncSync(dir);} finally {closeSync(dir);}
}
export function fileStore(dir: string): Store {
  mkdirSync(dir, {recursive: true});
  const path = resolve(dir, 'session.json');
  return {load: () => existsSync(path) ? readJson<Session>(path) : null, save: s => writeAtomic(path, `${json(s)}\n`), journal: e => writeDurable(resolve(dir, 'journal.jsonl'), `${JSON.stringify(e)}\n`, 'a')};
}

export const git = (...args: string[]) => execFileSync('git', args, {cwd: ROOT, encoding: 'utf8'}).trim();
const pinned = resolve(homedir(), '.foundry/versions/foundry-rs/foundry/v1.8.4');
export const foundry = (tool: 'anvil' | 'forge') => existsSync(resolve(pinned, tool)) ? resolve(pinned, tool) : tool;
export const freePort = () => new Promise<number>((done, fail) => {const s = createServer(); s.once('error', fail); s.listen(0, '127.0.0.1', () => {const {port} = s.address() as {port: number}; s.close(() => done(port));});});
/** A local Anvil bound to loopback. `stop` ends only the process started here. */
export async function startAnvil(args: string[], port?: number): Promise<{url: string; process: ChildProcess; stop: () => void}> {
  const p = port ?? await freePort(), url = `http://127.0.0.1:${p}`;
  const child = spawn(foundry('anvil'), ['--host', '127.0.0.1', '--port', String(p), '--silent', ...args], {stdio: ['ignore', 'ignore', 'pipe']});
  let stderr = '', ended = false; child.stderr!.on('data', d => {stderr = (stderr + d).slice(-2000);}); child.once('exit', () => {ended = true;}); child.once('error', e => {ended = true; stderr += e.message;});
  const probe = httpRpc(url);
  for (let i = 0; i < 120; i++) {
    if (ended) throw Error(`Anvil không khởi động được: ${stderr.trim()}`);
    try {await probe.call('eth_chainId'); return {url, process: child, stop: () => {child.kill();}};} catch {await new Promise(done => setTimeout(done, 250));}
  }
  child.kill(); throw Error('Anvil không trả lời sau 30 giây');
}
