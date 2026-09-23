import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

type BroadcastTransaction = {
  hash?: string;
  transactionHash?: string;
  contractAddress?: string;
  contractName?: string;
  transactionType?: string;
  arguments?: unknown[];
};

type BroadcastReceipt = {
  blockNumber?: string;
  contractAddress?: string;
  transactionHash?: string;
};

type Broadcast = {
  transactions: BroadcastTransaction[];
  receipts: BroadcastReceipt[];
  timestamp?: number;
};

function argument(name: string): string {
  const index = process.argv.indexOf(name);
  const value = process.argv[index + 1];
  if (index === -1 || !value || value.startsWith('--')) {
    throw new Error(`Missing required argument ${name}`);
  }
  return value;
}

function parseQuantity(value: string | undefined): number {
  if (!value) throw new Error('Broadcast receipt is missing blockNumber');
  return Number(BigInt(value));
}

const network = argument('--network');
const chainId = Number(argument('--chain-id'));
if (!Number.isSafeInteger(chainId) || chainId <= 0) throw new Error('Invalid chain ID');
if (!/^[a-z0-9-]+$/.test(network)) throw new Error('Invalid network name');

const contractsRoot = resolve(import.meta.dirname, '..');
const repositoryRoot = resolve(contractsRoot, '..');
const broadcastPath = resolve(
  contractsRoot,
  'broadcast',
  'DeployTrustLaunch.s.sol',
  String(chainId),
  'run-latest.json',
);
const broadcast = JSON.parse(readFileSync(broadcastPath, 'utf8')) as Broadcast;

function deployment(contractName: 'MockUSDC' | 'MilestoneEscrow') {
  const transaction = broadcast.transactions.find(
    item => item.contractName === contractName && item.transactionType === 'CREATE',
  );
  if (!transaction?.contractAddress) throw new Error(`Missing ${contractName} deployment transaction`);

  const transactionHash = transaction.hash ?? transaction.transactionHash;
  const receipt = broadcast.receipts.find(
    item =>
      item.contractAddress?.toLowerCase() === transaction.contractAddress?.toLowerCase()
      || (transactionHash && item.transactionHash === transactionHash),
  );
  if (!transactionHash || !receipt) throw new Error(`Missing ${contractName} deployment receipt`);

  return {
    address: transaction.contractAddress,
    transactionHash,
    blockNumber: parseQuantity(receipt.blockNumber),
    constructorArguments: transaction.arguments ?? [],
  };
}

const outputDirectory = resolve(contractsRoot, 'deployments', network);
const abiDirectory = resolve(outputDirectory, 'abi');
mkdirSync(abiDirectory, {recursive: true});

for (const [contractName, artifactPath] of [
  ['MockUSDC', 'out/MockUSDC.sol/MockUSDC.json'],
  ['MilestoneEscrow', 'out/MilestoneEscrow.sol/MilestoneEscrow.json'],
] as const) {
  const artifact = JSON.parse(readFileSync(resolve(contractsRoot, artifactPath), 'utf8')) as {abi: unknown[]};
  writeFileSync(resolve(abiDirectory, `${contractName}.json`), `${JSON.stringify(artifact.abi, null, 2)}\n`);
}

const gitCommit = execFileSync('git', ['rev-parse', 'HEAD'], {
  cwd: repositoryRoot,
  encoding: 'utf8',
}).trim();
const token = deployment('MockUSDC');
const escrow = deployment('MilestoneEscrow');
const manifest = {
  schemaVersion: 1,
  network,
  chainId,
  gitCommit,
  deploymentScript: 'DeployTrustLaunch.s.sol',
  generatedAt: new Date().toISOString(),
  contracts: {
    mockUSDC: token,
    milestoneEscrow: escrow,
  },
};

writeFileSync(resolve(outputDirectory, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote deployment artifacts to ${outputDirectory}`);
