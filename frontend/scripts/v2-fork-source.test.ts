// @vitest-environment node
import {createServer, type Server} from 'node:http';
import type {AddressInfo} from 'node:net';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {forkSource} from './v2-fork-source';

const open: Server[] = [];
/** A public RPC that answers with `reply`, or never answers when it is undefined. */
async function rpc(reply?: object, status = 200) {
  const seen: string[] = [], server = createServer((req, res) => {let body = ''; req.on('data', d => {body += d;}); req.on('end', () => {seen.push(body); if (reply) {res.statusCode = status; res.end(JSON.stringify(reply));}});});
  open.push(server); await new Promise<void>(done => server.listen(0, '127.0.0.1', done));
  return {url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, seen};
}
const ask = async (url: string, method = 'eth_getStorageAt') => (await fetch(url, {method: 'POST', body: JSON.stringify({jsonrpc: '2.0', id: 7, method, params: []})})).json();
const good = {jsonrpc: '2.0', id: 7, result: '0x1'};
afterEach(() => {vi.unstubAllGlobals(); for (const s of open.splice(0)) {s.closeAllConnections(); s.close();}});

describe('the RPC a rehearsal fork reads', () => {
  it('asks the next public RPC when one hangs', async () => {
    const hung = await rpc(), fine = await rpc(good), source = await forkSource([hung.url, fine.url], 100); open.push(source.server);
    expect(await ask(source.url)).toEqual(good); expect(hung.seen).toHaveLength(1); expect(fine.seen).toEqual(hung.seen);
  });
  it('asks the next public RPC when one refuses or no longer has the state', async () => {
    for (const bad of [await rpc({}, 429), await rpc({jsonrpc: '2.0', id: 7, error: {code: -32000, message: 'historical state is not available'}})]) {
      const fine = await rpc(good), source = await forkSource([bad.url, fine.url], 100); open.push(source.server);
      expect(await ask(source.url)).toEqual(good);
    }
  });
  it('passes on an unsupported method at once', async () => {
    const answer = {jsonrpc: '2.0', id: 7, error: {code: -32601, message: 'the method does not exist'}}, first = await rpc(answer), second = await rpc(good), source = await forkSource([first.url, second.url], 100); open.push(source.server);
    expect(await ask(source.url, 'anvil_nodeInfo')).toEqual(answer); expect(second.seen).toHaveLength(0);
  });
  it('reports the failure when no public RPC answers', async () => {
    const hung = await rpc(), source = await forkSource([hung.url], 30); open.push(source.server);
    expect(await ask(source.url)).toMatchObject({id: 7, error: {message: expect.stringContaining('no public RPC answered')}});
  });
  it('moves on even when a request ignores its own time limit', async () => {
    const fine = await rpc(good), source = await forkSource(['http://stuck.invalid', fine.url], 100), real = fetch; open.push(source.server);
    vi.stubGlobal('fetch', (url: string, init: RequestInit) => url.includes('stuck') ? new Promise(() => {}) : real(url, init));
    expect(await ask(source.url)).toEqual(good);
  });
  it('does not keep a connection that the fork could reuse after it is gone', async () => {
    const fine = await rpc(good), source = await forkSource([fine.url], 100); open.push(source.server);
    expect((await fetch(source.url, {method: 'POST', body: JSON.stringify({jsonrpc: '2.0', id: 7, method: 'eth_chainId', params: []})})).headers.get('connection')).toBe('close');
  });
  it('never passes a transaction to a public RPC', async () => {
    const real = await rpc(good), source = await forkSource([real.url], 100); open.push(source.server);
    for (const method of ['eth_sendRawTransaction', 'eth_sendTransaction']) expect(await ask(source.url, method)).toHaveProperty('error');
    expect(real.seen).toHaveLength(0);
  });
});
