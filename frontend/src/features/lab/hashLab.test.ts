import {describe, expect, it} from 'vitest';
import {avalancheDemo, bitDistance, evidenceCommitment, keccak256Hex, KNOWN, sha256Hex, verifyKnownCommitment} from './hashLab';

describe('published test vectors', () => {
  it('Keccak-256 of the empty string (the Ethereum keccak256 value)', () => {
    expect(keccak256Hex('')).toBe('0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470');
  });
  it('Keccak-256 of "abc"', () => {
    expect(keccak256Hex('abc')).toBe('0x4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45');
  });
  it('SHA-256 of "abc" (FIPS 180-2 / NIST example)', () => {
    expect(sha256Hex('abc')).toBe('0xba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
  it('SHA-256 of the empty string', () => {
    expect(sha256Hex('')).toBe('0xe3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  });
  it('the lab Keccak-256 equals the DApp evidence commitment (prepareEvidenceFile) for any allowed file', () => {
    const bytes = new TextEncoder().encode('milestone 1 evidence');
    expect(evidenceCommitment('e.txt', bytes).hash).toBe(keccak256Hex(bytes));
    expect(() => evidenceCommitment('empty.txt', new Uint8Array())).toThrow(); // DApp evidence policy: 1 byte to 1 MB
  });
  it('string and byte inputs hash identically', () => {
    expect(keccak256Hex(new TextEncoder().encode('abc'))).toBe(keccak256Hex('abc'));
    expect(sha256Hex(new TextEncoder().encode('abc'))).toBe(sha256Hex('abc'));
  });
});

describe('avalanche effect', () => {
  it('a one-bit input change flips roughly half of the 256 output bits', () => {
    const d = avalancheDemo('TrustLaunch milestone evidence');
    expect(d.original).toBe('TrustLaunch milestone evidence');
    expect(d.flipped).toBe('UrustLaunch milestone evidence'); // 'T' (0x54) xor 1 = 'U' (0x55): exactly one input bit
    expect(d.hashFlipped).not.toBe(d.hashOriginal);
    expect(d.changedBits).toBe(bitDistance(d.hashOriginal, d.hashFlipped));
    expect(d.changedBits).toBeGreaterThan(90); // expected ~128; far from a "small edit -> small change" pattern
    expect(d.changedBits).toBeLessThan(166);
  });
  it('holds across many inputs: mean changed bits close to 128', () => {
    const samples = Array.from({length: 200}, (_, i) => avalancheDemo(`sample-${i}`).changedBits);
    const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
    expect(mean).toBeGreaterThan(120);
    expect(mean).toBeLessThan(136);
  });
  it('bitDistance counts bits, not hex characters', () => {
    expect(bitDistance('0x00', '0xff')).toBe(8);
    expect(bitDistance('0x0f', '0x0e')).toBe(1);
    expect(() => bitDistance('0x00', '0x0000')).toThrow();
  });
});

describe('real on-chain commitments (Sepolia)', () => {
  it('recomputes project D2 projectId from its public creator and slug, matching the Registry record', () => {
    const r = verifyKnownCommitment('projectId');
    expect(r.matches).toBe(true);
    expect(r.computed).toBe('0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38');
    expect(r.inputs.slugHash).toBe(KNOWN.d2SlugHash); // slugHash stored on-chain in ProjectRegistry
  });
  it('recomputes the D2 CredentialNFT tokenId from chainid, registry and projectId, matching the minted token', () => {
    const r = verifyKnownCommitment('credentialTokenId');
    expect(r.matches).toBe(true);
    expect(r.computed).toBe('73002107174169453473529278073254802841711812705507562918153895292408102874636');
  });
  it('is sensitive: one different input byte would not match', () => {
    expect(keccak256Hex('phase3-sepolia-d3')).not.toBe(KNOWN.d2SlugHash);
  });
});
