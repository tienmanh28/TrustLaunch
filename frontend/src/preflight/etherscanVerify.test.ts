import {describe, expect, it, vi} from 'vitest';
import {etherscan, type Payload} from './etherscanVerify';

const KEY = 'SECRETKEY1234567890SECRETKEY123456';
const payload: Payload = {address: '0x' + '1'.repeat(40), contractName: 'src/A.sol:A', compiler: '0.8.30+commit.73712a01', standardJson: '{}', constructorArguments: '00'};
const unverified = {status: '1', result: [{SourceCode: ''}]};
function server(replies: unknown[]) {
  const calls: {url: string; method: string; body: URLSearchParams}[] = [];
  const send = vi.fn(async (url: string, init?: RequestInit) => {
    const next = replies[Math.min(calls.length, replies.length - 1)];
    calls.push({url, method: init?.method ?? 'GET', body: init?.body as URLSearchParams ?? new URL(url).searchParams});
    if (next instanceof Error) throw next;
    return new Response(JSON.stringify(next));
  }) as unknown as typeof fetch;
  return {calls, client: etherscan({key: KEY, chainId: 11155111, fetch: send, wait: async () => {}, polls: 3})};
}

describe('Etherscan verification', () => {
  it('skips a contract that is verified, so the script can run again safely', async () => {
    const {calls, client} = server([{status: '1', result: [{SourceCode: 'contract A {}'}]}]);
    expect((await client.verify(payload)).outcome).toBe('already');
    expect(calls).toHaveLength(1); expect(calls[0].method).toBe('GET');
  });
  it('sends the payload once and waits while the check is pending', async () => {
    const {calls, client} = server([unverified, {status: '1', result: 'guid'}, {status: '0', result: 'Pending in queue'}, {status: '1', result: 'Pass - Verified'}]);
    expect((await client.verify(payload)).outcome).toBe('verified');
    expect(calls.map(c => c.body.get('action'))).toEqual(['getsourcecode', 'verifysourcecode', 'checkverifystatus', 'checkverifystatus']);
    expect(calls[1].body.get('compilerversion')).toBe('v0.8.30+commit.73712a01'); expect(calls[1].url).not.toContain(KEY);
  });
  it('treats "already verified" as done, and a mismatch or an endless queue as failed', async () => {
    expect((await server([unverified, {status: '0', result: 'Contract source code already verified'}]).client.verify(payload)).outcome).toBe('already');
    expect((await server([unverified, {status: '1', result: 'guid'}, {status: '0', result: 'Fail - Unable to verify'}]).client.verify(payload)).outcome).toBe('failed');
    expect((await server([unverified, {status: '1', result: 'guid'}, {status: '0', result: 'Pending in queue'}]).client.verify(payload)).outcome).toBe('failed');
  });
  it('repeats a call refused by the rate limit', async () => {
    const {calls, client} = server([{status: '0', result: 'Max calls per sec rate limit reached (3/sec)'}, {status: '1', result: [{SourceCode: 'x'}]}]);
    expect((await client.verify(payload)).outcome).toBe('already'); expect(calls).toHaveLength(2);
  });
  it('never repeats the key in an error or a message', async () => {
    const broken = server([Error(`connect failed: https://api.etherscan.io/v2/api?apikey=${KEY}`)]).client.verify(payload);
    await expect(broken).rejects.toThrow('***'); await expect(broken).rejects.not.toThrow(KEY);
    await expect(server([{status: '0', result: `Invalid API Key ${KEY}`}]).client.verify(payload)).rejects.not.toThrow(KEY);
    expect((await server([unverified, {status: '0', result: `Invalid ${KEY}`}]).client.verify(payload)).detail).not.toContain(KEY);
  });
});
