import assert from 'node:assert/strict';
import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {resolve} from 'node:path';

// The single published website (Interactive Demo + Sepolia read-only) is built into dist.
const dist = resolve(import.meta.dirname, '../dist');
const deployment = JSON.parse(readFileSync(resolve(import.meta.dirname, '../wrangler.portfolio.json'), 'utf8'));
assert.equal(deployment.pages_build_output_dir, './dist', 'public hosting must use the website artifact');
assert.deepEqual(JSON.parse(readFileSync(resolve(dist, 'presentation.json'), 'utf8')), {presentation: 'owner-review', outDir: 'dist'});
assert(!existsSync(resolve(dist, 'owner')), 'no second application may be shipped under /owner');
const html = readFileSync(resolve(dist, 'index.html'), 'utf8');
assert(html.includes('/assets/') && !html.includes('/owner/assets/'), 'website must be built at the domain root');
const assets = readdirSync(resolve(dist, 'assets'));
const js = assets.filter(name => name.endsWith('.js')).map(name => readFileSync(resolve(dist, 'assets', name), 'utf8')).join('\n');
// Wallet-writing development pages and local-only modules stay out of the published bundle.
assert(!assets.some(name => /^(?:SepoliaCreateProjectPage|VestingPage|GovernancePage|LiveBeginnerPage|fullRoutes)-/.test(name)), 'development/write route chunk shipped publicly');
// The Demo previews reuse the dashboard views (their headings are expected); wallet session storage and the indexer are not.
assert(!/trustlaunch:governance:|gov_orphans/.test(js), 'Governance wallet session/indexer must remain outside public assets');
assert(!/trustlaunch:vesting:/.test(js), 'Vesting wallet session modules must remain outside public assets');
assert(js.includes('owner-review') && js.includes('READ-ONLY:') && js.includes('eth_requestAccounts'), 'read-only wallet policy missing');
assert(assets.some(name => /^LegacyRegistryView-/.test(name)), 'approved read-only legacy view missing');
console.log('PASS: one website artifact in dist at /; no /owner copy; no Full DApp write routes; read-only wallet policy present.');
