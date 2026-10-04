import {readFileSync, readdirSync, existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {snapshotDigest} from '../src/blockchain/historicalSnapshot';
import pin from '../src/blockchain/snapshotPin.json';
const dist = resolve(import.meta.dirname, '../dist');
for (const name of readdirSync(resolve(dist, 'assets'))) {
  if (!name.endsWith('.js')) continue;
  const text = readFileSync(resolve(dist, 'assets', name), 'utf8');
  if (/\/api\/(sepolia-rpc|indexer|metadata)/.test(text)) throw new Error(`Local API in production bundle: ${name}`);
  if (/uploads\.pinata\.cloud|PINATA_JWT|UPLOAD_ACCESS_TOKEN/.test(text)) throw new Error(`Server pinning code/secret binding in production bundle: ${name}`);
  if (/http:\/\/127\.0\.0\.1:8545|ws:\/\/127\.0\.0\.1:8545/.test(text)) throw new Error(`Anvil provider in production bundle: ${name}`);
}
const bytes = readFileSync(resolve(dist, 'historical/sepolia-v1.json'), 'utf8');
if (snapshotDigest(bytes) !== pin.digest) throw new Error('Built snapshot does not match integrity pin');
if (existsSync(resolve(dist, '_worker.js'))) throw new Error('Unexpected server runtime worker');
console.log('PASS: no local API/Anvil RPC in production assets; pinned static snapshot shipped; no server worker.');
