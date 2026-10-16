import {afterEach, describe, expect, it, vi} from 'vitest';
import {makeRpcLanes, makeRpcPool, RPC_POLICY} from './rpcTransport';
const endpoints = ['https://primary.test', 'https://secondary.test'];
const reply = (result: unknown, init?: RequestInit) => new Response(JSON.stringify({jsonrpc: '2.0', id: JSON.parse(String(init?.body)).id, result}), {status: 200});
const input = {method: 'eth_blockNumber', params: []};
const method = (init?: RequestInit) => JSON.parse(init!.body as string).method;
afterEach(() => vi.useRealTimers());
describe('production RPC pool', () => {
  it('skips an explicitly pruned log backend without retrying it or cooling its healthy live reads', async () => {
    const fetcher = vi.fn(async (url, init) => method(init) === 'eth_chainId' ? reply('0xaa36a7', init)
      : url === endpoints[0] && method(init) === 'eth_getLogs'
        ? new Response(JSON.stringify({jsonrpc: '2.0', id: JSON.parse(String(init?.body)).id, error: {code: -32001, message: 'pruned history unavailable'}}))
        : reply(method(init) === 'eth_getLogs' ? [] : '0x100', init)) as unknown as typeof fetch;
    const pool = makeRpcPool(endpoints, 11155111, fetcher);
    await expect(pool.request({method: 'eth_getLogs', params: [{fromBlock: '0x100', toBlock: '0x200'}]})).resolves.toEqual([]);
    expect((fetcher as ReturnType<typeof vi.fn>).mock.calls.filter(c => c[0] === endpoints[0] && method(c[1]) === 'eth_getLogs')).toHaveLength(1);
    expect(pool.health()[0].cooldownUntil).toBe(0);
    await expect(pool.request(input)).resolves.toBe('0x100');
  });
  it('retries a missing pinned resource on a chain-verified fallback without changing its block', async () => {
    const request = {method: 'eth_call', params: [{to: '0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318', data: '0x1234'}, '0xb56530']};
    const fetcher = vi.fn(async (url, init) => method(init) === 'eth_chainId' ? reply('0xaa36a7', init)
      : url === endpoints[0] ? new Response(JSON.stringify({jsonrpc: '2.0', id: JSON.parse(String(init?.body)).id, error: {code: -32001, message: 'header not found'}}))
      : reply('0x01', init)) as unknown as typeof fetch;
    await expect(makeRpcPool(endpoints, 11155111, fetcher).request(request)).resolves.toBe('0x01');
    const reads = (fetcher as ReturnType<typeof vi.fn>).mock.calls.filter(c => method(c[1]) === 'eth_call');
    expect(reads).toHaveLength(3);
    for (const [, init] of reads) expect(JSON.parse(init.body as string).params).toEqual(request.params);
    expect(reads[2][0]).toBe(endpoints[1]);
  });
  it('retains endpoint, request, code and provider error when all pinned-resource reads fail', async () => {
    const request = {method: 'eth_getCode', params: ['0xC13eE7952FcbBFf56B2538FF51e3c2fF2Df5B318', '0xb56530']};
    const fetcher = vi.fn(async (_, init) => method(init) === 'eth_chainId' ? reply('0xaa36a7', init)
      : new Response(JSON.stringify({jsonrpc: '2.0', id: JSON.parse(String(init?.body)).id, error: {code: -32001, message: 'state not found'}}))) as unknown as typeof fetch;
    const error = await makeRpcPool(endpoints, 11155111, fetcher).request(request).catch(e => e);
    expect(error).toMatchObject({code: -32001, endpoint: endpoints[1], request});
    if (!(error instanceof Error)) throw new Error('Expected RPC error');
    expect(error.message).toContain('state not found');
    expect(error.message).toContain(JSON.stringify(request));
  });
  it('bounds 429 retries, verifies fallback chain, cools primary, and deduplicates concurrent reads', async () => {
    const calls: string[] = [];
    const fetcher = vi.fn(async (url, init) => {
      calls.push(`${url}:${method(init)}`);
      if (url === endpoints[0]) return new Response('', {status: 429});
      return reply(method(init) === 'eth_chainId' ? '0xaa36a7' : '0x100', init);
    }) as unknown as typeof fetch;
    const pool = makeRpcPool(endpoints, 11155111, fetcher);
    expect(await Promise.all([pool.request(input), pool.request(input)])).toEqual(['0x100','0x100']);
    expect(calls.filter(c => c.startsWith(endpoints[0]))).toHaveLength(1);
    expect(calls.filter(c => c.startsWith(endpoints[1]))).toHaveLength(2);
    expect(pool.health()[0].cooldownUntil).toBeGreaterThan(Date.now());
    await pool.request(input);
    expect(calls.filter(c => c.startsWith(endpoints[0]))).toHaveLength(1);
  });
  it('does not retry or change provider for a contract revert', async () => {
    const fetcher = vi.fn(async (_, init) => method(init) === 'eth_chainId' ? reply('0xaa36a7', init)
      : new Response(JSON.stringify({jsonrpc: '2.0', id: JSON.parse(String(init?.body)).id, error: {code: 3, message: 'execution reverted', data: '0x1234'}}))) as unknown as typeof fetch;
    const pool = makeRpcPool(endpoints, 11155111, fetcher);
    await expect(pool.request({method: 'eth_call', params: []})).rejects.toMatchObject({code: 3, data: '0x1234'});
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(pool.health()[0].failures).toBe(0);
  });
  it('rejects wrong chain before returning any application data, then verifies secondary', async () => {
    const calls: string[] = [];
    const fetcher = vi.fn(async (url, init) => {
      calls.push(`${url}:${method(init)}`);
      return reply(method(init) === 'eth_chainId' ? url === endpoints[0] ? '0x1' : '0xaa36a7' : '0x100', init);
    }) as unknown as typeof fetch;
    await expect(makeRpcPool(endpoints, 11155111, fetcher).request(input)).resolves.toBe('0x100');
    expect(calls).not.toContain(`${endpoints[0]}:eth_blockNumber`);
    expect(calls).toContain(`${endpoints[1]}:eth_chainId`);
  });
  it('aborts stalled requests, fails over, and respects a total deadline even for a broken fetcher', async () => {
    vi.useFakeTimers();
    const stalled = vi.fn((_, init) => new Promise<Response>((_, reject) => {
      init.signal.addEventListener('abort', () => reject(new DOMException('timeout', 'AbortError')));
    })) as unknown as typeof fetch;
    const pool = makeRpcPool(endpoints, 11155111, stalled);
    const result = pool.request(input).catch(e => e);
    await vi.advanceTimersByTimeAsync(16_000);
    expect(await result).toBeInstanceOf(Error);
    expect(stalled).toHaveBeenCalledTimes(4);
    const broken = vi.fn(() => new Promise<Response>(() => {})) as unknown as typeof fetch;
    const deadline = makeRpcPool(endpoints, 11155111, broken, {...RPC_POLICY, timeoutMs: 30_000}).request(input).catch(e => e);
    await vi.advanceTimersByTimeAsync(RPC_POLICY.deadlineMs);
    expect(((await deadline) as Error).message).toMatch(/total RPC deadline/);
  });
  it('recovers primary after cooldown and re-verifies chain when switching back', async () => {
    vi.useFakeTimers(); let failed = true;
    const fetcher = vi.fn(async (url, init) => {
      if (url === endpoints[0] && failed) throw new TypeError('network offline');
      return reply(method(init) === 'eth_chainId' ? '0xaa36a7' : '0x100', init);
    }) as unknown as typeof fetch;
    const pool = makeRpcPool(endpoints, 11155111, fetcher);
    await pool.request(input); failed = false;
    await vi.advanceTimersByTimeAsync(30_001);
    await pool.request(input);
    const calls = (fetcher as ReturnType<typeof vi.fn>).mock.calls;
    expect(calls.slice(-2).map(c => [c[0], method(c[1])])).toEqual([[endpoints[0], 'eth_chainId'], [endpoints[0], 'eth_blockNumber']]);
  });
  it('refuses to send transactions through the public pool', async () => {
    const fetcher = vi.fn() as unknown as typeof fetch;
    await expect(makeRpcPool(endpoints, 11155111, fetcher).request({method: 'eth_sendRawTransaction'})).rejects.toThrow(/read-only/);
    expect(fetcher).not.toHaveBeenCalled();
  });
});

