/** Do the contracts on Sepolia come from the source this repository records for them? Read-only.
 *   phase1  the two contracts of sepolia/manifest.json, compiled from the commit in that manifest
 *   v1      the seven contracts of verify-v1.json, compiled from the tag v1-sepolia-final
 *   v2      the working tree must build exactly the reviewed bytecode (v2-bytecode.json); once <chainId>/v2.json exists,
 *           the deployed code must equal that build byte for byte, immutables included, on both RPCs
 * Old releases are compiled from their own commit, never from the working tree, because v2 changed MilestoneEscrow.sol.
 *   bun run check:sepolia-bytecode        (SEPOLIA_RPC_URL replaces the first RPC of chains.json) */
import {existsSync, readFileSync, rmSync} from 'node:fs';
import {resolve} from 'node:path';
import {createPublicClient, http, type Address, type Hex} from 'viem';
import {sepolia} from 'viem/chains';
import {DEPLOYMENTS, httpRpc, loadArtifacts, loadChain, readJson, requirePins} from './v2-common';
import {verifyDeployment} from './v2-verify-deployment';
import {buildAt, prepare, type Target} from './v2-verify-source';

type Reference = {start: number; length: number};
type Artifact = {
  abi: unknown[];
  deployedBytecode: {object: Hex; immutableReferences?: Record<string, Reference[]>};
};
type Deployment = {
  address: Address;
  transactionHash: Hex;
  blockNumber: number;
  constructorArguments: string[];
};

