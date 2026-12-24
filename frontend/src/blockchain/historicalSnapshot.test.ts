import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {decodeSnapshot, encodeSnapshot, validateSnapshot, snapshotDigest, loadHistoricalSnapshot, isSnapshotNotApplicable, type HistoricalSnapshot} from './historicalSnapshot';
import pin from './snapshotPin.json';
import manifest from '../../../contracts/deployments/sepolia/registry-manifest.json';
import pinV2 from './snapshotPinV2.json';
import v2 from '../../../contracts/deployments/11155111/v2.json';
const config = {chainId: 11155111 as const, registryAddress: manifest.registry.address as `0x${string}`,
  registryDeploymentBlock: BigInt(manifest.registry.blockNumber), mockUSDCAddress: manifest.fundingToken as `0x${string}`};
const bytes = readFileSync(new URL('../../public/historical/sepolia-v1.json', import.meta.url), 'utf8');
const sample = () => decodeSnapshot(bytes) as HistoricalSnapshot;
describe('verified historical snapshot boundary', () => {
  it('matches build-pinned digest and preserves bigint types', () => {
    expect(snapshotDigest(bytes)).toBe(pin.digest);
    expect(encodeSnapshot(sample())).toBe(bytes);
    expect(validateSnapshot(sample(), config).projects).toHaveLength(2);
  });
  it('rejects wrong identity, missing provenance, mixed blocks, duplicate projects and account state', () => {
    const mutations = [
      (s: HistoricalSnapshot) => {s.chainId = 1 as never;},
      (s: HistoricalSnapshot) => {s.registry = config.mockUSDCAddress;},
      (s: HistoricalSnapshot) => {s.provenance.kind = 'fabricated' as never;},
      (s: HistoricalSnapshot) => {s.projects[0].state.blockNumber++;},
      (s: HistoricalSnapshot) => {s.projects.push(s.projects[0]);},
      (s: HistoricalSnapshot) => {s.projects[0].state.account = s.projects[0].record.creator;},
      (s: HistoricalSnapshot) => {s.activity[0].block_number = Number(s.throughBlock + 1n);},
    ];
    for (const mutate of mutations) {const s = sample(); mutate(s); expect(() => validateSnapshot(s, config)).toThrow();}
  });
  it('loads from static asset with no RPC, and rejects edited bytes', async () => {
    const fetcher = (async (url: string) => {
      expect(url).toBe('/historical/sepolia-v1.json'); return {ok:true, text:async()=>bytes};
    }) as unknown as typeof fetch;
    expect((await loadHistoricalSnapshot(config, fetcher)).throughBlock).toBe(sample().throughBlock);
    await expect(loadHistoricalSnapshot(config, (async () => ({ok:true,text:async()=>bytes+' '})) as unknown as typeof fetch)).rejects.toThrow(/integrity/);
  });
  it('(a) a pinned snapshot of another registry is "not applicable", not a fault', async () => {
    const other = {...config, registryAddress: `0x${'4'.repeat(40)}` as `0x${string}`};
    const fetcher = (async () => ({ok:true, text:async()=>bytes})) as unknown as typeof fetch;
    const reason = await loadHistoricalSnapshot(other, fetcher).catch((e: unknown) => e);
    expect(isSnapshotNotApplicable(reason)).toBe(true);
    expect((reason as {snapshotRegistry: string}).snapshotRegistry.toLowerCase()).toBe(config.registryAddress.toLowerCase());
  });
  it('(b) a snapshot that should apply but is missing, mis-hashed or corrupt stays an error', async () => {
    const load = (text: string, ok = true) => loadHistoricalSnapshot(config, (async () => ({ok, status: ok ? 200 : 404, text:async()=>text})) as unknown as typeof fetch).catch((e: unknown) => e);
    for (const reason of [await load(bytes + ' '), await load(bytes.replace('"schemaVersion":1', '"schemaVersion":2')),
      await load('<!doctype html>'), await load('', false)]) {
      expect(reason).toBeInstanceOf(Error);
      expect(isSnapshotNotApplicable(reason)).toBe(false);
    }
    // Same registry, corrupt content (digest bypassed): a plain validation error.
    const s = sample(); s.projects[0].state.blockNumber++;
    let caught: unknown; try { validateSnapshot(s, config); } catch (e) { caught = e; }
    expect(caught).toBeInstanceOf(Error);
    expect(isSnapshotNotApplicable(caught)).toBe(false);
  });
  it('serves the v2 registry its own pinned file, with the finished demo project', async () => {
    const saved = readFileSync(new URL('../../public/historical/sepolia-v2.json', import.meta.url), 'utf8'), seen: string[] = [];
    expect(snapshotDigest(saved)).toBe(pinV2.digest);
    const registry = v2.contracts.projectRegistry;
    const second = {...config, registryAddress: registry.address as `0x${string}`, registryDeploymentBlock: BigInt(registry.blockNumber), mockUSDCAddress: v2.fundingToken as `0x${string}`}, serve = (text: string) => (async (url: string) => {seen.push(url); return {ok: true, text: async () => text};}) as unknown as typeof fetch;
    const snapshot = await loadHistoricalSnapshot(second, serve(saved));
    expect(seen).toEqual(['/historical/sepolia-v2.json']); expect(snapshot.projects.map(project => project.state.projectState)).toEqual([3]);
    await expect(loadHistoricalSnapshot(second, serve(bytes))).rejects.toThrow(/integrity/);
  });
});
