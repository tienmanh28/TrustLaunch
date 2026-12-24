import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import paths from '../publication.paths.json';
import {PAGE_META, pageHtml} from '../src/app/pageMeta';
const root = resolve(import.meta.dirname, '..');
if (JSON.parse(readFileSync(resolve(root, 'dist/presentation.json'), 'utf8')).presentation !== 'owner-review') throw new Error('Wrong input: dist');
if (existsSync(resolve(root, 'dist/owner')) || existsSync(resolve(root, 'dist/_redirects'))) throw new Error('Stale composite artifact; build from a clean dist.');
// One application at the domain root. Cloudflare Pages serves index.html for every unmatched path (SPA mode,
// no top-level 404.html), so deep links and legacy /owner/* links load the same app without rewrite rules;
// the app then canonicalises /owner/* to the root path client-side.
if (existsSync(resolve(root, 'dist/404.html'))) throw new Error('A top-level 404.html would disable Pages SPA fallback for deep links.');
// Cloudflare Pages answers /features with features.html when it exists. Each copy differs from index.html only in its title
// and description, which is all that link previews read; every other path still gets index.html.
const index = readFileSync(resolve(root, 'dist/index.html'), 'utf8');
for (const [path, meta] of Object.entries(PAGE_META)) if (path !== '/') {
  const file = resolve(root, `dist${path}.html`);
  mkdirSync(dirname(file), {recursive: true}); writeFileSync(file, pageHtml(index, meta));
}
writeFileSync(resolve(root, 'dist/publication.json'), JSON.stringify({schemaVersion: 2, site: 'owner-review', legacyPrefix: paths.legacyPrefix,
  legacyHandling: 'spa-fallback-then-client-canonicalisation', wallet: 'explicit-identity-reads-only', transactions: 'disabled', routes: paths.routes}, null, 2) + '\n');
console.log('PASS: packaged the single website artifact; no second app, no rewrite rules, legacy /owner links handled by the same app.');
