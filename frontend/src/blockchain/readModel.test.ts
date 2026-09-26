import {describe, expect, it, vi} from 'vitest';
import {discoverProjects, indexedActivity} from './readModel';
import {RegistryGateway} from './registryGateway';

const registryAddress = `0x${'1'.repeat(40)}` as const;
const tokenAddress = `0x${'2'.repeat(40)}` as const;
const escrowAddress = `0x${'3'.repeat(40)}` as const;
const creator = `0x${'4'.repeat(40)}` as const;
const projectId = `0x${'5'.repeat(64)}` as const;
const tx = `0x${'6'.repeat(64)}` as const;
const config = {chainId: 11155111 as const, registryAddress, registryDeploymentBlock: 10n, mockUSDCAddress: tokenAddress};
function gateway() {
  const value = new RegistryGateway(config);
  vi.spyOn(value, 'listProjectIds').mockResolvedValue({projectIds: [projectId], total: 1n, snapshotBlock: 100n});
  vi.spyOn(value, 'readProject').mockResolvedValue({projectId, creator, escrow: escrowAddress,
    slugHash: projectId, metadataHash: projectId, metadataURI: 'https://example.test/a', snapshotBlock: 100n});
  return value;
}
function payload(overrides: Record<string, unknown> = {}) {
  return {schemaVersion: 1, chainId: 11155111, registry: registryAddress, indexedBlock: '99', total: 1,
    projects: [{project_id: projectId, creator, escrow: escrowAddress, metadata_hash: projectId,
      metadata_uri: 'https://example.test/a', block_number: 20}], ...overrides};
}
const respond = (body: unknown) => vi.fn(async () => ({ok: true, json: async () => body})) as unknown as typeof fetch;

describe('read-model discovery boundary', () => {
  it('uses indexed discovery after validating identity, IDs and Registry records', async () => {
    const rpc = gateway();
    const result = await discoverProjects(rpc, 0n, respond(payload()));
    expect(result.source).toBe('indexer');
    expect(result.projects[0].escrow).toBe(escrowAddress);
    expect(rpc.listProjectIds).toHaveBeenCalledWith(0n);
    expect(rpc.readProject).toHaveBeenCalledWith(projectId);
  });
  it('falls back when count matches but indexer ID or record differs from Registry', async () => {
    const wrongId = `0x${'a'.repeat(64)}`;
    for (const indexed of [
      payload({projects: [{project_id: wrongId, creator, escrow: escrowAddress, metadata_hash: projectId, metadata_uri: 'https://example.test/a', block_number: 20}]}),
      payload({projects: [{project_id: projectId, creator, escrow: tokenAddress, metadata_hash: projectId, metadata_uri: 'https://example.test/a', block_number: 20}]}),
      payload({projects: [{project_id: projectId, creator, escrow: escrowAddress, metadata_hash: wrongId, metadata_uri: 'https://example.test/a', block_number: 20}]}),
      payload({projects: [{project_id: projectId, creator, escrow: escrowAddress, metadata_hash: projectId, metadata_uri: 'https://example.test/tampered', block_number: 20}]}),
    ]) {
      const result = await discoverProjects(gateway(), 0n, respond(indexed));
      expect(result.source).toBe('rpc');
      expect(result.page.projectIds).toEqual([projectId]);
      expect(result.notice).toMatch(/khác Registry/);
    }
  });
  it('falls back to RPC if indexer is absent, wrong-chain, or behind', async () => {
    for (const fetcher of [vi.fn(async () => {throw new Error('offline');}) as unknown as typeof fetch,
      respond(payload({chainId: 31337})), respond(payload({total: 0, projects: []}))]) {
      const rpc = gateway();
      const result = await discoverProjects(rpc, 0n, fetcher);
      expect(result.source).toBe('rpc');
      expect(result.page.projectIds).toEqual([projectId]);
    }
  });
  it('rejects indexer project rows outside the indexed block range', async () => {
    for (const blockNumber of [9, 100]) {
      const indexed = payload({projects: [{project_id: projectId, creator, escrow: escrowAddress,
        metadata_hash: projectId, metadata_uri: 'https://example.test/a', block_number: blockNumber}]});
      const result = await discoverProjects(gateway(), 0n, respond(indexed));
      expect(result.source).toBe('rpc');
    }
  });
  it('labels indexer data unverified when RPC is unavailable', async () => {
    const rpc = gateway();
    vi.spyOn(rpc, 'listProjectIds').mockRejectedValue(new Error('RPC timeout'));
    const result = await discoverProjects(rpc, 0n, respond(payload()));
    expect(result.source).toBe('indexer-unverified');
    expect(result.notice).toMatch(/RPC đang lỗi/);
  });
  it('does not invent data when both indexer and RPC fail', async () => {
    const rpc = gateway();
    vi.spyOn(rpc, 'listProjectIds').mockRejectedValue(new Error('RPC timeout'));
    await expect(discoverProjects(rpc, 0n, vi.fn(async () => {throw new Error('offline');}) as unknown as typeof fetch))
      .rejects.toThrow('RPC timeout');
  });
  it('rejects activity for another project', async () => {
    const activity = [{tx_hash: tx, log_index: 1, block_number: 20, event_name: 'ProjectCreated', args_json: '{}'}];
    await expect(indexedActivity(config, projectId, respond({...payload(), projectId: `0x${'a'.repeat(64)}`, activity})))
      .rejects.toThrow(/không khớp project/);
    await expect(indexedActivity(config, projectId, respond({...payload(), projectId, activity})))
      .resolves.toMatchObject({items: [{txHash: tx, eventName: 'ProjectCreated'}], indexedBlock: 99n});
  });
  it('rejects impossible, unknown or duplicate indexed activity rows', async () => {
    const valid = {tx_hash: tx, log_index: 1, block_number: 20, event_name: 'ProjectCreated', args_json: '{}'};
    for (const activity of [
      [{...valid, block_number: 100}],
      [{...valid, block_number: 9}],
      [{...valid, event_name: 'FakeTransfer'}],
      [valid, valid],
    ]) {
      await expect(indexedActivity(config, projectId, respond({...payload(), projectId, activity}))).rejects.toThrow();
    }
  });
});
