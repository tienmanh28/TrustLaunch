import {readFileSync, readdirSync, existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {snapshotDigest} from '../src/blockchain/historicalSnapshot';
import pin from '../src/blockchain/snapshotPin.json';
import pinV2 from '../src/blockchain/snapshotPinV2.json';
import canonical from '../src/blockchain/phase3Deployment.json';
import {v2Deployment} from '../src/blockchain/deployments';
let bundles = '';
// Default: the published website in dist. --full: the local-only Full DApp regression build.
const full = process.argv.includes('--full');
const dist = resolve(import.meta.dirname, full ? '../dist-full' : '../dist');
const presentation = JSON.parse(readFileSync(resolve(dist, 'presentation.json'), 'utf8'));
if (presentation.presentation !== (full ? 'full-dapp' : 'owner-review')) throw new Error('Wrong presentation artifact');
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
if (snapshotDigest(readFileSync(resolve(dist, 'historical/sepolia-v2.json'), 'utf8')) !== pinV2.digest) throw new Error('Built v2 snapshot does not match integrity pin');
if (existsSync(resolve(dist, '_worker.js'))) throw new Error('Unexpected server runtime worker');
console.log('PASS: no local API/Anvil RPC in production assets; pinned static snapshot shipped; no server worker.');

// The website also keeps the read-only legacy Registry used by Project B history.
// Once the chain index has a v2 manifest its four contracts must ship too; the v1 stack stays for the read-only release.
const v2 = v2Deployment(11155111);
const required = [...(v2 ? [v2.registry, v2.coordinator, v2.staking, v2.credential] : []), canonical.registry.address, canonical.reviewCoordinator.address, canonical.reviewerStaking.address, canonical.fundingToken, ...(full ? [] : ['0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e'])];
for (const address of required) {
  if (!bundles.toLowerCase().includes(address.toLowerCase())) throw new Error(`Canonical deployment missing from production bundle: ${address}`);
}
console.log(full ? 'PASS: Full DApp canonical Phase 3 stack retained.' : 'PASS: website read-only canonical Phase 3 stack and legacy Registry retained.');

// D3 ships indexed event history with a separate immutable integrity pin.
const reviewerPin = JSON.parse(readFileSync(resolve(import.meta.dirname, '../src/blockchain/reviewerHistoryPin.json'), 'utf8'));
const reviewerBytes = readFileSync(resolve(dist, 'historical/reviewer-sepolia-v1.json'), 'utf8');
if (snapshotDigest(reviewerBytes) !== reviewerPin.digest) throw new Error('Built reviewer history does not match integrity pin');
if (!bundles.includes(reviewerPin.digest)) throw new Error('Reviewer history pin missing from built consumer');
console.log('PASS: D3 indexed reviewer history and consumer integrity pin shipped.');
