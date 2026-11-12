import {describe, expect, it} from 'vitest';
import type {Hex} from 'viem';
import {createMerkleProof, createMerkleRoot, MAX_MERKLE_LEAF_BYTES, MAX_MERKLE_LEAVES,
  verifyMerkleProof, type MerkleProof} from './merkleLab';

/*
 * Independent golden vectors, generated 2026-11-12 with Python 3 and Foundry
 * cast 1.7.1 (4072e487). Rust Keccak in cast is independent of viem/hashLab.
 * No import/call of the TypeScript implementation generated these expectations.
 * Tests use fixed literals; cast/Python are NOT test runtime dependencies.
 *
 * Reproduce offline (no RPC, signing or added dependency):
 *
 * python3 - <<'PY'
 * import json, subprocess
 * def h(data):
 *     return subprocess.check_output(['cast', 'keccak', '0x' + data.hex()], text=True).strip()
 * assert h(b'') == '0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470'
 * assert h(b'abc') == '0x4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45'
 * for leaves in [[''], ['a','b','c'], ['a','b','c','d'],
 *                ['Tiếng Việt','🚀','e\u0301','é','\x00'], ['same','same','other']]:
 *     levels = [[h(b'\x00' + leaf.encode('utf-8')) for leaf in leaves]]
 *     while len(levels[-1]) > 1:
 *         row = levels[-1]
 *         pairs = zip(row[::2], row[1::2] + ([row[-1]] if len(row) % 2 else []))
 *         levels.append([h(b'\x01' + bytes.fromhex(a[2:]) + bytes.fromhex(b[2:])) for a,b in pairs])
 *     proofs = []
 *     for index in range(len(leaves)):
 *         pos, path = index, []
 *         for row in levels[:-1]:
 *             sibling = pos - 1 if pos % 2 else min(pos + 1, len(row) - 1)
 *             path.append({'position': 'left' if pos % 2 else 'right', 'hash': row[sibling]})
 *             pos //= 2
 *         proofs.append({'leafIndex': index, 'leafCount': len(leaves), 'siblings': path})
 *     print(json.dumps({'leaves': leaves, 'root': levels[-1][0], 'levels': levels, 'proofs': proofs}, ensure_ascii=False))
 * PY
 */
const A = '0x9722201502e620d70d78ee63045f3493812c206b988cbbe76c28918a7364fdbd';
const B = '0xe99905ac9f9583a5737a07d20a7129343f486f5f549b42c05192046188ef5f66';
const C = '0x4c89fefa814dbe46b640ca2ffb4682a1eaad32985c6604e98cc0a2fd76e49550';
const D = '0x2ce80d2bc0bfe54c2499d066ac958c02304ce64ca318ae19a4636c32d583429c';
const AB = '0x00d25e3ecfd5a8430c58b5562d4a00f53ce3e76001e3683df8496c541fecb9da';
const CC = '0x3f4cb1f8ec7868721acc2e1365a6c216533295e61c5b310538ec733ab381aade';
const ROOT_3 = '0xb22c0efd0d3e042bd140fbbad6f313b2cedbcc1b3b30abab7b96cddefb4b806d';
const ROOT_4 = '0xd0c277dfc49909fb27fb9a2fc5000f8c9a49dfb3a1e54a2cc3f1bebe11c2b18c';
const EMPTY_TEXT_ROOT = '0xbc36789e7a1e281436464229828f817d6612f7b477d66591ff96a9e064bcc98a';
const ASCII = ['a', 'b', 'c'] as const;
const PROOFS_3 = [
  {leafIndex: 0, leafCount: 3, siblings: [{position: 'right', hash: B}, {position: 'right', hash: CC}]},
  {leafIndex: 1, leafCount: 3, siblings: [{position: 'left', hash: A}, {position: 'right', hash: CC}]},
  {leafIndex: 2, leafCount: 3, siblings: [{position: 'right', hash: C}, {position: 'left', hash: AB}]},
] as const satisfies readonly MerkleProof[];
const PROOF_4_C = {
  leafIndex: 2, leafCount: 4, siblings: [{position: 'right', hash: D}, {position: 'left', hash: AB}],
} as const satisfies MerkleProof;
const UNICODE = ['Tiếng Việt', '🚀', 'e\u0301', 'é', '\u0000'] as const;
const UNICODE_ROOT = '0xc6653d5da7c25a99384f6d66ae1c0f83f1b6cd30da130cbb10660295a0f8e723';
const UNICODE_LAST_PROOF = {
  leafIndex: 4, leafCount: 5, siblings: [
    {position: 'right', hash: '0x54a8c0ab653c15bfb48b47fd011ba2b9617af01cb45cab344acd57c924d56798'},
    {position: 'right', hash: '0x8ca16659983f18261560f3dc71725c9189feb6b4fcd078a1b15bdf90b4caf8e1'},
    {position: 'left', hash: '0x948b589eb90c79b0ccc78a6f75d54758b3956c869b77303841ac8089c589e42d'},
  ],
} as const satisfies MerkleProof;
const DUPLICATES = ['same', 'same', 'other'] as const;
const DUPLICATE_ROOT = '0x5c777e60e424ffd7cea1900ae7a8cf10a0b93edfa39eebee8ae963c32ef706aa';
const SAME = '0x3f05b40da5a1ba96d195b06719e29f6bdc57371cfab76a1b08a8b62e525c937e';
const OTHER_OTHER = '0xb67b5311440dd992d34cde1ec0ae9998afc6d29048059dce328638de9c4f903e';

