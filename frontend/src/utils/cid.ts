import {sha256} from 'viem';

/** Largest file every IPFS client still stores as one raw block, so its CID depends on the bytes alone. */
export const SINGLE_BLOCK_BYTES = 262_144;
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';

/**
 * CIDv1 (raw leaf, sha2-256, base32) of a single-block file: what Pinata, Kubo and other services return for
 * "CID version 1". undefined above one block, where the CID also depends on how the service splits the file.
 */
export function rawCid(bytes: Uint8Array): string | undefined {
  if (bytes.length === 0 || bytes.length > SINGLE_BLOCK_BYTES) return undefined;
  const input = Uint8Array.of(0x01, 0x55, 0x12, 0x20, ...sha256(bytes, 'bytes'));
  let bits = 0, value = 0, output = 'b';
  for (const byte of input) {
    value = (value << 8) | byte; bits += 8;
    while (bits >= 5) {output += ALPHABET[(value >>> (bits - 5)) & 31]; bits -= 5;}
    value &= (1 << bits) - 1;
  }
  return bits > 0 ? output + ALPHABET[(value << (5 - bits)) & 31] : output;
}
