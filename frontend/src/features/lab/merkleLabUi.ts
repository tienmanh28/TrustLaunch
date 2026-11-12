/** Browser-local integration only. The P6-MERKLE-01 model remains authoritative. */
import type {Hex} from 'viem';
import {createMerkleProof, createMerkleRoot, MAX_MERKLE_LEAF_BYTES, verifyMerkleProof, type MerkleProof} from './merkleLab';

export interface MerkleSnapshot {root: Hex; leaf: string; proof: MerkleProof}
export interface MerkleTrial {leaf: string; root: string; index: string; siblingHashes: string[]}
export type MerkleJob =
  | {id: number; kind: 'build'; leaves: string[]; index: number}
  | {id: number; kind: 'verify'; snapshot: MerkleSnapshot; trial: MerkleTrial};
export type MerkleReply =
  | {id: number; kind: 'built'; snapshot: MerkleSnapshot}
  | {id: number; kind: 'verified'; valid: boolean}
  | {id: number; kind: 'input-error'; errors: Record<string, string>}
  | {id: number; kind: 'system-error'};

const hashFormat = (value: string) => /^0x[0-9a-fA-F]{64}$/.test(value);

/** Trial state is detached from the pinned commitment; editing it never builds a new root. */
export function originalTrial(snapshot: MerkleSnapshot): MerkleTrial {
  return {leaf: snapshot.leaf, root: snapshot.root, index: String(snapshot.proof.leafIndex),
    siblingHashes: snapshot.proof.siblings.map(step => step.hash)};
}

export function describeProof(proof: MerkleProof) {
  let index = proof.leafIndex, width = proof.leafCount;
  return proof.siblings.map((step, level) => {
    const row = {level, index, width, duplicate: index % 2 === 0 && index + 1 === width, ...step};
    index = Math.floor(index / 2); width = Math.ceil(width / 2);
    return row;
  });
}

function inputMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('1 to 1024')) return 'Cần từ 1 đến 1.024 leaves.';
  if (message.includes('UTF-8 bytes')) return 'Mỗi leaf được có tối đa 1.024 byte UTF-8.';
  if (message.includes('surrogate')) return 'Leaf chứa chuỗi Unicode không hợp lệ.';
  if (message.includes('index')) return 'Index phải nằm trong danh sách leaves.';
  return 'Kiểm tra lại danh sách leaves và index.';
}

/** Executed inside the Worker; inputs/errors are never logged or sent to a service. */
export function processMerkleJob(job: MerkleJob): MerkleReply {
  if (job.kind === 'build') {
    try {
      const root = createMerkleRoot(job.leaves), proof = createMerkleProof(job.leaves, job.index);
      return {id: job.id, kind: 'built', snapshot: {root, proof, leaf: job.leaves[job.index]}};
    } catch (error) {
      return {id: job.id, kind: 'input-error', errors: {source: inputMessage(error)}};
    }
  }
  const {snapshot, trial} = job, errors: Record<string, string> = {};
  // Validate just one candidate leaf with the model. Discard this validation root:
  // it must NEVER replace trial.root or the snapshot's original commitment.
  try {createMerkleRoot([trial.leaf]);} catch (error) {errors.leaf = inputMessage(error);}
  if (!hashFormat(trial.root)) errors.root = 'Expected root phải là 0x và đúng 64 ký tự hex.';
  const index = Number(trial.index);
  if (!/^\d+$/.test(trial.index) || !Number.isSafeInteger(index) || index < 0 || index >= snapshot.proof.leafCount) {
    errors.index = 'Index phải là số nguyên từ 0 đến ' + (snapshot.proof.leafCount - 1) + '.';
  }
  if (trial.siblingHashes.length !== snapshot.proof.siblings.length) errors.proof = 'Số sibling không khớp proof gốc.';
  trial.siblingHashes.forEach((hash, level) => {
    if (!hashFormat(hash)) errors['sibling-' + level] = 'Sibling tầng ' + level + ' phải là 0x và đúng 64 ký tự hex.';
  });
  if (Object.keys(errors).length) return {id: job.id, kind: 'input-error', errors};
  const proof: MerkleProof = {leafIndex: index, leafCount: snapshot.proof.leafCount,
    siblings: snapshot.proof.siblings.map((step, level) => ({...step, hash: trial.siblingHashes[level] as Hex}))};
  return {id: job.id, kind: 'verified', valid: verifyMerkleProof(trial.leaf, proof, trial.root)};
}

export function utf8Size(text: string): number {return new TextEncoder().encode(text).length;}
export const leafTooLarge = (text: string) => utf8Size(text) > MAX_MERKLE_LEAF_BYTES;

/** A same-format, different 32-byte hash for the educational tampering controls. */
export function changedHash(hash: string): string {
  return '0x' + (hash[2] === '0' ? '1' : '0') + hash.slice(3);
}

/** Change a whole Unicode code point, staying within the model's byte limit. */
export function changedLeaf(leaf: string): string {
  const first = Array.from(leaf)[0] ?? '';
  return (first === '!' ? '?' : '!') + leaf.slice(first.length);
}
