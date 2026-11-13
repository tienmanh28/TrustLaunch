import {cpSync, existsSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import paths from '../publication.paths.json';
const root = resolve(import.meta.dirname, '..');
for (const [dir, expected] of [['dist', 'portfolio-public'], ['dist-owner', 'owner-review']]) {
  if (JSON.parse(readFileSync(resolve(root, dir, 'presentation.json'), 'utf8')).presentation !== expected) throw new Error(`Wrong input: ${dir}`);
}
if (existsSync(resolve(root, 'dist/owner'))) throw new Error('Composite destination exists; build from clean targets.');
cpSync(resolve(root, 'dist-owner'), resolve(root, 'dist/owner'), {recursive: true, dereference: false});
// Explicit page routes only: a wildcard would rewrite /owner/assets/*.js to HTML. The target must be the directory URL: Pages answers a rewrite to /owner/index.html with a 308 to /owner/, which drops the deep link.
writeFileSync(resolve(root, 'dist/_redirects'), paths.map(path => `${path} /owner/ 200`).join('\n') + '\n');
writeFileSync(resolve(root, 'dist/publication.json'), JSON.stringify({schemaVersion: 1, root: 'portfolio-public', owner: 'owner-review',
  wallet: 'explicit-identity-reads-only', transactions: 'disabled', routes: paths}, null, 2) + '\n');
console.log('PASS: composed public and read-only owner artifacts with explicit Pages routes.');
