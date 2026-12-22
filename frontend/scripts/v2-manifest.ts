/** v2 manifest and chain index. Written from verified receipts only; v1 files are never touched. */
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
import {getAddress, keccak256, type Address, type Hex} from 'viem';
import type {Artifacts, ChainConfig, ContractName} from '../src/preflight/v2Deploy';
import type {Session} from '../src/preflight/v2Queue';
import {json, readJson, writeAtomic} from './v2-common';

export type ManifestContract = {address: Address; createdBy: Address; transactionHash: Hex; blockNumber: number; blockHash: Hex; constructorArguments: string[]; initcodeKeccak256: Hex};
export type Manifest = {schemaVersion: 2; protocolVersion: 'v2'; network: string; chainId: number; gitCommit: string; generatedAt: string; deployer: Address; fundingToken: Address;
  transactions: {core: {hash: Hex; nonce: number}; credentialNFT: {hash: Hex; nonce: number}};
  contracts: Record<'v2CoreDeployment' | 'projectRegistry' | 'reviewCoordinator' | 'reviewerStaking' | 'credentialNFT', ManifestContract>};
export const CONTRACT_KEYS: [keyof Manifest['contracts'], ContractName][] = [['v2CoreDeployment', 'V2CoreDeployment'], ['projectRegistry', 'ProjectRegistry'], ['reviewCoordinator', 'ReviewCoordinator'],
  ['reviewerStaking', 'ReviewerStaking'], ['credentialNFT', 'CredentialNFT']];

export function buildManifest(s: Session, chain: ChainConfig, artifacts: Artifacts): Manifest {
  const step = (id: string) => {
    const r = s.steps.find(x => x.id === id);
    if (r?.status !== 'CONFIRMED' || !r.receipt || !r.hash) throw Error(`Bước ${id} chưa có receipt đã xác nhận`);
    return {hash: r.hash, nonce: Number(BigInt(r.armed!.tx.nonce)), blockNumber: r.receipt.blockNumber, blockHash: r.receipt.blockHash};
  };
  const core = step('deploy-core'), nft = step('deploy-nft'), v = s.values, deployer = getAddress(chain.roles.deployer.address), token = getAddress(chain.fundingToken);
  const entry = (name: ContractName, address: string, createdBy: string, tx: typeof core, constructorArguments: string[]): ManifestContract =>
    ({address: getAddress(address), createdBy: getAddress(createdBy), transactionHash: tx.hash, blockNumber: tx.blockNumber, blockHash: tx.blockHash, constructorArguments, initcodeKeccak256: keccak256(artifacts[name].bytecode)});
  return {schemaVersion: 2, protocolVersion: 'v2', network: chain.name.toLowerCase(), chainId: s.chainId, gitCommit: s.gitCommit, generatedAt: new Date().toISOString(), deployer, fundingToken: token,
    transactions: {core: {hash: core.hash, nonce: core.nonce}, credentialNFT: {hash: nft.hash, nonce: nft.nonce}},
    contracts: {
      v2CoreDeployment: entry('V2CoreDeployment', v.helper!, deployer, core, [token]),
      projectRegistry: entry('ProjectRegistry', v.registry!, v.helper!, core, [token]),
      reviewCoordinator: entry('ReviewCoordinator', v.coordinator!, v.helper!, core, [getAddress(v.registry!)]),
      reviewerStaking: entry('ReviewerStaking', v.staking!, v.coordinator!, core, [token, getAddress(v.coordinator!)]),
      credentialNFT: entry('CredentialNFT', v.nft!, deployer, nft, [getAddress(v.coordinator!)]),
    }};
}

/** <out>/<chainId>/v2.json, <out>/<chainId>/abi/*.json and <out>/index.json. Refuses to replace a manifest of a different deployment. */
export function writeManifest(out: string, manifest: Manifest, chain: ChainConfig, artifacts: Artifacts) {
  const dir = resolve(out, String(manifest.chainId)), path = resolve(dir, 'v2.json'), indexPath = resolve(out, 'index.json');
  if (existsSync(path)) {
    const old = readJson<Manifest>(path);
    if (json(old.contracts) !== json(manifest.contracts)) throw Error(`${path} thuộc một lần deploy khác; không ghi đè`);
  } else writeAtomic(path, `${json(manifest)}\n`);
  for (const name of ['V2CoreDeployment', 'ProjectRegistry', 'ReviewCoordinator', 'ReviewerStaking', 'CredentialNFT', 'MilestoneEscrow'] as const) writeAtomic(resolve(dir, `abi/${name}.json`), `${json(artifacts[name].abi)}\n`);
  const index = existsSync(indexPath) ? readJson(indexPath) : {schemaVersion: 1, chains: {}};
  index.chains[manifest.chainId] = {v1: chain.v1Manifest ?? null, v2: `${manifest.chainId}/v2.json`, current: 'v2'};
  writeAtomic(indexPath, `${json(index)}\n`);
  return path;
}
