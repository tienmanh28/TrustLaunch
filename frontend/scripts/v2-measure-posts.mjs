// Counts public-RPC POSTs per page of a built website, before the visitor clicks Connect. Read-only.
// Usage: node scripts/v2-measure-posts.mjs <dist> <out.json> [rounds]
import {createServer} from 'node:http';
import {readFileSync, existsSync, statSync, writeFileSync} from 'node:fs';
import {extname, join, resolve} from 'node:path';
import {chromium} from '@playwright/test';

const [dist, out, rounds = '3'] = process.argv.slice(2);
if (!dist || !out) throw new Error('Usage: node scripts/v2-measure-posts.mjs <dist> <out.json> [rounds]');
const root = resolve(dist), types = {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2'};
const server = createServer((req, res) => {
  const path = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  const file = path.startsWith(root) && existsSync(path) && statSync(path).isFile() ? path : join(root, 'index.html');
  res.writeHead(200, {'content-type': types[extname(file)] ?? 'application/octet-stream'}); res.end(readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const project = process.env.MEASURE_PROJECT;
const pages = ['/', '/sepolia', '/sepolia/projects', ...(project ? [`/sepolia/projects/${project}`] : []), '/sepolia/dashboard', '/sepolia/reviewer', '/credentials'];
const rows = [];
// Pages of one round run together, each in its own browser context, so their request counts stay separate.
for (let round = 0; round < Number(rounds); round++) await Promise.all(pages.map(async path => {
  const context = await browser.newContext({locale: 'vi-VN', viewport: {width: 1440, height: 900}});
  await context.addInitScript(() => {
    // Counts EIP-6963 discovery events and every request sent to an injected provider.
    window.__wallet = 0;
    Object.defineProperty(window, 'ethereum', {configurable: true, value: {request: async () => {window.__wallet++; throw new Error('No wallet in this measurement');}, on() {}, removeListener() {}}});
    addEventListener('eip6963:requestProvider', () => window.__wallet++);
  });
  const page = await context.newPage(); let posts = 0, last = Date.now(); const methods = {}, failed = [];
  page.on('request', r => {if (r.method() !== 'POST') return; posts++; last = Date.now();
    const body = r.postDataJSON(); for (const x of Array.isArray(body) ? body : [body]) methods[x.method] = (methods[x.method] ?? 0) + 1;});
  page.on('response', r => {if (r.request().method() === 'POST') {last = Date.now(); if (!r.ok()) failed.push(r.status());}});
  await page.goto(origin + path);
  // Settled: no POST activity for 3 s, at most 40 s.
  const start = Date.now(); while (Date.now() - start < 40_000 && Date.now() - last < 3_000) await page.waitForTimeout(200);
  const text = await page.locator('main').innerText();
  rows.push({path, round, posts, methods, failed, wallet: await page.evaluate(() => window.__wallet),
    showsFunding: /\d[\d.,]* \/ [\d.,]+ mUSDC|Đã gọi đủ vốn|Tiền trong escrow/.test(text), alert: (await page.getByRole('alert').allInnerTexts()).join(' | ').slice(0, 200)});
  console.log(JSON.stringify(rows.at(-1)));
  await context.close();
}));
await browser.close(); server.close();
writeFileSync(out, JSON.stringify({measuredAt: new Date().toISOString(), rows}, null, 2) + '\n');
