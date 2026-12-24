import {getAddress, isAddress, isHex, type Abi, type Address, type Hex} from 'viem';
import rawBundle from './deploymentBundle.json';

// deploymentBundle.json is generated from contracts/deployments/index.json and the manifests it names:
//   bun run deployments:sync      (deployments:check and deployments.test.ts fail when it is stale)
// v2 addresses and ABIs come only from there. v1 keeps its own manifests (phase3Deployment.json,
// registry-manifest.json, manifest.json), which predate the v2 manifest schema.

export type Release = 'v1' | 'v2';
export const MANIFEST_ABI_NAMES = ['ProjectRegistry', 'ReviewCoordinator', 'ReviewerStaking', 'CredentialNFT', 'MilestoneEscrow'] as const;
export type ManifestAbiName = typeof MANIFEST_ABI_NAMES[number];
const CONTRACT_KEYS = ['projectRegistry', 'reviewCoordinator', 'reviewerStaking', 'credentialNFT'] as const;

export interface V2Deployment {
  chainId: number;
  fundingToken: Address;
  registry: Address;
  coordinator: Address;
  staking: Address;
  credential: Address;
  registryBlock: bigint;
  coordinatorBlock: bigint;
  credentialBlock: bigint;
  initcodeHashes: Record<typeof CONTRACT_KEYS[number], Hex>;
  gitCommit: string;
  abi: Record<ManifestAbiName, Abi>;
}
export interface ChainDeployments {current: Release; v1: string | null; v2: V2Deployment | null}
export type DeploymentBundle = ReadonlyMap<number, ChainDeployments>;

type Json = Record<string, unknown>;
const object = (value: unknown, at: string): Json => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error(`Deployment bundle: ${at} phải là object.`);
  return value as Json;
};
const address = (value: unknown, at: string): Address => {
  if (typeof value !== 'string' || !isAddress(value) || /^0x0{40}$/i.test(value)) throw new Error(`Deployment bundle: ${at} không phải địa chỉ hợp lệ.`);
  return getAddress(value);
};
const block = (value: unknown, at: string): bigint => {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) throw new Error(`Deployment bundle: ${at} không phải số block hợp lệ.`);
  return BigInt(value);
};

function parseV2(chainId: number, value: unknown): V2Deployment {
  const entry = object(value, `${chainId}.v2`), manifest = object(entry.manifest, `${chainId}.v2.manifest`), abis = object(entry.abi, `${chainId}.v2.abi`);
  if (manifest.schemaVersion !== 2 || manifest.protocolVersion !== 'v2') throw new Error(`Deployment bundle: manifest v2 của chain ${chainId} sai schema.`);
  if (manifest.chainId !== chainId) throw new Error(`Deployment bundle: manifest ghi chain ${String(manifest.chainId)}, chỉ mục ghi ${chainId}.`);
  if (typeof manifest.gitCommit !== 'string' || !/^[0-9a-f]{40}$/.test(manifest.gitCommit)) throw new Error(`Deployment bundle: thiếu gitCommit của chain ${chainId}.`);
  const contracts = object(manifest.contracts, `${chainId}.contracts`);
  const read = Object.fromEntries(CONTRACT_KEYS.map(key => {
    const item = object(contracts[key], `${chainId}.${key}`), hash = item.initcodeKeccak256;
    if (!isHex(hash) || hash.length !== 66) throw new Error(`Deployment bundle: ${chainId}.${key} thiếu initcodeKeccak256.`);
    return [key, {address: address(item.address, `${chainId}.${key}`), block: block(item.blockNumber, `${chainId}.${key}`), hash}];
  })) as Record<typeof CONTRACT_KEYS[number], {address: Address; block: bigint; hash: Hex}>;
  if (new Set(CONTRACT_KEYS.map(key => read[key].address)).size !== CONTRACT_KEYS.length) throw new Error(`Deployment bundle: manifest v2 của chain ${chainId} trùng địa chỉ.`);
  const abi = Object.fromEntries(MANIFEST_ABI_NAMES.map(name => {
    const items = abis[name];
    if (!Array.isArray(items) || !items.length || !items.every(item => item && typeof item === 'object' && typeof item.type === 'string')) throw new Error(`Deployment bundle: thiếu ABI ${name} của chain ${chainId}.`);
    return [name, items as Abi];
  })) as Record<ManifestAbiName, Abi>;
  return {chainId, fundingToken: address(manifest.fundingToken, `${chainId}.fundingToken`), registry: read.projectRegistry.address, coordinator: read.reviewCoordinator.address,
    staking: read.reviewerStaking.address, credential: read.credentialNFT.address, registryBlock: read.projectRegistry.block, coordinatorBlock: read.reviewCoordinator.block,
    credentialBlock: read.credentialNFT.block, initcodeHashes: Object.fromEntries(CONTRACT_KEYS.map(key => [key, read[key].hash])) as V2Deployment['initcodeHashes'], gitCommit: manifest.gitCommit, abi};
}