describe('independent Python + cast Keccak golden vectors', () => {
  it('matches the ordered, domain-separated three-leaf root', () => {
    expect(createMerkleRoot(ASCII)).toBe(ROOT_3);
  });

  it.each(PROOFS_3)('builds and verifies independent proof for index $leafIndex', proof => {
    expect(createMerkleProof(ASCII, proof.leafIndex)).toEqual(proof);
    // Verify the independent proof literal, not just the builder's own output.
    expect(verifyMerkleProof(ASCII[proof.leafIndex], proof, ROOT_3)).toBe(true);
  });

  it('matches the even-width four-leaf root and proof', () => {
    expect(createMerkleRoot(['a', 'b', 'c', 'd'])).toBe(ROOT_4);
    expect(createMerkleProof(['a', 'b', 'c', 'd'], 2)).toEqual(PROOF_4_C);
    expect(verifyMerkleProof('c', PROOF_4_C, ROOT_4)).toBe(true);
  });

  it('matches exact UTF-8 bytes, including Vietnamese, astral, NFD/NFC and NUL', () => {
    expect(createMerkleRoot(UNICODE)).toBe(UNICODE_ROOT);
    for (let i = 0; i < UNICODE.length; i++) {
      expect(verifyMerkleProof(UNICODE[i], createMerkleProof(UNICODE, i), UNICODE_ROOT)).toBe(true);
    }
  });

  it('duplicates the last hash at multiple odd levels, matching the full independent path', () => {
    expect(createMerkleProof(UNICODE, 4)).toEqual(UNICODE_LAST_PROOF);
    expect(verifyMerkleProof('\u0000', UNICODE_LAST_PROOF, UNICODE_ROOT)).toBe(true);
  });

  it.each([
    {name: 'empty text', leaf: '', root: EMPTY_TEXT_ROOT},
    {name: 'Vietnamese text', leaf: 'Tiếng Việt', root: '0x3190138a9b087ec41bba6f3d3ee38cc42db63dffee75befdbba65ee6604ec08b'},
  ] as const)('supports a single leaf: $name, with no proof siblings', ({leaf, root}) => {
    const proof = {leafIndex: 0, leafCount: 1, siblings: []};
    expect(createMerkleRoot([leaf])).toBe(root);
    expect(createMerkleProof([leaf], 0)).toEqual(proof);
    expect(verifyMerkleProof(leaf, proof, root)).toBe(true);
    expect(verifyMerkleProof(leaf + '!', proof, root)).toBe(false);
  });

  it('preserves duplicate occurrences and produces index-specific paths', () => {
    const first = {leafIndex: 0, leafCount: 3, siblings: [{position: 'right', hash: SAME}, {position: 'right', hash: OTHER_OTHER}]};
    const second = {leafIndex: 1, leafCount: 3, siblings: [{position: 'left', hash: SAME}, {position: 'right', hash: OTHER_OTHER}]};
    expect(createMerkleRoot(DUPLICATES)).toBe(DUPLICATE_ROOT);
    expect(createMerkleProof(DUPLICATES, 0)).toEqual(first);
    expect(createMerkleProof(DUPLICATES, 1)).toEqual(second);
    expect(verifyMerkleProof('same', first, DUPLICATE_ROOT)).toBe(true);
    expect(verifyMerkleProof('same', second, DUPLICATE_ROOT)).toBe(true);
    expect(verifyMerkleProof('same', {...first, leafIndex: 1}, DUPLICATE_ROOT)).toBe(false);
  });
});

