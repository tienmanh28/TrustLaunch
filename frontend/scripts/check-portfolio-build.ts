import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {resolve} from 'node:path';

const dist = resolve(import.meta.dirname, '../dist');
const deployment = JSON.parse(readFileSync(resolve(import.meta.dirname, '../wrangler.portfolio.json'), 'utf8'));
assert.equal(deployment.pages_build_output_dir, './dist', 'public hosting must use the Portfolio artifact');
assert.deepEqual(JSON.parse(readFileSync(resolve(dist, 'presentation.json'), 'utf8')), {presentation: 'portfolio-public', outDir: 'dist'});
const assets = readdirSync(resolve(dist, 'assets'));
const excluded = /^(?:Sepolia(?:CreateProject|Reviewer|Escrow|Dashboard|Projects|Project)Page|CreateProjectPage|DashboardPage|FounderDashboardPage|ProjectDetailPage|fullRoutes)-/;
assert(!assets.some(name => excluded.test(name)), 'Full DApp page chunks must not be shipped in the public output');
assert(!assets.some(name => /^VestingPage-/.test(name)), 'Vesting wallet page must not be shipped publicly');
assert(!assets.some(name => /^GovernancePage-/.test(name)), 'Governance development page must not be shipped publicly');
assert(!assets.filter(name => name.endsWith('.js')).some(name => /Governance Dashboard|trustlaunch:governance:|gov_orphans/.test(readFileSync(resolve(dist, 'assets', name), 'utf8'))), 'Governance UI/indexer must remain outside public assets');
assert(!assets.filter(name => name.endsWith('.js')).some(name => /Token Vesting Dashboard|trustlaunch:vesting:/.test(readFileSync(resolve(dist, 'assets', name), 'utf8'))), 'Vesting wallet modules must remain outside public assets');
assert(assets.some(name => /^LegacyRegistryView-/.test(name)), 'approved read-only legacy view missing');
console.log('PASS: explicit Portfolio Public artifact in dist; no Full DApp route chunks; legacy read-only view retained.');
