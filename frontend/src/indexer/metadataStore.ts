import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {keccak256, type Hex} from 'viem';
import {verifyProjectMetadata} from '../blockchain/registry';

export const MAX_METADATA_BYTES = 64 * 1024;
export class MetadataValidationError extends Error {}
function hashPath(directory: string, hash: Hex): string {
  if (!/^0x[0-9a-fA-F]{64}$/.test(hash)) throw new Error('Invalid metadata hash');
  return join(directory, `${hash.toLowerCase()}.json`);
}
export async function saveMetadata(directory: string, bytes: Uint8Array): Promise<Hex> {
  if (!bytes.length || bytes.length > MAX_METADATA_BYTES) throw new MetadataValidationError('Metadata size must be 1–65536 bytes');
  const hash = keccak256(bytes);
  try {verifyProjectMetadata(bytes, hash);}
  catch (cause) {
    // Only known client validation failures are 400. The shared verifier uses
    // plain Errors for schema checks; unexpected errors must remain internal.
    if (cause instanceof SyntaxError
      || cause instanceof TypeError && 'code' in cause && cause.code === 'ERR_ENCODING_INVALID_ENCODED_DATA'
      || cause instanceof Error && (cause.message === 'Metadata không hợp lệ.'
        || cause.message === 'Metadata không đúng định dạng phiên bản 1.')) {
      throw new MetadataValidationError(cause.message);
    }
    throw cause;
  }
  await mkdir(directory, {recursive: true});
  const path = hashPath(directory, hash);
  try {
    await writeFile(path, bytes, {flag: 'wx'});
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code !== 'EEXIST') throw cause;
    const existing = await readFile(path);
    if (keccak256(existing).toLowerCase() !== hash.toLowerCase()) throw new Error('Stored metadata hash mismatch');
  }
  return hash;
}
export async function loadMetadata(directory: string, hash: Hex): Promise<Uint8Array> {
  const bytes = new Uint8Array(await readFile(hashPath(directory, hash)));
  if (keccak256(bytes).toLowerCase() !== hash.toLowerCase()) throw new Error('Stored metadata hash mismatch');
  return bytes;
}
