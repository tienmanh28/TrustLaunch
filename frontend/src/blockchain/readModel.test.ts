import {describe, expect, it, vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {discoverProjects, indexedActivity, historicalActivityPage, boundedMap} from './readModel';
import {RegistryGateway} from './registryGateway';
import {decodeSnapshot, validateSnapshot} from './historicalSnapshot';
import manifest from '../../../contracts/deployments/sepolia/registry-manifest.json';
const config = {chainId: 11155111 as const, registryAddress: manifest.registry.address as `0x${string}`,
  registryDeploymentBlock: BigInt(manifest.registry.blockNumber), mockUSDCAddress: manifest.fundingToken as `0x${string}`};
const bytes = readFileSync(new URL('../../public/historical/sepolia-v1.json', import.meta.url), 'utf8');
const snapshot = validateSnapshot(decodeSnapshot(bytes), config);
const respond = (text = bytes) => vi.fn(async () => ({ok: true, text: async () => text})) as unknown as typeof fetch;
function gateway() { return new RegistryGateway(config); }
describe('static historical/live discovery boundary', () => {
  it('Registry is authoritative even when snapshot has fewer projects (Project C)', async () => {
    const rpc = gateway(); const extra = `0x${'a'.repeat(64)}` as const;
    vi.spyOn(rpc, 'listProjectIds').mockResolvedValue({projectIds: [...snapshot.projects.map(p=>p.record.projectId),extra], total: 3n, snapshotBlock: snapshot.throughBlock + 1n});
    const fetcher = respond();
    const result = await discoverProjects(rpc, 0n, fetcher);
    expect(result.source).toBe('rpc'); expect(result.page.projectIds).toContain(extra);
    expect(fetcher).toHaveBeenCalledWith('/historical/sepolia-v1.json', expect.anything());
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('manual refresh and return-to-list read Registry again without snapshot/redeploy/indexer', async () => {
    const rpc = gateway(); const list = vi.spyOn(rpc, 'listProjectIds')
      .mockResolvedValueOnce({projectIds: [], total: 0n, snapshotBlock: 100n})
      .mockResolvedValue({projectIds: [snapshot.projects[0].record.projectId], total: 1n, snapshotBlock: 101n});
    await discoverProjects(rpc, 0n, respond());
    expect((await discoverProjects(rpc, 0n, respond())).page.total).toBe(1n);
    expect(list).toHaveBeenCalledTimes(2);
  });
  it('shows explicitly historical discovery when both live providers are unavailable', async () => {
    const rpc = gateway(); vi.spyOn(rpc, 'listProjectIds').mockRejectedValue(new Error('timeout'));
    const result = await discoverProjects(rpc, 0n, respond());
    expect(result.source).toBe('snapshot'); expect(result.page.total).toBe(2n);
    expect(result.notice).toContain('Chưa đọc trực tiếp được Sepolia');
  });
  it('fails closed for tampered snapshot when live fails', async () => {
    const rpc = gateway(); vi.spyOn(rpc, 'listProjectIds').mockRejectedValue(new Error('timeout'));
    await expect(discoverProjects(rpc, 0n, respond(bytes + ' '))).rejects.toThrow('timeout');
  });
  it('loads historical activity without RPC and labels projects absent from snapshot', async () => {
    const result = await indexedActivity(config, snapshot.projects[0].record.projectId, respond());
    expect(result.indexedBlock).toBe(snapshot.throughBlock); expect(result.afterSnapshot).toBe(false);
    expect(result.items.length).toBeGreaterThan(0);
    expect((await indexedActivity(config, `0x${'a'.repeat(64)}`, respond())).afterSnapshot).toBe(true);
  });
  it('bounds read concurrency while preserving ordering', async () => {
    let active = 0; let max = 0;
    const result = await boundedMap([0,1,2,3,4,5], 2, async n => {
      active++; max = Math.max(max, active); await new Promise(resolve => setTimeout(resolve, 1)); active--; return n;
    });
    expect(max).toBe(2); expect(result).toEqual([0,1,2,3,4,5]);
  });
});

describe('historical activity pages', () => {
  it('covers every event once, orders same-block logs, and isolates projects', () => {
    const id = snapshot.projects[0].record.projectId;
    const original = snapshot.activity.find(row => row.project_id.toLowerCase() === id.toLowerCase())!;
    const fixture = {...snapshot, activity: Array.from({length: 45}, (_, i) => ({...original, log_index: i, block_number: 100 + Math.floor(i / 3)}))};
    fixture.activity.push({...original, project_id: snapshot.projects[1].record.projectId, log_index: 1000});
    const pages = [0,20,40].map(start => historicalActivityPage(fixture, id, start));
    expect(pages.map(p => p.items.length)).toEqual([20,20,5]);
    expect(pages.map(p => p.nextStart)).toEqual([20,40,undefined]);
    expect(pages.flatMap(p => p.items.map(i => i.logIndex))).toEqual(Array.from({length:45}, (_, i) => 44-i));
    expect(historicalActivityPage(fixture, id, 60).items).toEqual([]);
    for (const start of [-1, 0.5, NaN, Number.MAX_SAFE_INTEGER + 1]) expect(() => historicalActivityPage(fixture, id, start)).toThrow();
  });
});
