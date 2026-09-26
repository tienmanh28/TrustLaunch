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
  transaction?: {chainId?: string};
};

type BroadcastReceipt = {
  status?: string;
  blockNumber?: string;
  contractAddress?: string;
  transactionHash?: string;
};

type Broadcast = {
  transactions: BroadcastTransaction[];
  receipts: BroadcastReceipt[];
  chain?: number;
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
  const quantity = Number(BigInt(value));
  if (!Number.isSafeInteger(quantity) || quantity < 0) throw new Error('Invalid broadcast blockNumber');
  return quantity;
}

const network = argument('--network');
const chainId = Number(argument('--chain-id'));
if (!Number.isSafeInteger(chainId) || chainId <= 0) throw new Error('Invalid chain ID');
if (!/^[a-z0-9-]+$/.test(network)) throw new Error('Invalid network name');
const expectedChainId = {anvil: 31337, sepolia: 11155111}[network as 'anvil' | 'sepolia'];
if (!expectedChainId || chainId !== expectedChainId) {
  throw new Error('Network name and chain ID do not match a supported deployment target');
}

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
if (broadcast.chain !== chainId || !Array.isArray(broadcast.transactions) || !Array.isArray(broadcast.receipts)) {
  throw new Error('Broadcast chain or transaction data does not match the requested chain');
}

function deployment(contractName: 'MockUSDC' | 'MilestoneEscrow') {
  const transaction = broadcast.transactions.find(
    item => item.contractName === contractName && item.transactionType === 'CREATE',
  );
  if (!transaction?.contractAddress || !/^0x[0-9a-fA-F]{40}$/.test(transaction.contractAddress)) {
    throw new Error(`Missing or invalid ${contractName} deployment address`);
  }
  if (transaction.transaction?.chainId && BigInt(transaction.transaction.chainId) !== BigInt(chainId)) {
    throw new Error(`${contractName} transaction chain ID does not match broadcast`);
  }

  const transactionHash = transaction.hash ?? transaction.transactionHash;
  const receipt = broadcast.receipts.find(
    item => item.transactionHash?.toLowerCase() === transactionHash?.toLowerCase(),
  );
  if (!transactionHash || !/^0x[0-9a-fA-F]{64}$/.test(transactionHash) || !receipt) {
    throw new Error(`Missing ${contractName} deployment receipt`);
  }
  if (receipt.status !== '0x1' || receipt.contractAddress?.toLowerCase() !== transaction.contractAddress.toLowerCase()) {
    throw new Error(`${contractName} deployment receipt failed or has a mismatched address`);
  }

  return {
    address: transaction.contractAddress,
    transactionHash,
    blockNumber: parseQuantity(receipt.blockNumber),
    constructorArguments: transaction.arguments ?? [],
  };
}

const artifacts = ([
  ['MockUSDC', 'out/MockUSDC.sol/MockUSDC.json'],
  ['MilestoneEscrow', 'out/MilestoneEscrow.sol/MilestoneEscrow.json'],
] as const).map(([contractName, artifactPath]) => {
  const artifact = JSON.parse(readFileSync(resolve(contractsRoot, artifactPath), 'utf8')) as {abi: unknown[]};
  if (!Array.isArray(artifact.abi) || artifact.abi.length === 0) throw new Error(`Invalid ${contractName} ABI`);
  return {contractName, abi: artifact.abi};
});

const gitCommit = execFileSync('git', ['rev-parse', 'HEAD'], {
  cwd: repositoryRoot,
  encoding: 'utf8',
}).trim();
const token = deployment('MockUSDC');
const escrow = deployment('MilestoneEscrow');
if (String(escrow.constructorArguments[0]).toLowerCase() !== token.address.toLowerCase()) {
  throw new Error('Escrow constructor funding token does not match deployed MockUSDC');
}
const manifest = {
  schemaVersion: 1,
  abiVersion: 1,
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

const outputDirectory = resolve(contractsRoot, 'deployments', network);
const abiDirectory = resolve(outputDirectory, 'abi');
mkdirSync(abiDirectory, {recursive: true});
for (const {contractName, abi} of artifacts) {
  writeFileSync(resolve(abiDirectory, `${contractName}.json`), `${JSON.stringify(abi, null, 2)}\n`);
}
writeFileSync(resolve(outputDirectory, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`Wrote deployment artifacts to ${outputDirectory}`);