describe('encoding, determinism and documented membership limits', () => {
  it('keeps composed/decomposed Unicode distinct without normalization', () => {
    expect(createMerkleRoot(['e\u0301'])).toBe('0xb5b5aa2c9727c60017ce6abc4cd66955551b5307462dd6bd4752d3e380d59480');
    expect(createMerkleRoot(['é'])).toBe('0x58cac0f49ce8721e44aafa030a682e79bf12deea054be36749d68976fd3dc5fc');
  });

  it('hashes text as exact UTF-8, without trimming, case folding or hex interpretation', () => {
    expect(createMerkleRoot(['a'])).toBe(A);
    for (const leaf of [' a', 'a ', 'A', '0x61', '\ufeffa']) expect(createMerkleRoot([leaf])).not.toBe(A);
  });

  it('keeps pair order instead of using sorted-pair hashing', () => {
    expect(createMerkleRoot(['a', 'b'])).toBe(AB);
    expect(createMerkleRoot(['b', 'a'])).not.toBe(AB);
    expect(createMerkleRoot(['b', 'a', 'c'])).not.toBe(ROOT_3);
  });

  it('documents that duplicate-last roots do not authenticate list length', () => {
    expect(createMerkleRoot(['a', 'b', 'c', 'c'])).toBe(ROOT_3);
    // Both are real memberships: leafCount is path metadata, not a length commitment.
    expect(verifyMerkleProof('a', {...PROOFS_3[0], leafCount: 4}, ROOT_3)).toBe(true);
  });

  it('is deterministic across calls, JSON proof transport and hex digit case', () => {
    const proof = createMerkleProof(ASCII, 2);
    expect(createMerkleProof([...ASCII], 2)).toEqual(proof);
    expect(createMerkleRoot([...ASCII])).toBe(ROOT_3);
    expect(verifyMerkleProof('c', JSON.parse(JSON.stringify(proof)), ROOT_3)).toBe(true);
    const uppercase = { ...proof, siblings: proof.siblings.map(s => ({...s, hash: '0x' + s.hash.slice(2).toUpperCase()}))};
    expect(verifyMerkleProof('c', uppercase, '0x' + ROOT_3.slice(2).toUpperCase())).toBe(true);
  });

  it('does not mutate frozen inputs or independent proof objects, or retain input references', () => {
    const leaves = Object.freeze([...ASCII]), before = JSON.stringify(PROOFS_3);
    expect(createMerkleRoot(leaves)).toBe(ROOT_3);
    expect(createMerkleProof(leaves, 1)).toEqual(PROOFS_3[1]);
    expect(verifyMerkleProof('b', PROOFS_3[1], ROOT_3)).toBe(true);
    expect(JSON.stringify(PROOFS_3)).toBe(before);
    const mutable: string[] = [...ASCII], proof = createMerkleProof(mutable, 0);
    mutable[0] = 'changed';
    expect(verifyMerkleProof('a', proof, ROOT_3)).toBe(true);
    expect(verifyMerkleProof('changed', proof, ROOT_3)).toBe(false);
  });
});

