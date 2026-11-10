/** Educational hash-commitment lab. Pure functions over public data; no RPC, no wallet, no signing. */
import {encodeAbiParameters, getAddress, keccak256, sha256, stringToBytes, type Address, type Hex} from 'viem';
import {prepareEvidenceFile} from '../../blockchain/evidenceFile';
import {projectIdFor} from '../../blockchain/registry';

const bytesOf = (input: string | Uint8Array) => typeof input === 'string' ? stringToBytes(input) : input;

/** Keccak-256 (viem), the same primitive prepareEvidenceFile uses; accepts any input, including empty. */
export function keccak256Hex(input: string | Uint8Array): Hex {
  return keccak256(bytesOf(input));
}

/** Exactly what the DApp commits for a milestone evidence file: prepareEvidenceFile (1 byte to 1 MB). */
export function evidenceCommitment(name: string, bytes: Uint8Array) {
  return prepareEvidenceFile(name, bytes);
}

/** SHA-256 for comparison (viem's implementation; already a project dependency). */
export function sha256Hex(input: string | Uint8Array): Hex {
  return sha256(bytesOf(input));
}

/** Number of differing bits between two equal-length hex digests. */
export function bitDistance(a: Hex, b: Hex): number {
  if (a.length !== b.length) throw new Error('Digests must have the same length');
  let distance = 0;
  for (let i = 2; i < a.length; i += 2) {
    let x = parseInt(a.slice(i, i + 2), 16) ^ parseInt(b.slice(i, i + 2), 16);
    while (x) {distance += x & 1; x >>= 1;}
  }
  return distance;
}

/** Flip the lowest bit of the first byte of the UTF-8 input (one bit of input change) and hash both. */
export function avalancheDemo(input: string) {
  const original = stringToBytes(input.length ? input : ' ');
  const flipped = new Uint8Array(original);
  flipped[0] ^= 0x01;
  const hashOriginal = keccak256Hex(original), hashFlipped = keccak256Hex(flipped);
  return {
    original: new TextDecoder().decode(original), flipped: new TextDecoder().decode(flipped),
    hashOriginal, hashFlipped, changedBits: bitDistance(hashOriginal, hashFlipped), totalBits: 256,
  };
}

/** Real, public Sepolia records: project D2 in the Phase 3 Registry and its CredentialNFT credential. */
export const KNOWN = {
  chainId: 11155111n,
  registry: getAddress('0x2CFD0c583F284E3FE6F352b927a1ba1c6E663547') as Address,
  credentialNFT: getAddress('0xF4AC81A27e1112130D11d332b80D065742deC9a5') as Address,
  d2Creator: getAddress('0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce') as Address,
  d2Slug: 'phase3-sepolia-d2',
  d2SlugHash: '0x5579335952c6610c42436d3a39c3d9e2244da251bfb7b517b3ada1e8c8e42c12' as Hex,
  d2ProjectId: '0x5f738245f07113f5646582c9f56386390176bb6a7512b70395c5e0a05810be38' as Hex,
  d2TokenId: 73002107174169453473529278073254802841711812705507562918153895292408102874636n,
  d2CreateTx: '0xbf0c602200c3337cd37752c98f427cb534aab4e142ced43fbad09080f4e8dd2d' as Hex,
  credentialMintTx: '0x108e7d0e19af0bf5cc6bb3c69d2e4dceacb3b4866a00cef55586de3541249aa6' as Hex,
} as const;

export type CommitmentCheck = {formula: string; inputs: Record<string, string>; computed: string; expected: string; matches: boolean};

/** Recompute a recorded on-chain identifier from its public inputs with the contracts' exact formulas. */
export function verifyKnownCommitment(kind: 'projectId' | 'credentialTokenId'): CommitmentCheck {
  if (kind === 'projectId') {
    // ProjectRegistry.sol: slugHash = keccak256(bytes(slug)); projectId = keccak256(abi.encode(creator, slugHash)).
    const slugHash = keccak256Hex(KNOWN.d2Slug);
    const computed = projectIdFor(KNOWN.d2Creator, KNOWN.d2Slug); // the DApp's own helper
    const direct = keccak256(encodeAbiParameters([{type: 'address'}, {type: 'bytes32'}], [KNOWN.d2Creator, slugHash]));
    if (direct !== computed || slugHash !== KNOWN.d2SlugHash) throw new Error('projectId helper and contract formula disagree');
    return {formula: 'keccak256(abi.encode(creator, keccak256(bytes(slug))))',
      inputs: {creator: KNOWN.d2Creator, slug: KNOWN.d2Slug, slugHash}, computed, expected: KNOWN.d2ProjectId,
      matches: computed.toLowerCase() === KNOWN.d2ProjectId.toLowerCase()};
  }
  // CredentialNFT.sol: tokenId = uint256(keccak256(abi.encode(block.chainid, address(registry), projectId))).
  const computed = BigInt(keccak256(encodeAbiParameters([{type: 'uint256'}, {type: 'address'}, {type: 'bytes32'}],
    [KNOWN.chainId, KNOWN.registry, KNOWN.d2ProjectId]))).toString();
  return {formula: 'uint256(keccak256(abi.encode(chainid, registry, projectId)))',
    inputs: {chainid: KNOWN.chainId.toString(), registry: KNOWN.registry, projectId: KNOWN.d2ProjectId}, computed,
    expected: KNOWN.d2TokenId.toString(), matches: computed === KNOWN.d2TokenId.toString()};
}
