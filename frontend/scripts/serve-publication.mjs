import {createServer} from 'node:http';
import {readFile, stat} from 'node:fs/promises';
import {resolve, extname} from 'node:path';
import paths from '../publication.paths.json' with {type: 'json'};
const root = resolve(import.meta.dirname, '../dist');
const routes = paths.map(path => new RegExp('^' + path.replace(/:[a-zA-Z]+/g, '[^/]+') + '$'));
const mime = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon'};
createServer(async (request, response) => {
  try {
    if (!['GET', 'HEAD'].includes(request.method)) {response.writeHead(405).end(); return;}
    const path = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname);
    if (path.split('/').some(p => p.startsWith('.'))) {response.writeHead(404).end(); return;}
    let file = routes.some(route => route.test(path)) ? resolve(root, 'owner/index.html') : resolve(root, '.' + path);
    if (!file.startsWith(root + '/') && file !== root) {response.writeHead(404).end(); return;}
    try {if ((await stat(file)).isDirectory()) file = resolve(file, 'index.html'); await stat(file);}
    catch {file = resolve(root, 'index.html');}
    response.setHeader('content-type', mime[extname(file)] ?? 'application/octet-stream');
    response.end(request.method === 'HEAD' ? '' : await readFile(file));
  } catch {response.writeHead(500).end();}
}).listen(4328, '127.0.0.1', () => console.log('Publication fixture listening on 127.0.0.1:4328'));