describe('invalid or tampered proofs fail closed', () => {
  const changedHash = ('0x' + '00'.repeat(32)) as Hex;
  it.each([
    {name: 'changed leaf', leaf: 'a!', proof: PROOFS_3[0], root: ROOT_3},
    {name: 'changed sibling hash', leaf: 'a', proof: {...PROOFS_3[0], siblings: [{position: 'right', hash: changedHash}, PROOFS_3[0].siblings[1]]}, root: ROOT_3},
    {name: 'wrong sibling direction', leaf: 'a', proof: {...PROOFS_3[0], siblings: [{position: 'left', hash: B}, PROOFS_3[0].siblings[1]]}, root: ROOT_3},
    {name: 'wrong leaf index', leaf: 'a', proof: {...PROOFS_3[0], leafIndex: 1}, root: ROOT_3},
    {name: 'wrong expected root', leaf: 'a', proof: PROOFS_3[0], root: ROOT_4},
    {name: 'truncated path', leaf: 'a', proof: {...PROOFS_3[0], siblings: PROOFS_3[0].siblings.slice(1)}, root: ROOT_3},
    {name: 'extra path node', leaf: 'a', proof: {...PROOFS_3[0], siblings: [...PROOFS_3[0].siblings, PROOFS_3[0].siblings[0]]}, root: ROOT_3},
  ])('rejects $name', ({leaf, proof, root}) => {
    expect(verifyMerkleProof(leaf, proof, root)).toBe(false);
  });

  it('requires a real duplicate-last sibling even against a supplied root for a different tree', () => {
    expect(verifyMerkleProof('c', {...PROOF_4_C, leafCount: 3}, ROOT_4)).toBe(false);
  });

  it('does not skip required siblings through an overridden iterator', () => {
    const siblings = [...PROOFS_3[0].siblings];
    Object.defineProperty(siblings, Symbol.iterator, {value: function* () {}});
    const proof = {...PROOFS_3[0], siblings};
    expect(verifyMerkleProof('a', proof, A)).toBe(false);
    expect(verifyMerkleProof('a', proof, ROOT_3)).toBe(true);
  });

  it.each([
    {name: 'null', proof: null}, {name: 'undefined', proof: undefined}, {name: 'array', proof: []},
    {name: 'string', proof: 'proof'}, {name: 'missing fields', proof: {}},
    {name: 'non-array siblings', proof: {leafIndex: 0, leafCount: 3, siblings: null}},
  ])('rejects malformed proof: $name', ({proof}) => {
    expect(verifyMerkleProof('a', proof, ROOT_3)).toBe(false);
  });

  it.each([-1, 3, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '0'])('rejects proof index %j', leafIndex => {
    expect(verifyMerkleProof('a', {...PROOFS_3[0], leafIndex}, ROOT_3)).toBe(false);
  });

  it.each([0, -1, 1.5, NaN, Infinity, MAX_MERKLE_LEAVES + 1, '3'])('rejects proof leaf count %j', leafCount => {
    expect(verifyMerkleProof('a', {...PROOFS_3[0], leafCount}, ROOT_3)).toBe(false);
  });

  it.each([null, {}, {position: 'up', hash: B}, {position: 'right', hash: '0x12'},
    {position: 'right', hash: B.slice(2)}, {position: 'right', hash: '0x' + 'gg'.repeat(32)},
    {position: 'right', hash: 1}])('rejects malformed sibling %j', step => {
    expect(verifyMerkleProof('a', {...PROOFS_3[0], siblings: [step, PROOFS_3[0].siblings[1]]}, ROOT_3)).toBe(false);
  });

  it.each([null, 1, '', ROOT_3.slice(2), '0x12', '0x' + 'gg'.repeat(32)])('rejects malformed root %j', root => {
    expect(verifyMerkleProof('a', PROOFS_3[0], root)).toBe(false);
  });

  it('rejects inconsistent singleton path metadata and nonexistent padded-leaf indices', () => {
    expect(verifyMerkleProof('', {leafIndex: 0, leafCount: 2, siblings: []}, EMPTY_TEXT_ROOT)).toBe(false);
    expect(verifyMerkleProof('', {leafIndex: 0, leafCount: 1, siblings: [{position: 'right', hash: EMPTY_TEXT_ROOT}]}, EMPTY_TEXT_ROOT)).toBe(false);
    expect(verifyMerkleProof('c', {...PROOFS_3[2], leafIndex: 3}, ROOT_3)).toBe(false);
  });
});

