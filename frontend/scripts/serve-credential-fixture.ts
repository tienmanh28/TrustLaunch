// Local-only browser fixture for the CredentialNFT dashboard badge (Phase 6, spec §12 step 5).
// Owns a fresh loopback Anvil (random free port, chain 31337), runs the existing setup-credential-anvil.ts
// (unlocked local accounts only; no key material is read or printed), then serves the Full DApp dev build
// with that fixture's environment. Never touches Sepolia or any deployment manifest.
import {spawn, spawnSync} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {availablePort} from './vesting-anvil-fixture';

const port = await availablePort(), rpc = `http://127.0.0.1:${port}`;
const anvil = spawn('anvil', ['--silent', '--host', '127.0.0.1', '--port', String(port), '--chain-id', '31337'], {stdio: 'ignore'});
let vite: ReturnType<typeof spawn> | undefined, stopping = false;
async function stop() {
  if (stopping) return; stopping = true;
  vite?.kill('SIGTERM');
  if (anvil.exitCode === null && !anvil.signalCode) {
    anvil.kill('SIGTERM');
    await new Promise<void>(accept => {anvil.once('exit', () => accept()); setTimeout(accept, 2_000).unref();});
  }
}
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.on(signal, () => {void stop().then(() => process.exit(0));});

try {
  let ready = false;
  for (let i = 0; i < 100 && !ready; ++i) {
    try {
      const response = await fetch(rpc, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({jsonrpc: '2.0', id: 1, method: 'eth_chainId'})});
      ready = (await response.json()).result === '0x7a69';
    } catch { /* the owned Anvil process is starting */ }
    if (!ready) await new Promise(r => setTimeout(r, 50));
  }
  if (!ready) throw new Error('Could not start the owned Anvil fixture.');
  const setup = spawnSync('bun', ['scripts/setup-credential-anvil.ts'], {cwd: resolve(import.meta.dirname, '..'), env: {...process.env, ANVIL_RPC_URL: rpc}, encoding: 'utf8'});
  if (setup.status !== 0) throw new Error(`setup-credential-anvil failed: ${setup.stderr.slice(-600)}`);
  const fixture = JSON.parse(readFileSync('/tmp/trustlaunch-credential-anvil.json', 'utf8')) as {rpc: string; env: Record<string, string>};
  if (fixture.rpc !== rpc) throw new Error('Fixture file does not belong to this Anvil instance.');
  const dir = resolve(import.meta.dirname, '../../.verification/p6-credential');
  mkdirSync(dir, {recursive: true});
  writeFileSync(resolve(dir, 'browser-fixture.json'), JSON.stringify(fixture, null, 2) + '\n');
  vite = spawn('bun', ['run', 'dev', '--host', '127.0.0.1', '--port', '4338', '--strictPort'], {
    cwd: resolve(import.meta.dirname, '..'), stdio: ['ignore', 'pipe', 'pipe'], env: {...process.env, ...fixture.env},
  });
  vite.stdout?.pipe(process.stdout); vite.stderr?.pipe(process.stderr);
  vite.on('exit', code => {void stop().then(() => {process.exitCode = code ?? 1;});});
  vite.on('error', () => {void stop().then(() => {process.exitCode = 1;});});
} catch (cause) {
  console.error(cause instanceof Error ? cause.message : cause);
  await stop(); process.exit(1);
}
