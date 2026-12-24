import {createServer} from 'node:http';
import {readFile, stat} from 'node:fs/promises';
import {resolve, extname} from 'node:path';
// Local emulation of Cloudflare Pages SPA mode: existing files are served, /a is answered with a.html when there is one,
// and every other path gets index.html.
const root = resolve(import.meta.dirname, '../dist');
const mime = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon'};
createServer(async (request, response) => {
  try {
    if (!['GET', 'HEAD'].includes(request.method)) {response.writeHead(405).end(); return;}
    const path = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    if (path.split('/').some(p => p.startsWith('.'))) {response.writeHead(404).end(); return;}
    let file = resolve(root, '.' + path);
    if (!file.startsWith(root + '/') && file !== root) {response.writeHead(404).end(); return;}
    try {if ((await stat(file)).isDirectory()) throw new Error('directory');}
    catch {file = await stat(`${file}.html`).then(() => `${file}.html`, () => resolve(root, 'index.html'));}
    response.setHeader('content-type', mime[extname(file)] ?? 'application/octet-stream');
    response.end(request.method === 'HEAD' ? '' : await readFile(file));
  } catch {response.writeHead(500).end();}
}).listen(4328, '127.0.0.1', () => console.log('Publication fixture listening on 127.0.0.1:4328'));