const root = resolve(import.meta.dirname, '../..');
const manifest = JSON.parse(readFileSync(resolve(root, 'contracts/deployments/sepolia/manifest.json'), 'utf8')) as {
  chainId: number;
  abiVersion: number;
  gitCommit: string;
  contracts: {mockUSDC: Deployment; milestoneEscrow: Deployment};
};
const {chain, chainId} = loadChain(String(sepolia.id));
const rpcUrl = process.env.SEPOLIA_RPC_URL?.trim() || chain.rpcs[0];
if (!/^https?:\/\//.test(rpcUrl)) throw new Error('Set SEPOLIA_RPC_URL to a Sepolia HTTP RPC URL');
if (manifest.chainId !== sepolia.id) throw new Error('Manifest is not for Sepolia');
if (manifest.abiVersion !== 1) throw new Error('Unsupported deployment ABI version');

const client = createPublicClient({chain: sepolia, transport: http(rpcUrl, {timeout: 15_000, retryCount: 0})});
if (await client.getChainId() !== sepolia.id) throw new Error('RPC is not Sepolia');

function artifact(contracts: string, name: string): Artifact {
  return JSON.parse(readFileSync(resolve(contracts, `out/${name}.sol/${name}.json`), 'utf8')) as Artifact;
}

function expectedWord(value: string): string {
  if (/^0x[0-9a-fA-F]{40}$/.test(value)) return value.slice(2).toLowerCase().padStart(64, '0');
  if (!/^\d+$/.test(value)) throw new Error('Unexpected immutable constructor argument');
  return BigInt(value).toString(16).padStart(64, '0');
}

async function verify(contracts: string, name: 'MockUSDC' | 'MilestoneEscrow', deployment: Deployment, expectedImmutables: string[]) {
  const built = artifact(contracts, name);
  const exportedAbi = JSON.parse(readFileSync(resolve(root, `contracts/deployments/sepolia/abi/${name}.json`), 'utf8')) as unknown[];
  if (JSON.stringify(exportedAbi) !== JSON.stringify(built.abi)) throw new Error(`${name}: exported ABI differs from artifact`);

  const [code, receipt] = await Promise.all([
    client.getCode({address: deployment.address}),
    client.getTransactionReceipt({hash: deployment.transactionHash}),
  ]);
  if (receipt.status !== 'success' || receipt.blockNumber !== BigInt(deployment.blockNumber)
    || receipt.contractAddress?.toLowerCase() !== deployment.address.toLowerCase()) {
    throw new Error(`${name}: deployment receipt differs from manifest`);
  }
  if (!code) throw new Error(`${name}: no deployed bytecode`);

  const actual = code.slice(2).toLowerCase();
  const compiled = built.deployedBytecode.object.slice(2).toLowerCase();
  if (actual.length !== compiled.length) throw new Error(`${name}: runtime bytecode length differs`);

  const masked = new Set<number>();
  const observedImmutables: string[] = [];
  for (const references of Object.values(built.deployedBytecode.immutableReferences ?? {})) {
    let groupValue: string | undefined;
    for (const {start, length} of references) {
      if (length !== 32) throw new Error(`${name}: unexpected immutable width`);
      const value = actual.slice(start * 2, (start + length) * 2);
      if (groupValue !== undefined && value !== groupValue) throw new Error(`${name}: inconsistent immutable references`);
      groupValue = value;
      for (let offset = start * 2; offset < (start + length) * 2; offset++) {
        if (masked.has(offset)) throw new Error(`${name}: overlapping immutable references`);
        masked.add(offset);
      }
    }
    if (groupValue) observedImmutables.push(groupValue);
  }
  if (observedImmutables.sort().join(',') !== expectedImmutables.map(expectedWord).sort().join(',')) {
    throw new Error(`${name}: immutable values differ from manifest constructor arguments`);
  }
  for (let index = 0; index < actual.length; index++) {
    if (!masked.has(index) && actual[index] !== compiled[index]) {
      throw new Error(`${name}: runtime bytecode mismatch outside immutable at byte ${Math.floor(index / 2)}`);
    }
  }
  return {name, address: deployment.address, runtimeBytes: actual.length / 2, immutableSlots: observedImmutables.length};
}

async function phase1() {
  const {temporary, root: contracts} = buildAt(manifest.gitCommit, ['src/mocks/MockUSDC.sol', 'src/MilestoneEscrow.sol']);
  try {
    return {sourceCommit: manifest.gitCommit, contracts: [await verify(contracts, 'MockUSDC', manifest.contracts.mockUSDC, []),
      await verify(contracts, 'MilestoneEscrow', manifest.contracts.milestoneEscrow, manifest.contracts.milestoneEscrow.constructorArguments.slice(0, 7))]};
  } finally {rmSync(temporary, {recursive: true, force: true});}
}
const rpcs = [rpcUrl, chain.rpcs.find(url => url !== rpcUrl)!].map(url => httpRpc(url));
async function v1() {
  const list = readJson<{sourceTag: string; chains: Record<string, Target[]>}>(resolve(DEPLOYMENTS, 'verify-v1.json')), targets = list.chains[chainId];
  const {temporary, root: contracts} = buildAt(list.sourceTag, targets.map(t => t.source));
  try {
    const rows = [];
    for (const t of targets) {
      const {runtimeMatch, creationMatch} = await prepare(contracts, t, rpcs);
      if (runtimeMatch !== true || creationMatch !== true) throw new Error(`v1 ${t.name}: runtime match ${runtimeMatch}, creation match ${creationMatch}`);
      rows.push({name: t.name, address: t.address, runtimeMatch, creationMatch});
    }
    return {sourceTag: list.sourceTag, contracts: rows};
  } finally {rmSync(temporary, {recursive: true, force: true});}
}
async function v2() {
  const artifacts = loadArtifacts(); requirePins(artifacts);
  const recorded = readJson(resolve(DEPLOYMENTS, 'index.json')).chains[chainId].v2 as string | null, path = resolve(DEPLOYMENTS, recorded ?? `${chainId}/v2.json`);
  if (!recorded) {
    if (existsSync(path)) throw new Error(`v2: ${path} exists but index.json does not name it`);
    return {build: 'matches v2-bytecode.json', deployed: false};
  }
  // Anyone may create projects after deployment, so they are allowed here; each one must still prove its enrollment binding.
  const report = await verifyDeployment({chainId, chain, artifacts, manifest: readJson(path), rpcs, allowProjects: true});
  if (report.status !== 'OK') throw new Error(`v2: ${report.detail}`);
  return {build: 'matches v2-bytecode.json', deployed: true, block: report.block, detail: report.detail};
}
const names = ['phase1', 'v1', 'v2'], results = await Promise.allSettled([phase1(), v1(), v2()]);
const failed = results.some(r => r.status === 'rejected');
console.log(JSON.stringify({status: failed ? 'FAIL' : 'PASS', chainId, ...Object.fromEntries(results.map((r, i) => [names[i], r.status === 'fulfilled' ? r.value : {error: String(r.reason?.message ?? r.reason)}]))}, null, 2));
if (failed) process.exitCode = 1;
