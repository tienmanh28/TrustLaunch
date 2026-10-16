import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {makeRpcLanes, makeRpcPool} from './rpcTransport';

const endpoints = ['https://primary.test', 'https://secondary.test'];
const pinned = {method: 'eth_getCode', params: ['0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318', '0xb5c1ce']};
type Request = {id: number; method: string; params?: unknown[]};
type Call = {url: string; requests: Request[]};
const response = (q: Request, result: unknown) => ({jsonrpc: '2.0', id: q.id, result});
const error = (q: Request, message = 'Rate limit exceeded', code = -32005) => ({jsonrpc: '2.0', id: q.id, error: {code, message}});
const json = (body: unknown) => new Response(JSON.stringify(body), {status: 200});
let forbiddenNetwork: ReturnType<typeof vi.fn>;
beforeEach(() => {
  forbiddenNetwork = vi.fn(() => {throw new Error('Unexpected real network is forbidden');});
  vi.stubGlobal('fetch', forbiddenNetwork);
});
afterEach(() => {expect(forbiddenNetwork).not.toHaveBeenCalled(); vi.unstubAllGlobals();});

function fake(reply: (url: string, q: Request | Request[]) => Response) {
  const calls: Call[] = [];
  const fetcher = (async (url: unknown, init?: RequestInit) => {
    const q = JSON.parse(String(init?.body));
    calls.push({url: String(url), requests: Array.isArray(q) ? q : [q]});
    return reply(String(url), q);
  }) as typeof fetch;
  return {calls, fetcher};
}

describe('new JSON-RPC rate-limit delta, offline only', () => {
  it('does not repeat an HTTP200 -32005 rate-limited pinned read on the primary', async () => {
    const {calls, fetcher} = fake((url, body) => {
      const q = body as Request;
      return json(q.method === 'eth_chainId' ? response(q, '0xaa36a7') : url === endpoints[0] ? error(q) : response(q, '0x1234'));
    });
    const pool = makeRpcPool(endpoints, 11155111, fetcher);
    await expect(pool.request(pinned)).resolves.toBe('0x1234');
    expect(calls.filter(c => c.url === endpoints[0] && c.requests[0].method === 'eth_getCode')).toHaveLength(1);
    expect(calls.filter(c => c.url === endpoints[1]).map(c => c.requests[0].method)).toEqual(['eth_chainId', 'eth_getCode']);
    expect(calls.flatMap(c => c.requests).filter(q => q.method === 'eth_getCode').every(q => JSON.stringify(q.params) === JSON.stringify(pinned.params))).toBe(true);
    expect(pool.health()[0].cooldownUntil).toBeGreaterThan(Date.now());
  });

  it('stops after one JSON rate limit per provider during chain verification and sends no calldata', async () => {
    const {calls, fetcher} = fake((_url, body) => json(error(body as Request)));
    const pool = makeRpcPool(endpoints, 11155111, fetcher);
    await expect(pool.request(pinned)).rejects.toThrow('Rate limit exceeded');
    expect(calls).toHaveLength(2);
    expect(calls.every(c => c.requests[0].method === 'eth_chainId')).toBe(true);
    await expect(pool.request(pinned)).rejects.toThrow('providers cooling down');
    expect(calls).toHaveLength(2);
  });

  it('preserves a successful batch member and retries only the limited member on a verified fallback', async () => {
    const other = {method: 'eth_getCode', params: ['0x7526bDd1F33f98fb30FA60eaeA404A2023713555', pinned.params[1]]};
    const {calls, fetcher} = fake((url, body) => {
      const answer = (q: Request) => q.method === 'eth_chainId' ? response(q, '0xaa36a7')
        : url === endpoints[0] && q.params?.[0] === pinned.params[0] ? error(q) : response(q, '0x1234');
      return json(Array.isArray(body) ? body.map(answer).reverse() : answer(body));
    });
    const lanes = makeRpcLanes(endpoints, 11155111, fetcher);
    await expect(Promise.all([lanes.request(pinned), lanes.request(other)])).resolves.toEqual(['0x1234', '0x1234']);
    expect(calls.filter(c => c.url === endpoints[0]).flatMap(c => c.requests).filter(q => q.method === 'eth_getCode')).toHaveLength(2);
    const retried = calls.filter(c => c.url === endpoints[1]).flatMap(c => c.requests).filter(q => q.method === 'eth_getCode');
    expect(retried.map(q => q.params)).toEqual([pinned.params]);
    expect(lanes.history.health().every(p => p.cooldownUntil === 0)).toBe(true);
  });

  it('does not reclassify an execution revert that happens to contain rate-limit words', async () => {
    const {calls, fetcher} = fake((_url, body) => {
      const q = body as Request;
      return json(q.method === 'eth_chainId' ? response(q, '0xaa36a7') : error(q, 'execution reverted: rate limit exceeded'));
    });
    const pool = makeRpcPool(endpoints, 11155111, fetcher);
    await expect(pool.request(pinned)).rejects.toThrow('execution reverted');
    expect(calls).toHaveLength(2);
    expect(calls.every(c => c.url === endpoints[0])).toBe(true);
    expect(pool.health().every(p => p.cooldownUntil === 0)).toBe(true);
  });

  it('keeps the old bounded retry behavior for non-rate -32005 result-range errors', async () => {
    const {calls, fetcher} = fake((url, body) => {
      const q = body as Request;
      return json(q.method === 'eth_chainId' ? response(q, '0xaa36a7') : url === endpoints[0] ? error(q, 'block range limit exceeded') : response(q, '0x1234'));
    });
    await expect(makeRpcPool(endpoints, 11155111, fetcher).request(pinned)).resolves.toBe('0x1234');
    expect(calls.filter(c => c.url === endpoints[0] && c.requests[0].method === 'eth_getCode')).toHaveLength(2);
  });
});
