// @vitest-environment node
import {createServer, type Server} from 'node:http';
import type {AddressInfo} from 'node:net';
import {readdirSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {afterEach, describe, expect, it} from 'vitest';
import {DEPLOYMENTS, loadDemo} from './v2-common';
import {plan} from './v2-deploy';
import {publishedCheck, PUBLIC_GATEWAYS} from './v2-published';

const {files} = loadDemo(), file = files[0], servers: Server[] = [];
type Reply = {status?: number; type?: string; body?: string | Uint8Array; hang?: boolean};
/** A gateway on loopback that gives `reply` for every CID. */
async function gateway(reply: Reply, seen: string[] = []) {
  const s = createServer((req, res) => {seen.push(req.url!); if (reply.hang) return; res.statusCode = reply.status ?? 200; res.setHeader('Content-Type', reply.type ?? 'text/plain'); res.end(reply.body ?? file.bytes);});
  servers.push(s); await new Promise<void>(done => s.listen(0, '127.0.0.1', done)); return `http://127.0.0.1:${(s.address() as AddressInfo).port}/ipfs/`;
}
const check = (gateways: string[], extra = {}) => publishedCheck(files, gateways, {timeoutMs: 300, ...extra})('metadata.json');
afterEach(() => {for (const s of servers.splice(0)) {s.closeAllConnections(); s.close();}});

describe('the demo files to pin', () => {
  it('are exactly three, and the queue uses their bytes as they are', () => {
    const dir = resolve(DEPLOYMENTS, 'demo-v2/pin'); expect(readdirSync(dir).sort()).toEqual(['evidence.md', 'metadata.json', 'rationale.md']);
    for (const f of files) expect(Buffer.from(f.bytes).equals(readFileSync(resolve(dir, f.name)))).toBe(true);
  });
  it('keep the metadata as one line without a final newline', () => {
    const text = Buffer.from(file.bytes).toString(); expect(text).toBe(JSON.stringify(JSON.parse(text))); expect(file.cid).toMatch(/^bafkreiaq7d4w/);
  });
});

describe('which gateways', () => {
  const live = {V2_DEPLOY_LIVE: '1'}, local = 'http://127.0.0.1:9/ipfs/';
  it('live mode cannot be pointed at other gateways; a rehearsal takes loopback only', () => {
    expect(() => plan(['--chain', '11155111', '--gateways', local], live)).toThrow(/diễn tập/); expect(() => plan(['--chain', '11155111', '--gateways', PUBLIC_GATEWAYS[0]], {})).toThrow(/127\.0\.0\.1/);
    expect(plan(['--chain', '11155111', '--gateways', local], {})).toMatchObject({mode: 'FORK', gateways: [local]}); expect(PUBLIC_GATEWAYS.every(g => new URL(g).protocol === 'https:')).toBe(true);
  });
});

describe('download by CID', () => {
  it('passes when a gateway returns the same bytes, and asks by CID', async () => {
    const seen: string[] = []; expect(await check([await gateway({}, seen), await gateway({status: 504})])).toMatch(/1\/2/); expect(seen).toEqual([`/ipfs/${file.cid}`]);
  });
  it('locks when no gateway has the file', async () => {await expect(check([await gateway({status: 404}), await gateway({hang: true})])).rejects.toThrow(/Không tải được metadata.json/);});
  it('locks on one changed byte, even if another gateway is right', async () => {
    await expect(check([await gateway({}), await gateway({body: Buffer.concat([file.bytes, Buffer.from('\n')])})])).rejects.toThrow(/khác/);
  });
  it('does not count an HTML page from a gateway as the file', async () => {
    await expect(check([await gateway({type: 'text/html', body: '<html>'})])).rejects.toThrow(/Không tải được/); expect(await check([await gateway({}), await gateway({type: 'text/html', body: '<html>'})])).toMatch(/1\/2/);
  });
  it('remembers a success for a short time only, and never a failure', async () => {
    const reply: Reply = {status: 404}; let now = 0; const run = publishedCheck(files, [await gateway(reply)], {timeoutMs: 300, now: () => now});
    await expect(run('metadata.json')).rejects.toThrow(); reply.status = 200; await run('metadata.json'); reply.status = 404; now = 30_000; await run('metadata.json'); now = 61_000; await expect(run('metadata.json')).rejects.toThrow();
  });
  it('refuses a name that is not in the list', async () => {await expect(publishedCheck(files, [])('other.md' as never)).rejects.toThrow();});
});
