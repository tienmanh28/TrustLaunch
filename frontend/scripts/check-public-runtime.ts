import {readFileSync, readdirSync, existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {snapshotDigest} from '../src/blockchain/historicalSnapshot';
import pin from '../src/blockchain/snapshotPin.json';
import canonical from '../src/blockchain/phase3Deployment.json';
let bundles = '';
const dist = resolve(import.meta.dirname, '../dist');
for (const name of readdirSync(resolve(dist, 'assets'))) {
  if (!name.endsWith('.js')) continue;
  const text = readFileSync(resolve(dist, 'assets', name), 'utf8');
  bundles += text;
  if (/\/api\/(sepolia-rpc|indexer|metadata)/.test(text)) throw new Error(`Local API in production bundle: ${name}`);
  if (/uploads\.pinata\.cloud|PINATA_JWT|UPLOAD_ACCESS_TOKEN/.test(text)) throw new Error(`Server pinning code/secret binding in production bundle: ${name}`);
  if (/http:\/\/127\.0\.0\.1:8545|ws:\/\/127\.0\.0\.1:8545/.test(text)) throw new Error(`Anvil provider in production bundle: ${name}`);
}
const bytes = readFileSync(resolve(dist, 'historical/sepolia-v1.json'), 'utf8');
if (snapshotDigest(bytes) !== pin.digest) throw new Error('Built snapshot does not match integrity pin');
if (existsSync(resolve(dist, '_worker.js'))) throw new Error('Unexpected server runtime worker');
console.log('PASS: no local API/Anvil RPC in production assets; pinned static snapshot shipped; no server worker.');

for (const address of [canonical.registry.address, canonical.reviewCoordinator.address, canonical.reviewerStaking.address, canonical.fundingToken]) {
  if (!bundles.toLowerCase().includes(address.toLowerCase())) throw new Error(`Canonical deployment missing from production bundle: ${address}`);
}
console.log('PASS: canonical Phase 3 stack present in production assets; historical snapshot preserved.');

// D3 ships indexed event history with a separate immutable integrity pin.
const reviewerPin = JSON.parse(readFileSync(resolve(import.meta.dirname, '../src/blockchain/reviewerHistoryPin.json'), 'utf8'));
const reviewerBytes = readFileSync(resolve(dist, 'historical/reviewer-sepolia-v1.json'), 'utf8');
if (snapshotDigest(reviewerBytes) !== reviewerPin.digest) throw new Error('Built reviewer history does not match integrity pin');
if (!bundles.includes(reviewerPin.digest)) throw new Error('Reviewer history pin missing from built consumer');
console.log('PASS: D3 indexed reviewer history and consumer integrity pin shipped.');
