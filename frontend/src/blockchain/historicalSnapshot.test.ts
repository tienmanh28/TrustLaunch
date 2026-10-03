import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {decodeSnapshot, encodeSnapshot, validateSnapshot, snapshotDigest, loadHistoricalSnapshot, type HistoricalSnapshot} from './historicalSnapshot';
import pin from './snapshotPin.json';
import manifest from '../../../contracts/deployments/sepolia/registry-manifest.json';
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
});
