import {getAddress, parseAbi, type Address, type Hash, type PublicClient} from 'viem';
import {isOwnerReview} from '../../app/presentation';
import type {CredentialConfig, CredentialSnapshot} from '../../blockchain/credential';
import profile from './credentialPublication.json';

/** Owner-authorized read profile; independent from the development mint configuration. */
export function readPublishedCredentialConfig(): CredentialConfig | null {
  if (!isOwnerReview() || profile.schemaVersion !== 1 || !profile.verified || profile.chainId !== 11155111) return null;
  return Object.freeze({chainId: profile.chainId, credentialAddress: getAddress(profile.credential.address),
    registryAddress: getAddress(profile.registry.address), coordinatorAddress: getAddress(profile.coordinator.address), readOnly: true,
    runtimeHashes: ['credential', 'registry', 'coordinator', 'staking'].map(key => {
      const p = profile[key as 'credential']; return {address: getAddress(p.address), hash: p.runtimeKeccak as Hash};
    })});
}

const bindingAbi = parseAbi(['function registry() view returns (address)', 'function coordinator() view returns (address)',
  'function fundingToken() view returns (address)', 'function token() view returns (address)', 'function staking() view returns (address)',
  'function policyHash() view returns (bytes32)']);
export async function verifyPublishedBindings(client: PublicClient, blockNumber: bigint) {
  const checks = [
    [profile.credential.address, 'registry', profile.registry.address], [profile.credential.address, 'coordinator', profile.coordinator.address],
    [profile.registry.address, 'fundingToken', profile.fundingToken], [profile.coordinator.address, 'registry', profile.registry.address],
    [profile.coordinator.address, 'token', profile.fundingToken], [profile.coordinator.address, 'staking', profile.staking.address],
    [profile.staking.address, 'token', profile.fundingToken], [profile.staking.address, 'coordinator', profile.coordinator.address],
    [profile.coordinator.address, 'policyHash', profile.policyHash],
  ] as const;
  await Promise.all(checks.map(async ([address, functionName, expected]) => {
    const actual = await client.readContract({address: address as Address, abi: bindingAbi, functionName, blockNumber});
    if (actual.toLowerCase() !== expected.toLowerCase()) throw new Error('Issuer / Registry / Coordinator binding không khớp.');
  }));
}

export const credentialMetadataAbi = parseAbi(['function tokenURI(uint256) view returns (string)',
  'function ownerOf(uint256) view returns (address)', 'function locked(uint256) view returns (bool)']);
/** No remote metadata fetch or HTML rendering. The v1 contract produces bounded inline UTF-8 JSON. */
export function parseCredentialMetadata(uri: string, snapshot: CredentialSnapshot): Record<string, string> {
  const prefix = 'data:application/json;utf8,';
  if (!uri.startsWith(prefix) || uri.length > 32_768) throw new Error('Metadata không đúng định dạng inline v1.');
  const data: unknown = JSON.parse(uri.slice(prefix.length));
  if (!data || typeof data !== 'object') throw new Error('Metadata JSON không hợp lệ.');
  const m = data as Record<string, unknown>;
  const expected = {registry: profile.registry.address, projectId: snapshot.projectId, escrow: snapshot.escrow, creator: snapshot.creator,
    fundingGoal: snapshot.fundingGoal.toString(), milestoneCount: snapshot.milestoneCount.toString(), issuedAtBlock: snapshot.issuedAtBlock.toString()};
  if (typeof m.name !== 'string' || typeof m.description !== 'string') throw new Error('Metadata thiếu trường v1.');
  for (const [key, value] of Object.entries(expected)) if (typeof m[key] !== 'string' || m[key].toLowerCase() !== value.toLowerCase())
    throw new Error(`Metadata không khớp snapshot: ${key}.`);
  return Object.fromEntries(['name', 'description', ...Object.keys(expected)].map(key => [key, m[key] as string]));
}