/** Validates the whole bundle. A malformed one throws: guessing an address is never an option. */
export function parseDeploymentBundle(raw: unknown): DeploymentBundle {
  const bundle = object(raw, 'gốc');
  if (bundle.schemaVersion !== 1) throw new Error('Deployment bundle: schemaVersion không được hỗ trợ.');
  return new Map(Object.entries(object(bundle.chains, 'chains')).map(([key, value]) => {
    const chainId = Number(key), chain = object(value, key);
    if (!Number.isSafeInteger(chainId) || chainId <= 0) throw new Error(`Deployment bundle: chain ID ${key} không hợp lệ.`);
    const v2 = chain.v2 === null || chain.v2 === undefined ? null : parseV2(chainId, chain.v2);
    const v1 = typeof chain.v1 === 'string' && chain.v1 ? chain.v1 : null;
    if (chain.current !== 'v1' && chain.current !== 'v2') throw new Error(`Deployment bundle: chain ${key} thiếu bản hiện hành.`);
    if (chain.current === 'v2' ? !v2 : !v1) throw new Error(`Deployment bundle: chain ${key} chọn ${chain.current} nhưng không có manifest đó.`);
    return [chainId, {current: chain.current, v1, v2}];
  }));
}

const BUNDLE = parseDeploymentBundle(rawBundle);
export function chainDeployments(chainId: number | null | undefined): ChainDeployments | undefined {return chainId ? BUNDLE.get(chainId) : undefined;}
export function v2Deployment(chainId: number | null | undefined): V2Deployment | null {return chainDeployments(chainId)?.v2 ?? null;}
/** A chain missing from the index (local Anvil) has no release of its own; its addresses come from the dev environment. */
export function currentRelease(chainId: number | null | undefined): Release {return chainDeployments(chainId)?.current ?? 'v1';}

type AbiItem = {type: string; name?: string; stateMutability?: string; anonymous?: boolean; inputs?: readonly AbiParam[]; outputs?: readonly AbiParam[]};
type AbiParam = {type: string; name?: string; indexed?: boolean; components?: readonly AbiParam[]};
const paramType = (param: AbiParam): string => param.type.startsWith('tuple') ? `(${(param.components ?? []).map(paramType).join(',')})${param.type.slice(5)}` : param.type;
const signature = (item: AbiItem) => `${item.type}:${item.name ?? ''}(${(item.inputs ?? []).map(paramType).join(',')})`;
// Struct members are read by name, so names inside returned tuples are part of the contract with the UI.
const outputShape = (param: AbiParam): string => param.components ? `(${param.components.map(item => `${outputShape(item)} ${item.name ?? ''}`).join(',')})${param.type.slice(5)}` : param.type;
const shape = (item: AbiItem) => item.type === 'function' ? (item.outputs ?? []).map(outputShape).join(',')
  : item.type === 'event' ? (item.inputs ?? []).map(input => `${input.indexed ? 'indexed ' : ''}${input.name ?? ''}`).join(',') : '';

/**
 * Entries of a typed ABI in this codebase that the deployed manifest ABI contradicts.
 * `absentAllowed` lists names that may be missing, e.g. errors a Registry only bubbles up from an escrow constructor.
 */
export function abiMismatches(typed: Abi, manifest: Abi, absentAllowed: (name: string, type: string) => boolean = () => false): string[] {
  const deployed = new Map((manifest as readonly AbiItem[]).map(item => [signature(item), item]));
  return (typed as readonly AbiItem[]).flatMap(item => {
    const match = deployed.get(signature(item));
    if (!match) return absentAllowed(item.name ?? '', item.type) ? [] : [`${signature(item)} không có trong ABI đã deploy`];
    return shape(match) === shape(item) ? [] : [`${signature(item)} khác kết quả trả về: ${shape(match)} thay vì ${shape(item)}`];
  });
}

/**
 * The deployed ABI from the manifest, typed as the ABI this code was written against. Entries the manifest
 * lacks (older releases, bubbled errors) are kept. deployments:check proves both agree wherever they overlap.
 */
export function manifestAbi<const T extends Abi>(chainId: number | null | undefined, name: ManifestAbiName, typed: T): T {
  const deployed = v2Deployment(chainId)?.abi[name];
  if (!deployed) return typed;
  const known = new Set((deployed as readonly AbiItem[]).map(signature));
  return [...deployed, ...(typed as readonly AbiItem[]).filter(item => !known.has(signature(item)))] as unknown as T;
}
