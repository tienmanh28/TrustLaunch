import {decodeEventLog, getAddress, isAddress, keccak256, zeroAddress, type Abi, type Address, type Hex, type Log} from 'viem';
import {governanceContracts} from './bindings';

export type Kind = keyof typeof governanceContracts;
export type Deployment = {address: Address; kind: Kind};
export type Manifest = {readonly chainId: 31337;readonly deploymentBlock: string;readonly votingAsset: Address;readonly contracts: readonly Deployment[]};
export type Block = {number: bigint; hash: Hex; parentHash: Hex; timestamp: bigint};
export type GovLog = Pick<Log, 'address'|'blockNumber'|'blockHash'|'transactionHash'|'transactionIndex'|'logIndex'|'topics'|'data'|'removed'>;
export const json = (value: unknown): string => JSON.stringify(value, (_, v) => typeof v === 'bigint' ? v.toString() : v);
export const hash = (x: unknown): x is Hex => typeof x === 'string' && /^0x[0-9a-fA-F]{64}$/.test(x);
export function uint(value: unknown): string {
  if (typeof value !== 'bigint' && typeof value !== 'string') throw new Error('Unsigned integer required');
  const s = String(value);
  if (!/^(0|[1-9][0-9]*)$/.test(s) || BigInt(s) >= 1n << 256n) throw new Error('Invalid uint256');
  return s;
}
export const blockKey = (n: bigint) => uint(n).padStart(78, '0');
export function validateManifest(input: Manifest): Manifest {
  if (input.chainId !== 31337 || !isAddress(input.votingAsset) || input.votingAsset === zeroAddress) throw new Error('Local manifest required');
  uint(input.deploymentBlock);
  const contracts = input.contracts.map(x => {
    if (!Object.hasOwn(governanceContracts, x.kind) || !isAddress(x.address) || x.address === zeroAddress) throw new Error('Invalid deployment');
    return {kind: x.kind, address: getAddress(x.address)};
  });
  if (new Set(contracts.map(x => x.address.toLowerCase())).size !== contracts.length || !contracts.some(x => x.kind.endsWith('Governor')))
    throw new Error('Duplicate/missing Governor');
  const timed = contracts.some(x => x.kind === 'TimelockedProtocolGovernor');
  if (contracts.filter(x => x.kind === 'TimelockController').length !== (timed ? 1 : 0)
    || contracts.filter(x => x.kind === 'SandboxGovernanceConfig').length !== (timed ? 1 : 0)) throw new Error('Invalid sandbox bindings');
  return Object.freeze({chainId: 31337 as const, deploymentBlock: input.deploymentBlock, votingAsset: getAddress(input.votingAsset),
    contracts: Object.freeze(contracts.sort((a,b) => a.address.toLowerCase().localeCompare(b.address.toLowerCase())).map(x=>Object.freeze(x)))});
}
export function verifyCode(code: Hex | undefined, kind: Kind) {
  const p = governanceContracts[kind].profile;
  if (!code || code.length !== 2 + p.bytes * 2) throw new Error('Runtime mismatch');
  let normalized = code.slice(2);
  for (const group of p.groups) {
    const first = group[0], word = code.slice(2+first.start*2,2+(first.start+first.length)*2);
    if (group.some(r => code.slice(2+r.start*2,2+(r.start+r.length)*2) !== word)) throw new Error('Inconsistent immutables');
    for (const r of group) normalized = normalized.slice(0,r.start*2)+'0'.repeat(r.length*2)+normalized.slice((r.start+r.length)*2);
  }
  if (keccak256(`0x${normalized}`) !== p.hash) throw new Error('Runtime mismatch');
}
export function decodeLog(manifest: Manifest, log: GovLog) {
  const contract = manifest.contracts.find(x => x.address.toLowerCase() === log.address.toLowerCase());
  if (!contract || log.removed || typeof log.blockNumber !== 'bigint' || log.blockNumber < BigInt(manifest.deploymentBlock)
    || !hash(log.blockHash) || !hash(log.transactionHash) || !Number.isSafeInteger(log.transactionIndex) || log.transactionIndex! < 0
    || !Number.isSafeInteger(log.logIndex) || log.logIndex! < 0) throw new Error('Invalid/foreign/unmined log');
  const event = decodeEventLog({abi: governanceContracts[contract.kind].abi as Abi, topics: log.topics, data: log.data, strict: true});
  const args = event.args as unknown as Record<string, unknown>;
  return {contract, eventName: event.eventName!, args, proposalId: args.proposalId === undefined ? null : uint(args.proposalId),
    operationId: args.id === undefined ? null : hash(args.id) ? args.id : (() => {throw new Error('Invalid operation id');})()};
}