it('history HTTP429/-32005 cooldown does not poison live pinned reads or its chain verification', async () => {
  const pinned = {method:'eth_call',params:[{to:'0x1234',data:'0x5678'},'0x100']};
  const fetcher = vi.fn(async (url,init) => {
    if(method(init)==='eth_chainId')return reply('0xaa36a7', init);
    if(method(init)==='eth_getLogs')return url===endpoints[0] ? new Response('',{status:429})
      : new Response(JSON.stringify({jsonrpc:'2.0',id:JSON.parse(String(init?.body)).id,error:{code:-32005,message:'rate limit'}}));
    return reply('0x01', init);
  }) as unknown as typeof fetch;
  const lanes=makeRpcLanes(endpoints,11155111,fetcher);
  await expect(lanes.request({method:'eth_getLogs',params:[{fromBlock:'0x100',toBlock:'0x100'}]})).rejects.toThrow();
  expect(lanes.history.health().every(p=>p.cooldownUntil>Date.now())).toBe(true);
  expect(lanes.live.health().every(p=>p.cooldownUntil===0&&p.failures===0)).toBe(true);
  await expect(lanes.request(pinned)).resolves.toBe('0x01');
  const actual=(fetcher as ReturnType<typeof vi.fn>).mock.calls.filter(([,init])=>method(init)==='eth_call');
  expect(actual).toHaveLength(1); expect(JSON.parse(actual[0][1].body).params).toEqual(pinned.params);
});
it('both RPC lanes reject signing and verify history chain before returning logs', async () => {
  const fetcher=vi.fn(async (_url,init)=>reply(method(init)==='eth_chainId'?'0x1':[], init)) as unknown as typeof fetch;
  const lanes=makeRpcLanes(endpoints,11155111,fetcher);
  await expect(lanes.request({method:'eth_sendTransaction',params:[]})).rejects.toThrow('read-only');
  await expect(lanes.request({method:'eth_getLogs',params:[]})).rejects.toThrow('chain ID mismatch');
  expect((fetcher as ReturnType<typeof vi.fn>).mock.calls.every(([,init])=>method(init)==='eth_chainId')).toBe(true);
});
