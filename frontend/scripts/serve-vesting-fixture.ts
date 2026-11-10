import {spawn} from 'node:child_process';
import {mkdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {startVestingFixture} from './vesting-anvil-fixture';

const fixture = await startVestingFixture();
const dir = resolve(import.meta.dirname, '../../.verification/p5-04');
mkdirSync(dir, {recursive: true});
writeFileSync(resolve(dir, 'browser-fixture.json'), JSON.stringify(fixture.data, null, 2) + '\n');
const vite = spawn('bun', ['run', 'dev', '--host', '127.0.0.1', '--port', '4334', '--strictPort'], {
  cwd: resolve(import.meta.dirname, '..'), stdio: ['ignore', 'pipe', 'pipe'], env: {...process.env,
    VITE_ONCHAIN_CHAIN_ID: '31337', VITE_VESTING_RPC_URL: fixture.data.rpcUrl, VITE_VESTING_VAULT_ADDRESS: fixture.data.vault},
});
vite.stdout.pipe(process.stdout); vite.stderr.pipe(process.stderr);
let stopping = false;
async function stop() {
  if (stopping) return; stopping = true;
  vite.kill('SIGTERM'); await fixture.stop();
}
for (const signal of ['SIGTERM', 'SIGINT'] as const) process.on(signal, () => {void stop().then(() => process.exit(0));});
vite.on('exit', code => {void stop().then(() => {process.exitCode = code ?? 1;});});
vite.on('error', () => {void stop().then(() => {process.exitCode = 1;});});
