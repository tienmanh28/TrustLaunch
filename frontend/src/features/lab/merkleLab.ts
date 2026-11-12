/**
 * P6-MERKLE-01: ordered educational Merkle membership model. No I/O or wallet.
 *
 * Approved matrix convention (Owner approval 2026-11-12):
 *   leaf = Keccak-256(0x00 || UTF8(text))
 *   node = Keccak-256(0x01 || leftHash[32 bytes] || rightHash[32 bytes])
 * Preserve input order; never sort pairs, trim text, normalize Unicode or deduplicate.
 * Duplicate the last hash at EVERY odd-width level. Reject an empty list; a single
 * leaf's root is its leaf hash and its proof has no siblings. Empty text is valid.
 * Reject unpaired UTF-16 surrogates rather than silently encode replacement bytes.
 *
 * Proof positions describe the SIBLING, bottom-up. leafIndex selects an occurrence
 * in the input list; duplicate values retain separate positions and equal hashes.
 * Verification checks the index/path/width and duplicate-last steps. Neither index
 * nor leafCount is hashed into the root: this is membership, not a unique-position
 * or list-length commitment. In particular [a,b,c] and [a,b,c,c] have the same root.
 * Consumers needing authenticated length must bind it separately; no such protocol
 * change is made here. This scheme does not claim OpenZeppelin/airdrop compatibility.
 *
 * Local workload limits: at most 1024 leaves, each at most 1024 UTF-8 bytes (1 MiB
 * total payload). Builders throw TypeError/RangeError for invalid inputs; the
 * verifier returns false for malformed values. Inputs are never mutated or cached.
 */
import {hexToBytes, type Hex} from 'viem';
import {keccak256Hex} from './hashLab';

export const MAX_MERKLE_LEAVES = 1024;
export const MAX_MERKLE_LEAF_BYTES = 1024;

export interface MerkleProofStep {
  readonly position: 'left' | 'right';
  readonly hash: Hex;
}

export interface MerkleProof {
  readonly leafIndex: number;
  readonly leafCount: number;
  readonly siblings: readonly MerkleProofStep[];
}

function leafHash(value: unknown): Hex {
  if (typeof value !== 'string') throw new TypeError('Each Merkle leaf must be a string.');
  // UTF-8 needs at least as many bytes as UTF-16 code units for well-formed text.
  if (value.length > MAX_MERKLE_LEAF_BYTES) throw new RangeError('Merkle leaf exceeds 1024 UTF-8 bytes.');
  for (let i = 0; i < value.length; i++) {
    const unit = value.charCodeAt(i);
    if (unit >= 0xd800 && unit <= 0xdbff) {
      const next = value.charCodeAt(++i);
      if (!(next >= 0xdc00 && next <= 0xdfff)) throw new TypeError('Merkle leaf has an unpaired surrogate.');
    } else if (unit >= 0xdc00 && unit <= 0xdfff) {
      throw new TypeError('Merkle leaf has an unpaired surrogate.');
    }
  }
  const text = new TextEncoder().encode(value);
  if (text.length > MAX_MERKLE_LEAF_BYTES) throw new RangeError('Merkle leaf exceeds 1024 UTF-8 bytes.');
  const prefixed = new Uint8Array(text.length + 1); // first byte is the leaf domain 0x00
  prefixed.set(text, 1);
  return keccak256Hex(prefixed);
}

function nodeHash(left: Hex, right: Hex): Hex {
  const bytes = new Uint8Array(65);
  bytes[0] = 0x01;
  bytes.set(hexToBytes(left), 1);
  bytes.set(hexToBytes(right), 33);
  return keccak256Hex(bytes);
}

function levelsFor(leaves: readonly string[]): Hex[][] {
  if (!Array.isArray(leaves)) throw new TypeError('Merkle leaves must be an array.');
  const leafCount = leaves.length;
  if (!Number.isSafeInteger(leafCount) || leafCount < 1 || leafCount > MAX_MERKLE_LEAVES) {
    throw new RangeError('Merkle trees require 1 to 1024 leaves.');
  }
  // Visit indexed slots (including holes), not an externally overridden iterator.
  const first: Hex[] = [];
  for (let i = 0; i < leafCount; i++) first.push(leafHash(leaves[i]));
  const levels = [first];
  while (levels[levels.length - 1].length > 1) {
    const previous = levels[levels.length - 1], next: Hex[] = [];
    for (let i = 0; i < previous.length; i += 2) {
      next.push(nodeHash(previous[i], previous[i + 1] ?? previous[i]));
    }
    levels.push(next);
  }
  return levels;
}

/** Ordered root; throws for an empty/invalid list or workload above the limits. */
export function createMerkleRoot(leaves: readonly string[]): Hex {
  const levels = levelsFor(leaves);
  return levels[levels.length - 1][0];
}

/** Proof for the exact occurrence at leafIndex, including duplicate-last siblings. */
export function createMerkleProof(leaves: readonly string[], leafIndex: number): MerkleProof {
  const levels = levelsFor(leaves), leafCount = levels[0].length;
  if (!Number.isSafeInteger(leafIndex) || leafIndex < 0 || leafIndex >= leafCount) {
    throw new RangeError('Merkle leaf index must be an integer inside the leaf list.');
  }
  const siblings: MerkleProofStep[] = [];
  let index = leafIndex;
  for (const nodes of levels.slice(0, -1)) {
    const left = index % 2 === 1;
    siblings.push({position: left ? 'left' : 'right', hash: nodes[left ? index - 1 : index + 1] ?? nodes[index]});
    index = Math.floor(index / 2);
  }
  return {leafIndex, leafCount, siblings};
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isHash = (value: unknown): value is Hex =>
  typeof value === 'string' && value.length === 66 && /^0x[0-9a-fA-F]{64}$/.test(value);

/**
 * Verify untrusted JSON-style proof data against an expected root. Invalid shape,
 * hash, index, path length/direction or duplicate-last step returns false.
 * leafCount guides structural validation but is NOT authenticated by the root.
 */
export function verifyMerkleProof(leaf: unknown, proof: unknown, expectedRoot: unknown): boolean {
  if (!isHash(expectedRoot) || !isRecord(proof)) return false;
  const {leafIndex, leafCount, siblings} = proof;
  if (typeof leafCount !== 'number' || !Number.isSafeInteger(leafCount) || leafCount < 1 || leafCount > MAX_MERKLE_LEAVES
    || typeof leafIndex !== 'number' || !Number.isSafeInteger(leafIndex) || leafIndex < 0 || leafIndex >= leafCount
    || !Array.isArray(siblings)) return false;
  let depth = 0;
  for (let width = leafCount; width > 1; width = Math.ceil(width / 2)) depth++;
  if (siblings.length !== depth) return false;

  let hash: Hex;
  try {hash = leafHash(leaf);} catch {return false;}
  let index = leafIndex, width = leafCount;
  // Process exactly depth slots even if an input array overrides its iterator.
  for (let pathIndex = 0; pathIndex < depth; pathIndex++) {
    const step = siblings[pathIndex];
    if (!isRecord(step) || !isHash(step.hash)) return false;
    const left = index % 2 === 1;
    if (step.position !== (left ? 'left' : 'right')) return false;
    if (!left && index + 1 === width && step.hash.toLowerCase() !== hash.toLowerCase()) return false;
    hash = left ? nodeHash(step.hash, hash) : nodeHash(hash, step.hash);
    index = Math.floor(index / 2);
    width = Math.ceil(width / 2);
  }
  return hash.toLowerCase() === expectedRoot.toLowerCase();
}
