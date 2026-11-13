import {readFileSync, readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {scanAssets} from './public-assets-scan';
import paths from '../publication.paths.json';
const dist = resolve(import.meta.dirname, '../dist');
if (JSON.parse(readFileSync(resolve(dist, 'presentation.json'), 'utf8')).presentation !== 'portfolio-public'
  || JSON.parse(readFileSync(resolve(dist, 'owner/presentation.json'), 'utf8')).presentation !== 'owner-review') throw new Error('Presentation boundaries lost');
const result = scanAssets(dist);
if (result.findings.length) throw new Error(JSON.stringify(result.findings));
const redirects = readFileSync(resolve(dist, '_redirects'), 'utf8');
if (redirects !== paths.map(path => `${path} /owner/index.html 200`).join('\n') + '\n' || redirects.includes('*')) throw new Error('Unsafe Pages rewrite rules');
const html = readFileSync(resolve(dist, 'owner/index.html'), 'utf8');
if (!html.includes('/owner/assets/') || /["']\/assets\//.test(html)) throw new Error('Owner HTML has incorrect asset base');
const assets = readdirSync(resolve(dist, 'owner/assets')).filter(x => x.endsWith('.js'));
const bundles = assets.map(x => readFileSync(resolve(dist, 'owner/assets', x), 'utf8')).join('\n');
for (const pattern of [/\/api\/(?:governance|sepolia-rpc|indexer|metadata)/, /http:\/\/(?:127\.0\.0\.1|localhost):/, /DEPLOYER_PRIVATE_KEY/, /uploads\.pinata\.cloud/])
  if (pattern.test(bundles)) throw new Error(`Private runtime in owner build: ${pattern}`);
if (assets.some(x => /SepoliaCreatePage|VestingPage-|GovernancePage-|fullRoutes/.test(x))) throw new Error('Development route leaked into owner build');
if (!bundles.includes('owner-review') || !bundles.includes('READ-ONLY:') || !bundles.includes('eth_requestAccounts')) throw new Error('Read-only wallet policy missing');
console.log(JSON.stringify({status: 'PASS', files: result.files, ownerChunks: assets.length, explicitRoutes: paths.length, transactions: 'disabled'}));
