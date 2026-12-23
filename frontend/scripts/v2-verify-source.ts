/** Prepare (default) or submit (--submit) source verification.
 *   bun run v2:verify-source -- --chain <id> --target v1              the seven v1 contracts, from the v1 tag
 *   bun run v2:verify-source -- --chain <id> --target v2 [--manifest <file>] [--fork-rpc <loopback url>]
 *   ... --submit                                                      send to Sourcify, and to Etherscan if ETHERSCAN_API_KEY is set
 * Each payload is compiled here with the same solc and compared with the code on chain, so a mismatch is found before anything is sent.
 * --submit is an outside action and needs the Owner's approval. */
import {execFileSync} from 'node:child_process';
import {existsSync, mkdtempSync, rmSync} from 'node:fs';
import {homedir, tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {encodeAbiParameters, keccak256, type Abi, type AbiParameter, type Hex} from 'viem';
import {isLoopback} from '../src/preflight/v2Deploy';
import type {Rpc} from '../src/preflight/v2Queue';
import {DEPLOYMENTS, foundry, httpRpc, json, loadChain, parseArgs, readJson, ROOT, sourceOf, STATE_ROOT, writeAtomic} from './v2-common';
import {CONTRACT_KEYS, type Manifest} from './v2-manifest';

export const COMPILER = '0.8.30+commit.73712a01';
export type Target = {name: string; source: string; address?: string; transactionHash?: string; createdBy?: string; constructorArguments: string[]};
type References = Record<string, {start: number; length: number}[]>;
type StandardJson = {language: string; sources: Record<string, {content: string}>; settings: Record<string, unknown>};

export function standardJson(root: string, t: Target): StandardJson {
  const text = execFileSync(foundry('forge'), ['verify-contract', '--root', root, '--show-standard-json-input', '0x0000000000000000000000000000000000000000', `${t.source}:${t.name}`], {encoding: 'utf8', maxBuffer: 1 << 28});
  return JSON.parse(text);
}
export function compile(input: StandardJson, t: Target): {abi: Abi; creation: string; runtime: string; immutables: References} {
  const solc = resolve(homedir(), '.local/share/svm/0.8.30/solc-0.8.30');
  if (!existsSync(solc)) throw Error(`Thiếu ${solc}; chạy forge build để Foundry tải solc 0.8.30`);
  if (!execFileSync(solc, ['--version'], {encoding: 'utf8'}).includes(COMPILER)) throw Error('solc không đúng bản 0.8.30');
  const wanted = {...input, settings: {...input.settings, outputSelection: {[t.source]: {[t.name]: ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object', 'evm.deployedBytecode.immutableReferences']}}}};
  const out = JSON.parse(execFileSync(solc, ['--standard-json'], {input: JSON.stringify(wanted), encoding: 'utf8', maxBuffer: 1 << 28}));
  const c = out.contracts?.[t.source]?.[t.name];
  if (!c?.evm?.bytecode?.object) throw Error(`solc không biên dịch được ${t.name}: ${out.errors?.find((e: {severity: string}) => e.severity === 'error')?.message ?? 'không rõ lý do'}`);
  return {abi: c.abi, creation: c.evm.bytecode.object, runtime: c.evm.deployedBytecode.object, immutables: c.evm.deployedBytecode.immutableReferences};
}
/** Zero the immutable slots, which are filled at deployment. Everything else, metadata hash included, must be identical. */
export function maskImmutables(code: string, references: References): string {
  let out = code.replace(/^0x/, '').toLowerCase();
  for (const {start, length} of Object.values(references).flat()) out = out.slice(0, start * 2) + '0'.repeat(length * 2) + out.slice((start + length) * 2);
  return out;
}
/** Compile contracts from a recorded commit or tag in a temporary folder, away from the working tree. The caller removes `temporary`. */
export function buildAt(ref: string, sources: string[]): {temporary: string; root: string} {
  const temporary = mkdtempSync(resolve(tmpdir(), 'trustlaunch-v1-source-')), root = resolve(temporary, 'contracts');
  try {
    execFileSync('tar', ['-x', '-C', temporary], {input: execFileSync('git', ['archive', ref, 'contracts'], {cwd: ROOT, maxBuffer: 1 << 30})});
    execFileSync(foundry('forge'), ['build', '--root', root, ...sources], {stdio: ['ignore', 'ignore', 'inherit']});
  } catch (cause) {rmSync(temporary, {recursive: true, force: true}); throw cause;}
  return {temporary, root};
}
/** Metadata records the remappings, so a payload matches exactly only with the remappings of the original build. */
const REMAPPINGS: (string[] | undefined)[] = [undefined, []];

export async function prepare(root: string, t: Target, rpcs: Rpc[]) {
  const original = standardJson(root, t), codes = t.address ? await Promise.all(rpcs.map(r => r.call<Hex>('eth_getCode', [t.address, 'latest']))) : [];
  if (codes.some(c => c === '0x' || c !== codes[0])) throw Error(`${t.name}: hai RPC không cùng trả code tại ${t.address}`);
  let input = original, built = compile(input, t), runtimeMatch: boolean | undefined;
  if (t.address) for (const remappings of REMAPPINGS) {
    if (remappings) {input = {...original, settings: {...original.settings, remappings}}; try {built = compile(input, t);} catch {continue;}}
    runtimeMatch = maskImmutables(codes[0], built.immutables) === maskImmutables(built.runtime, built.immutables);
    if (runtimeMatch) break;
  }
  const parameters = (built.abi.find(x => x.type === 'constructor') as {inputs: AbiParameter[]} | undefined)?.inputs ?? [];
  const constructorArguments = encodeAbiParameters(parameters, t.constructorArguments).slice(2);
  let creationMatch: boolean | undefined;
  if (t.transactionHash) {
    const seen = (await rpcs[0].call<{input: Hex} | null>('eth_getTransactionByHash', [t.transactionHash]))?.input.slice(2).toLowerCase() ?? '';
    creationMatch = t.createdBy ? seen.includes(built.creation) : seen === built.creation + constructorArguments; // a factory carries the child's creation code inside its own
  }
  return {input, constructorArguments, runtimeMatch, creationMatch, remappings: input.settings.remappings, creationKeccak256: keccak256(`0x${built.creation}`)};
}

const post = async (url: string, init: RequestInit) => {const r = await fetch(url, {...init, signal: AbortSignal.timeout(60_000)}), text = await r.text(); if (!r.ok) throw Error(`${new URL(url).host} HTTP ${r.status}: ${text.slice(0, 300)}`); return JSON.parse(text);};
const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
async function submitSourcify(chainId: number, t: Target, input: StandardJson) {
  const base = 'https://sourcify.dev/server/v2', known = await fetch(`${base}/contract/${chainId}/${t.address}`).then(r => r.json()).catch(() => null) as {match?: string | null} | null;
  if (known?.match === 'exact_match') return 'đã verify từ trước (exact_match)';
  const {verificationId} = await post(`${base}/verify/${chainId}/${t.address}`, {method: 'POST', headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({stdJsonInput: input, compilerVersion: COMPILER, contractIdentifier: `${t.source}:${t.name}`, creationTransactionHash: t.transactionHash})});
  for (let i = 0; i < 30; i++) {await wait(3000); const job = await post(`${base}/verify/${verificationId}`, {}); if (job.isJobCompleted) return job.contract?.match ?? `lỗi: ${job.error?.message}`;}
  return `chưa xong sau 90 giây, tra ${base}/verify/${verificationId}`;
}
async function submitEtherscan(chainId: number, t: Target, input: StandardJson, constructorArguments: string, key: string) {
  const url = `https://api.etherscan.io/v2/api?chainid=${chainId}`, form = (body: Record<string, string>) => post(url, {method: 'POST', body: new URLSearchParams({apikey: key, module: 'contract', ...body})});
  const sent = await form({action: 'verifysourcecode', codeformat: 'solidity-standard-json-input', sourceCode: JSON.stringify(input), contractaddress: t.address!, contractname: `${t.source}:${t.name}`, compilerversion: `v${COMPILER}`, constructorArguements: constructorArguments});
  if (sent.status !== '1') return String(sent.result);
  for (let i = 0; i < 20; i++) {await wait(5000); const s = await form({action: 'checkverifystatus', guid: sent.result}); if (!/pending/i.test(s.result)) return String(s.result);}
  return `chưa xong, guid ${sent.result}`;
}

async function main() {
  const args = parseArgs(process.argv.slice(2), ['submit'], ['chain', 'target', 'manifest', 'fork-rpc']), {chainId, chain} = loadChain(args.chain), fork = args['fork-rpc'] as string | undefined;
  if (args.target !== 'v1' && args.target !== 'v2') throw Error('--target phải là v1 hoặc v2');
  if (fork && (!isLoopback(fork) || args.submit)) throw Error('--fork-rpc phải là http://127.0.0.1:<cổng> và không đi cùng --submit');
  const rpcs = (fork ? [fork, fork] : chain.rpcs.slice(0, 2)).map(u => httpRpc(u)), out = resolve(STATE_ROOT, `verify-source/${chainId}-${args.target}`);
  let root = resolve(ROOT, 'contracts'), targets: Target[], temporary: string | undefined;
  try {
    if (args.target === 'v1') {
      const list = readJson(resolve(DEPLOYMENTS, 'verify-v1.json')); targets = list.chains[chainId]; if (!targets) throw Error('Chain này không có contract v1');
      ({temporary, root} = buildAt(list.sourceTag, targets.map(t => t.source)));
    } else {
      const path = resolve((args.manifest as string | undefined) ?? resolve(DEPLOYMENTS, `${chainId}/v2.json`)), manifest = existsSync(path) ? readJson<Manifest>(path) : undefined;
      if (!manifest && (args.submit || args.manifest)) throw Error(`Chưa có ${path}`);
      targets = CONTRACT_KEYS.map(([key, name]) => {
        const c = manifest?.contracts[key], source = sourceOf(name).split(':')[0], zero = '0x0000000000000000000000000000000000000000';
        return {name, source, address: c?.address, transactionHash: c?.transactionHash, createdBy: ['v2CoreDeployment', 'credentialNFT'].includes(key) ? undefined : 'V2CoreDeployment', constructorArguments: c?.constructorArguments ?? (name === 'ReviewerStaking' ? [zero, zero] : [zero])};
      });
    }
    const report = [];
    for (const t of targets) {
      const p = await prepare(root, t, rpcs); writeAtomic(resolve(out, `${t.name}.standard-input.json`), JSON.stringify(p.input));
      const row: Record<string, unknown> = {name: t.name, address: t.address ?? null, contractIdentifier: `${t.source}:${t.name}`, creationTransactionHash: t.transactionHash ?? null, constructorArguments: p.constructorArguments,
        remappings: p.remappings, runtimeMatch: p.runtimeMatch ?? null, creationMatch: p.creationMatch ?? null, creationKeccak256: p.creationKeccak256, submitted: false};
      if (args.submit) {
        if (!p.runtimeMatch) throw Error(`${t.name}: payload không khớp code trên chain, không gửi`);
        row.sourcify = await submitSourcify(chainId, t, p.input).catch(e => `lỗi: ${e.message}`);
        row.etherscan = process.env.ETHERSCAN_API_KEY ? await submitEtherscan(chainId, t, p.input, p.constructorArguments, process.env.ETHERSCAN_API_KEY).catch(e => `lỗi: ${e.message}`) : 'bỏ qua: không có ETHERSCAN_API_KEY';
        row.submitted = true;
      }
      report.push(row);
    }
    writeAtomic(resolve(out, 'report.json'), `${json({chainId, target: args.target, compiler: COMPILER, submitted: !!args.submit, contracts: report})}\n`);
    console.log(json({files: out, submitted: !!args.submit, contracts: report.map(({constructorArguments: _, ...r}) => r)}));
    if (report.some(r => r.runtimeMatch === false || r.creationMatch === false || args.submit && !/exact_match/.test(String(r.sourcify)))) process.exitCode = 1;
  } finally {if (temporary) rmSync(temporary, {recursive: true, force: true});}
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(cause => {console.error(`DỪNG: ${cause instanceof Error ? cause.message : cause}`); process.exit(1);});
