/** Verifies the v1 and v2 contracts on Sepolia Etherscan. Start it with verify-etherscan.sh, which asks for the API key.
 * v1 is compiled from the tag v1-sepolia-final in a temporary git worktree, v2 from this checkout. A payload is sent only if it compiles to the code
 * that is on chain, creation code included. A verified contract is skipped, so a second run is safe. Nothing is written to disk.
 *   --dry-run   compile and compare everything, contact two public RPCs, never contact Etherscan */
import {execFileSync} from 'node:child_process';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {etherscan} from '../src/preflight/etherscanVerify';
import {foundry, httpRpc, loadChain, parseArgs, ROOT} from './v2-common';
import {COMPILER, prepare, targetsOf, type Target} from './v2-verify-source';

const key = process.env.ETHERSCAN_API_KEY ?? '';
delete process.env.ETHERSCAN_API_KEY; // git, forge and solc started below must not inherit it
const git = (...args: string[]) => execFileSync('git', args, {cwd: ROOT, stdio: ['ignore', 'ignore', 'pipe'], env: process.env});

let temporary: string | undefined;
function cleanUp() {
  if (!temporary) return;
  const folder = temporary; temporary = undefined;
  try {git('worktree', 'remove', '--force', resolve(folder, 'v1'));} catch {/* the worktree was never added */}
  rmSync(folder, {recursive: true, force: true});
}
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => {cleanUp(); process.exit(130);});

function v1Source(tag: string, targets: Target[]): string {
  temporary = mkdtempSync(resolve(tmpdir(), 'trustlaunch-v1-'));
  const folder = resolve(temporary, 'v1'), root = resolve(folder, 'contracts');
  git('worktree', 'add', '--detach', folder, tag);
  execFileSync(foundry('forge'), ['build', '--root', root, ...targets.map(t => t.source)], {stdio: ['ignore', 'ignore', 'inherit'], env: process.env});
  return root;
}

async function main() {
  const args = parseArgs(process.argv.slice(2), ['dry-run'], []), dry = !!args['dry-run'];
  if (!dry && !key) throw Error('Chạy bằng scripts/verify-etherscan.sh để nhập API key');
  const {chainId, chain} = loadChain('11155111'), rpcs = chain.rpcs.slice(0, 2).map(u => httpRpc(u)), client = dry ? undefined : etherscan({key, chainId});
  let failed = 0;
  for (const release of ['v1', 'v2', 'v2-demo']) {
    const {targets, sourceTag} = targetsOf(release, chainId), root = sourceTag ? v1Source(sourceTag, targets) : resolve(ROOT, 'contracts');
    for (const t of targets) {
      const line = (text: string) => console.log(`${release.padEnd(8)}${t.name.padEnd(28)}${t.address}  ${text}`);
      try {
        const p = await prepare(root, t, rpcs);
        if (!p.runtimeMatch || p.creationMatch === false) throw Error('source không khớp code trên chain, không gửi');
        if (!client) {line(`khớp; sẽ gửi ${Math.round(JSON.stringify(p.input).length / 1024)} KB, tham số khởi tạo ${p.constructorArguments.length / 2} byte`); continue;}
        const {outcome, detail} = await client.verify({address: t.address!, contractName: `${t.source}:${t.name}`, compiler: COMPILER, standardJson: JSON.stringify(p.input), constructorArguments: p.constructorArguments});
        if (outcome === 'failed') failed++;
        line(`${outcome === 'failed' ? 'LỖI: ' : 'XONG: '}${detail}`);
      } catch (cause) {failed++; line(`LỖI: ${cause instanceof Error ? cause.message : cause}`);}
    }
    cleanUp();
  }
  console.log(failed ? `Còn ${failed} contract chưa xong. Chạy lại cùng lệnh; contract đã verify sẽ được bỏ qua.` : dry ? 'Dry-run đạt: chưa gửi gì tới Etherscan.' : 'Tất cả đã verify.');
  if (failed) process.exitCode = 1;
}
main().catch(cause => {console.error(`DỪNG: ${cause instanceof Error ? cause.message : cause}`); process.exitCode = 1;}).finally(cleanUp);
