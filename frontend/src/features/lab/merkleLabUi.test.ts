import {describe, expect, it} from 'vitest';
import {MAX_MERKLE_LEAF_BYTES, MAX_MERKLE_LEAVES} from './merkleLab';
import {changedHash, changedLeaf, describeProof, leafTooLarge, originalTrial, processMerkleJob, utf8Size,
  type MerkleReply, type MerkleSnapshot, type MerkleTrial} from './merkleLabUi';

const ROOT = '0xb22c0efd0d3e042bd140fbbad6f313b2cedbcc1b3b30abab7b96cddefb4b806d';
function build(leaves = ['a', 'b', 'c'], index = 0): MerkleSnapshot {
  const reply = processMerkleJob({id: 1, kind: 'build', leaves, index});
  if (reply.kind !== 'built') throw Error('Expected a built snapshot');
  return reply.snapshot;
}
function verify(snapshot: MerkleSnapshot, change: Partial<MerkleTrial> = {}): MerkleReply {
  return processMerkleJob({id: 2, kind: 'verify', snapshot, trial: {...originalTrial(snapshot), ...change}});
}

describe('Merkle UI integration uses the unchanged model', () => {
  it('builds the independent ASCII root and accepts its original proof', () => {
    const snapshot = build();
    expect(snapshot.root).toBe(ROOT); expect(snapshot.proof.leafCount).toBe(3);
    expect(verify(snapshot)).toEqual({id: 2, kind: 'verified', valid: true});
  });
  it('describes the selected path and duplicate-last without inventing intermediate hashes', () => {
    const path = describeProof(build(['a', 'b', 'c'], 2).proof);
    expect(path.map(({level, index, width, position, duplicate}) => ({level, index, width, position, duplicate}))).toEqual([
      {level: 0, index: 2, width: 3, position: 'right', duplicate: true},
      {level: 1, index: 1, width: 2, position: 'left', duplicate: false},
    ]);
  });
  it('supports singleton empty text with an empty proof', () => {
    const snapshot = build(['']);
    expect(snapshot.root).toBe('0xbc36789e7a1e281436464229828f817d6612f7b477d66591ff96a9e064bcc98a');
    expect(describeProof(snapshot.proof)).toEqual([]);
    expect(verify(snapshot)).toMatchObject({kind: 'verified', valid: true});
  });
  it('retains duplicate values and the accepted three/four-leaf root ambiguity', () => {
    const three = build(), four = build(['a', 'b', 'c', 'c'], 3);
    expect(four.root).toBe(ROOT); expect(three.proof.leafCount).toBe(3); expect(four.proof.leafCount).toBe(4);
    expect(verify(four)).toMatchObject({valid: true});
  });
  it('clones trial fields; editing a candidate never recomputes or mutates the commitment', () => {
    const snapshot = build(), before = JSON.stringify(snapshot), trial = originalTrial(snapshot);
    trial.leaf = 'changed'; trial.siblingHashes[0] = changedHash(trial.siblingHashes[0]);
    expect(JSON.stringify(snapshot)).toBe(before); expect(snapshot.root).toBe(ROOT);
    expect(processMerkleJob({id: 3, kind: 'verify', snapshot, trial})).toMatchObject({kind: 'verified', valid: false});
  });
  it.each(['leaf', 'root', 'sibling', 'index'] as const)('rejects well-formatted %s tampering as INVALID', field => {
    const snapshot = build(), trial = originalTrial(snapshot);
    if (field === 'leaf') trial.leaf = changedLeaf(trial.leaf);
    if (field === 'root') trial.root = changedHash(trial.root);
    if (field === 'index') trial.index = '1';
    if (field === 'sibling') trial.siblingHashes[0] = changedHash(trial.siblingHashes[0]);
    expect(processMerkleJob({id: 2, kind: 'verify', snapshot, trial})).toEqual({id: 2, kind: 'verified', valid: false});
    expect(snapshot.root).toBe(ROOT);
  });
  it('classifies malformed root/sibling as input format errors, not invalid membership', () => {
    expect(verify(build(), {root: '0x123'})).toMatchObject({kind: 'input-error', errors: {root: expect.any(String)}});
    expect(verify(build(), {siblingHashes: ['bad', 'bad']})).toMatchObject({kind: 'input-error',
      errors: {'sibling-0': expect.any(String), 'sibling-1': expect.any(String)}});
  });
  it.each(['', '-1', '1e0', '3', 'NaN'])('classifies out-of-format/range index %s as an input error', index => {
    expect(verify(build(), {index})).toMatchObject({kind: 'input-error', errors: {index: expect.any(String)}});
  });
  it('validates the candidate leaf with model limits without replacing expected root', () => {
    expect(verify(build(), {leaf: '🚀'.repeat(257)})).toMatchObject({kind: 'input-error', errors: {leaf: expect.any(String)}});
    expect(verify(build(), {leaf: '\ud800'})).toMatchObject({kind: 'input-error', errors: {leaf: expect.any(String)}});
    expect(verify(build(), {leaf: 'a!'})).toMatchObject({kind: 'verified', valid: false});
  });
  it('rejects a trial with a truncated path as a format error', () => {
    expect(verify(build(), {siblingHashes: []})).toMatchObject({kind: 'input-error', errors: {proof: expect.any(String)}});
  });
  it.each([
    {name: 'empty tree', leaves: []},
    {name: 'too many leaves', leaves: Array<string>(MAX_MERKLE_LEAVES + 1).fill('a')},
    {name: 'too many UTF-8 bytes', leaves: ['🚀'.repeat(257)]},
    {name: 'unpaired surrogate', leaves: ['\ud800']},
  ])('rejects source $name with a user-safe message', ({leaves}) => {
    const reply = processMerkleJob({id: 9, kind: 'build', leaves, index: 0});
    expect(reply).toMatchObject({id: 9, kind: 'input-error', errors: {source: expect.any(String)}});
  });
  it('bounds the demo mutations and measures actual UTF-8', () => {
    expect(utf8Size('🚀')).toBe(4); expect(leafTooLarge('🚀'.repeat(257))).toBe(true);
    expect(leafTooLarge('a'.repeat(MAX_MERKLE_LEAF_BYTES))).toBe(false);
    for (const leaf of ['', 'a', '🚀'.repeat(256), 'é'.repeat(512)]) {
      const changed = changedLeaf(leaf); expect(changed).not.toBe(leaf);
      expect(utf8Size(changed)).toBeLessThanOrEqual(MAX_MERKLE_LEAF_BYTES);
    }
    expect(changedHash(ROOT)).toMatch(/^0x[0-9a-f]{64}$/); expect(changedHash(ROOT)).not.toBe(ROOT);
  });
});
