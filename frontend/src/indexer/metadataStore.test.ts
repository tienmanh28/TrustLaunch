import {afterEach, describe, expect, it} from 'vitest';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {toBytes} from 'viem';
import {prepareProjectMetadata} from '../blockchain/registry';
import {loadMetadata, MAX_METADATA_BYTES, MetadataValidationError, saveMetadata} from './metadataStore';

const directories: string[] = [];
afterEach(async () => { await Promise.all(directories.splice(0).map(directory => rm(directory, {recursive: true, force: true}))); });
async function directory() {
  const path = await mkdtemp(join(tmpdir(), 'trustlaunch-metadata-'));
  directories.push(path);
  return path;
}
const metadata = {version: 1 as const, title: 'Project A', description: 'Anvil project', milestones: [{criteria: 'Deliver artifact'}]};

describe('content-addressed metadata store', () => {
  it('stores exact bytes, reads them by hash, and accepts an identical upload', async () => {
    const dir = await directory();
    const prepared = prepareProjectMetadata(metadata);
    expect(await saveMetadata(dir, prepared.bytes)).toBe(prepared.hash);
    expect(await saveMetadata(dir, prepared.bytes)).toBe(prepared.hash);
    expect(await loadMetadata(dir, prepared.hash)).toEqual(prepared.bytes);
    expect(new Uint8Array(await readFile(join(dir, `${prepared.hash}.json`)))).toEqual(prepared.bytes);
  });
  it('rejects malformed, oversized, and tampered bytes', async () => {
    const dir = await directory();
    await expect(saveMetadata(dir, toBytes('{bad json'))).rejects.toThrow();
    await expect(saveMetadata(dir, new Uint8Array(MAX_METADATA_BYTES + 1))).rejects.toThrow(/size/);
    const prepared = prepareProjectMetadata(metadata);
    await saveMetadata(dir, prepared.bytes);
    await writeFile(join(dir, `${prepared.hash}.json`), toBytes('{}'));
    await expect(loadMetadata(dir, prepared.hash)).rejects.toThrow(/hash mismatch/);
    await expect(saveMetadata(dir, prepared.bytes)).rejects.toThrow(/hash mismatch/);
  });
});


describe('Fix02C metadata error origin', () => {
  it('marks malformed client UTF-8, JSON, schema and size as validation errors', async () => {
    const dir = await directory();
    for (const bytes of [new Uint8Array([0xff, 0xfe]), toBytes('{broken'), toBytes('null'),
      toBytes('{}'), toBytes('[]'), new Uint8Array(), new Uint8Array(MAX_METADATA_BYTES + 1)]) {
      await expect(saveMetadata(dir, bytes)).rejects.toBeInstanceOf(MetadataValidationError);
    }
  });
  it('does not mark a real filesystem or persisted hash failure as client validation', async () => {
    const dir = await directory();
    const prepared = prepareProjectMetadata(metadata);
    await writeFile(join(dir, 'file'), 'not a directory');
    await expect(saveMetadata(join(dir, 'file'), prepared.bytes)).rejects.not.toBeInstanceOf(MetadataValidationError);
    await writeFile(join(dir, `${prepared.hash}.json`), toBytes('{}'));
    await expect(saveMetadata(dir, prepared.bytes)).rejects.toThrow('Stored metadata hash mismatch');
    await expect(saveMetadata(dir, prepared.bytes)).rejects.not.toBeInstanceOf(MetadataValidationError);
  });
});
