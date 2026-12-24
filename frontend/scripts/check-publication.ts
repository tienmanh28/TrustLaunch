import {existsSync, readFileSync, readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {scanAssets} from './public-assets-scan';
import paths from '../publication.paths.json';
import {PAGE_META, pageHtml, SHARE_IMAGE} from '../src/app/pageMeta';
const dist = resolve(import.meta.dirname, '../dist');
if (JSON.parse(readFileSync(resolve(dist, 'presentation.json'), 'utf8')).presentation !== 'owner-review') throw new Error('Presentation boundary lost');
const manifest = JSON.parse(readFileSync(resolve(dist, 'publication.json'), 'utf8'));
if (manifest.schemaVersion !== 2 || manifest.transactions !== 'disabled' || JSON.stringify(manifest.routes) !== JSON.stringify(paths.routes)) throw new Error('Publication manifest mismatch');
if (existsSync(resolve(dist, 'owner')) || existsSync(resolve(dist, '_redirects')) || existsSync(resolve(dist, '404.html'))) throw new Error('Unexpected second app, rewrite rules or 404 page');
const result = scanAssets(dist);
if (result.findings.length) throw new Error(JSON.stringify(result.findings));
const html = readFileSync(resolve(dist, 'index.html'), 'utf8');
if (!/["']\/assets\//.test(html) || html.includes('/owner/assets/')) throw new Error('Website HTML has incorrect asset base');
for (const [path, meta] of Object.entries(PAGE_META))
  if (readFileSync(resolve(dist, path === '/' ? 'index.html' : `.${path}.html`), 'utf8') !== pageHtml(html, meta)) throw new Error(`Wrong title or description: ${path}`);
if (!existsSync(resolve(dist, `.${SHARE_IMAGE}`))) throw new Error('Share image missing');
const assets = readdirSync(resolve(dist, 'assets')).filter(x => x.endsWith('.js'));
const bundles = assets.map(x => readFileSync(resolve(dist, 'assets', x), 'utf8')).join('\n');
for (const pattern of [/\/api\/(?:governance|sepolia-rpc|indexer|metadata)/, /http:\/\/(?:127\.0\.0\.1|localhost):/, /DEPLOYER_PRIVATE_KEY/, /uploads\.pinata\.cloud/])
  if (pattern.test(bundles)) throw new Error(`Private runtime in website build: ${pattern}`);
if (assets.some(x => /SepoliaCreateProjectPage|VestingPage-|GovernancePage-|LiveBeginnerPage-|fullRoutes/.test(x))) throw new Error('Development route leaked into website build');
if (!bundles.includes('owner-review') || !bundles.includes('READ-ONLY:') || !bundles.includes('eth_requestAccounts')) throw new Error('Read-only wallet policy missing');
console.log(JSON.stringify({status: 'PASS', files: result.files, chunks: assets.length, routes: paths.routes.length, legacyPrefix: paths.legacyPrefix, transactions: 'disabled'}));
