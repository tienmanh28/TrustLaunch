import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import paths from '../publication.paths.json';
const root = resolve(import.meta.dirname, '..');
if (JSON.parse(readFileSync(resolve(root, 'dist/presentation.json'), 'utf8')).presentation !== 'owner-review') throw new Error('Wrong input: dist');
if (existsSync(resolve(root, 'dist/owner')) || existsSync(resolve(root, 'dist/_redirects'))) throw new Error('Stale composite artifact; build from a clean dist.');
// One application at the domain root. Cloudflare Pages serves index.html for every unmatched path (SPA mode,
// no top-level 404.html), so deep links and legacy /owner/* links load the same app without rewrite rules;
// the app then canonicalises /owner/* to the root path client-side.
if (existsSync(resolve(root, 'dist/404.html'))) throw new Error('A top-level 404.html would disable Pages SPA fallback for deep links.');
writeFileSync(resolve(root, 'dist/publication.json'), JSON.stringify({schemaVersion: 2, site: 'owner-review', legacyPrefix: paths.legacyPrefix,
  legacyHandling: 'spa-fallback-then-client-canonicalisation', wallet: 'explicit-identity-reads-only', transactions: 'disabled', routes: paths.routes}, null, 2) + '\n');
console.log('PASS: packaged the single website artifact; no second app, no rewrite rules, legacy /owner links handled by the same app.');
