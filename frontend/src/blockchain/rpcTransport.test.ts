import {afterEach, describe, expect, it, vi} from 'vitest';
import {makeRpcPool, RPC_POLICY} from './rpcTransport';
const endpoints = ['https://primary.test', 'https://secondary.test'];
const reply = (result: unknown) => new Response(JSON.stringify({jsonrpc: '2.0', result}), {status: 200});
const input = {method: 'eth_blockNumber', params: []};
const method = (init?: RequestInit) => JSON.parse(init!.body as string).method;
afterEach(() => vi.useRealTimers());
describe('production RPC pool', () => {
  it('bounds 429 retries, verifies fallback chain, cools primary, and deduplicates concurrent reads', async () => {
    const calls: string[] = [];
    const fetcher = vi.fn(async (url, init) => {
      calls.push(`${url}:${method(init)}`);
      if (url === endpoints[0]) return new Response('', {status: 429});
      return reply(method(init) === 'eth_chainId' ? '0xaa36a7' : '0x100');
    }) as unknown as typeof fetch;
    const pool = makeRpcPool(endpoints, 11155111, fetcher);
    expect(await Promise.all([pool.request(input), pool.request(input)])).toEqual(['0x100','0x100']);
    expect(calls.filter(c => c.startsWith(endpoints[0]))).toHaveLength(2);
    expect(calls.filter(c => c.startsWith(endpoints[1]))).toHaveLength(2);
    expect(pool.health()[0].cooldownUntil).toBeGreaterThan(Date.now());
    await pool.request(input);
    expect(calls.filter(c => c.startsWith(endpoints[0]))).toHaveLength(2);
  });
  it('does not retry or change provider for a contract revert', async () => {
    const fetcher = vi.fn(async (_, init) => method(init) === 'eth_chainId' ? reply('0xaa36a7')
      : new Response(JSON.stringify({jsonrpc: '2.0', error: {code: 3, message: 'execution reverted', data: '0x1234'}}))) as unknown as typeof fetch;
    const pool = makeRpcPool(endpoints, 11155111, fetcher);
    await expect(pool.request({method: 'eth_call', params: []})).rejects.toMatchObject({code: 3, data: '0x1234'});
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(pool.health()[0].failures).toBe(0);
  });
  it('rejects wrong chain before returning any application data, then verifies secondary', async () => {
    const calls: string[] = [];
    const fetcher = vi.fn(async (url, init) => {
      calls.push(`${url}:${method(init)}`);
      return reply(method(init) === 'eth_chainId' ? url === endpoints[0] ? '0x1' : '0xaa36a7' : '0x100');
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
      return reply(method(init) === 'eth_chainId' ? '0xaa36a7' : '0x100');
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
