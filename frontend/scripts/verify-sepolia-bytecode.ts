import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createPublicClient, http, type Address, type Hex} from 'viem';
import {sepolia} from 'viem/chains';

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
const rpcUrl = process.env.SEPOLIA_RPC_URL?.trim();
if (!rpcUrl || !/^https?:\/\//.test(rpcUrl)) throw new Error('Set SEPOLIA_RPC_URL to a Sepolia HTTP RPC URL');
if (manifest.chainId !== sepolia.id) throw new Error('Manifest is not for Sepolia');
if (manifest.abiVersion !== 1) throw new Error('Unsupported deployment ABI version');

// A source change after deployment must not be silently described as verified deployment source.
execFileSync('git', [
  'diff', '--exit-code', manifest.gitCommit, '--',
  'contracts/src/MilestoneEscrow.sol', 'contracts/src/mocks/MockUSDC.sol', 'contracts/foundry.toml',
], {cwd: root, stdio: 'ignore'});

const client = createPublicClient({chain: sepolia, transport: http(rpcUrl, {timeout: 15_000, retryCount: 0})});
if (await client.getChainId() !== sepolia.id) throw new Error('RPC is not Sepolia');

function artifact(name: string): Artifact {
  return JSON.parse(readFileSync(resolve(root, `contracts/out/${name}.sol/${name}.json`), 'utf8')) as Artifact;
}

function expectedWord(value: string): string {
  if (/^0x[0-9a-fA-F]{40}$/.test(value)) return value.slice(2).toLowerCase().padStart(64, '0');
  if (!/^\d+$/.test(value)) throw new Error('Unexpected immutable constructor argument');
  return BigInt(value).toString(16).padStart(64, '0');
}

async function verify(name: 'MockUSDC' | 'MilestoneEscrow', deployment: Deployment, expectedImmutables: string[]) {
  const built = artifact(name);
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

const token = await verify('MockUSDC', manifest.contracts.mockUSDC, []);
const escrow = await verify('MilestoneEscrow', manifest.contracts.milestoneEscrow,
  manifest.contracts.milestoneEscrow.constructorArguments.slice(0, 7));
console.log(JSON.stringify({status: 'PASS', chainId: sepolia.id, sourceCommit: manifest.gitCommit, contracts: [token, escrow]}, null, 2));