describe('builder validation and bounded local work', () => {
  it('reads indexed leaves rather than an overridden iterator', () => {
    const leaves = [...ASCII];
    Object.defineProperty(leaves, Symbol.iterator, {value: function* () {yield 'changed';}});
    expect(createMerkleRoot(leaves)).toBe(ROOT_3);
    expect(createMerkleProof(leaves, 1)).toEqual(PROOFS_3[1]);
  });

  it('rejects an empty tree instead of inventing an empty root', () => {
    expect(() => createMerkleRoot([])).toThrow(RangeError);
    expect(() => createMerkleProof([], 0)).toThrow(RangeError);
  });

  it.each([null, undefined, 'a', {}, new Uint8Array([1])])('rejects a non-array leaf list %j', leaves => {
    expect(() => createMerkleRoot(leaves as unknown as readonly string[])).toThrow(TypeError);
    expect(() => createMerkleProof(leaves as unknown as readonly string[], 0)).toThrow(TypeError);
  });

  it.each([
    {name: 'number', leaves: [1]}, {name: 'null', leaves: [null]}, {name: 'undefined', leaves: [undefined]},
    {name: 'boxed string', leaves: [new String('a')]}, {name: 'nested array', leaves: [['a']]},
    {name: 'sparse array', leaves: new Array<string>(2)},
  ])('rejects non-string or sparse leaves: $name', ({leaves}) => {
    expect(() => createMerkleRoot(leaves as unknown as readonly string[])).toThrow(TypeError);
    expect(() => createMerkleProof(leaves as unknown as readonly string[], 0)).toThrow(TypeError);
  });

  it.each([-1, 3, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '0'])('rejects builder index %j', index => {
    expect(() => createMerkleProof(ASCII, index as number)).toThrow(RangeError);
  });

  it.each(['\ud800', '\udfff', 'a\ud800b', '\ud800\ud800', '\udc00\ud800'])('rejects unpaired UTF-16 in %j instead of replacing bytes', leaf => {
    expect(() => createMerkleRoot([leaf])).toThrow(TypeError);
    expect(() => createMerkleProof([leaf], 0)).toThrow(TypeError);
    expect(verifyMerkleProof(leaf, {leafIndex: 0, leafCount: 1, siblings: []}, A)).toBe(false);
  });

  it('supports the maximum leaf count with a bounded ten-step proof', () => {
    const leaves = Array<string>(MAX_MERKLE_LEAVES).fill('a'), proof = createMerkleProof(leaves, MAX_MERKLE_LEAVES - 1);
    expect(proof.siblings).toHaveLength(10);
    expect(verifyMerkleProof('a', proof, createMerkleRoot(leaves))).toBe(true);
  });

  it('rejects too many leaves before building a tree', () => {
    const leaves = Array<string>(MAX_MERKLE_LEAVES + 1).fill('a');
    expect(() => createMerkleRoot(leaves)).toThrow(RangeError);
    expect(() => createMerkleProof(leaves, 0)).toThrow(RangeError);
  });

  it('accepts the exact byte limit and measures UTF-8 bytes rather than JS string length', () => {
    const proof = {leafIndex: 0, leafCount: 1, siblings: []};
    for (const leaf of ['a'.repeat(MAX_MERKLE_LEAF_BYTES), '🚀'.repeat(MAX_MERKLE_LEAF_BYTES / 4)]) {
      const root = createMerkleRoot([leaf]);
      expect(verifyMerkleProof(leaf, proof, root)).toBe(true);
    }
    for (const leaf of ['a'.repeat(MAX_MERKLE_LEAF_BYTES + 1), '🚀'.repeat(MAX_MERKLE_LEAF_BYTES / 4 + 1)]) {
      expect(() => createMerkleRoot([leaf])).toThrow(RangeError);
      expect(() => createMerkleProof([leaf], 0)).toThrow(RangeError);
      expect(verifyMerkleProof(leaf, proof, A)).toBe(false);
    }
  });

  it.each([null, 0, {}, new Uint8Array([97])])('rejects invalid verifier leaf %j', leaf => {
    expect(verifyMerkleProof(leaf, PROOFS_3[0], ROOT_3)).toBe(false);
  });
});
