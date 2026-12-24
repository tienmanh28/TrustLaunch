// @vitest-environment node
import {createServer, type Server} from 'node:http';
import type {AddressInfo} from 'node:net';
import {afterEach, describe, expect, it} from 'vitest';
import {RpcDown} from '../src/preflight/v2Rpc';
import {chooseRpcs, HANG_MS, httpRpc, loadArtifacts, loadChain, loadDemo, planDigest} from './v2-common';
import {plan} from './v2-deploy';

const {chain, chainId} = loadChain('11155111'), LIVE = {V2_DEPLOY_LIVE: '1'}, argv = (...x: string[]) => ['--chain', '11155111', ...x];
describe('approved RPC list', () => {
  it('has different providers over https and no key in the address', () => {
    expect(chain.rpcs.length).toBeGreaterThanOrEqual(3); expect(new Set(chain.rpcs.map(u => new URL(u).host.split('.').slice(-2).join('.'))).size).toBe(chain.rpcs.length);
    for (const u of chain.rpcs) {const x = new URL(u); expect(x.protocol).toBe('https:'); expect([x.search, x.username, x.password]).toEqual(['', '', '']); expect(x.pathname).not.toMatch(/[0-9a-f]{16}/i);}
  });
  it('--rpc picks from the list, in the given order, also in live mode', () => {
    expect(chooseRpcs(chain.rpcs, undefined)).toEqual(chain.rpcs);
    expect(plan(argv('--rpc', 'thirdweb,tenderly'), LIVE).rpcs.map(u => new URL(u).host)).toEqual([expect.stringContaining('thirdweb'), expect.stringContaining('tenderly')]);
  });
  it('--rpc refuses addresses, unknown or unclear names, repeats and a single provider', () => {
    for (const bad of ['https://evil.example,tenderly', 'evil,tenderly', 'rpc,tenderly', 'tenderly,tenderly', 'tenderly', '', ',', 'tenderly,', '127.0.0.1:8545,tenderly']) expect(() => plan(argv('--rpc', bad), LIVE), bad).toThrow(/--rpc|Thiếu|cần/);
  });
  it('live mode still refuses every other source of answers, and one repair command at a time', () => {
    for (const bad of [['--fork-rpc', 'http://127.0.0.1:1,http://127.0.0.1:2'], ['--state', '/tmp/x'], ['--port', '1'], ['--gateways', 'http://127.0.0.1:1/ipfs/']]) expect(() => plan(argv(...bad), LIVE)).toThrow(/diễn tập/);
    expect(() => plan(argv('--recheck', '--reconcile'), LIVE)).toThrow(/một trong/);
  });
  it('the RPC list does not change what the session is bound to; everything else does', () => {
    const artifacts = loadArtifacts(), {demo} = loadDemo(), digest = planDigest(chainId, chain, artifacts, demo);
    expect(planDigest(chainId, {...chain, rpcs: chain.rpcs.slice(2)}, artifacts, demo)).toBe(digest);
    expect(planDigest(chainId, {...chain, fundingToken: chain.roles.creator.address}, artifacts, demo)).not.toBe(digest);
    expect(planDigest(chainId, {...chain, roles: {...chain.roles, reviewer: {...chain.roles.reviewer, code: '0x'}}}, artifacts, demo)).not.toBe(digest);
  });
});
describe('httpRpc', () => {
  let server: Server | undefined; afterEach(() => {server?.closeAllConnections(); server?.close();});
  const answering = async (status: number, body: string | null) => {let hits = 0; server = createServer((_, res) => {hits++; if (body === null) return; res.statusCode = status; res.end(body);}); await new Promise<void>(done => server!.listen(0, '127.0.0.1', done));
    return {rpc: httpRpc(`http://127.0.0.1:${(server.address() as AddressInfo).port}`, 'x', true), hits: () => hits};};
  it('a silent provider counts as down after 3 seconds', async () => {
    const {rpc} = await answering(200, null), start = Date.now(); await expect(rpc.call('eth_chainId')).rejects.toBeInstanceOf(RpcDown);
    expect(HANG_MS).toBe(3000); expect(Date.now() - start).toBeGreaterThan(2500); expect(Date.now() - start).toBeLessThan(4500);
  });
  it('HTTP errors, rate limits and pages that are not JSON count as down; a revert does not', async () => {
    for (const [status, body] of [[429, '{}'], [503, ''], [200, '<html>'], [200, '{"error":{"code":-32005,"message":"limit"}}'], [200, '{"error":{"code":-32000,"message":"Too many requests"}}']] as const) {const {rpc} = await answering(status, body); await expect(rpc.call('eth_chainId'), body).rejects.toBeInstanceOf(RpcDown); server!.close();}
    const {rpc, hits} = await answering(200, '{"error":{"code":3,"message":"execution reverted"}}'), cause = await rpc.call('eth_call').catch((e: Error) => e) as Error; expect(cause).not.toBeInstanceOf(RpcDown); expect(cause.message).toMatch(/reverted/); expect(hits()).toBe(1);
  });
});
