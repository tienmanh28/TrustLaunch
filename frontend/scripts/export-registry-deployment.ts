import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createPublicClient, getAddress, http, isAddress, pad, toEventSelector, toFunctionSelector, type Address, type Hex} from 'viem';
import {chainForId} from '../src/blockchain/config';
import {projectRegistryAbi} from '../src/blockchain/registry';

function arg(name: string): string {
  const index = process.argv.indexOf(name);
  const value = process.argv[index + 1];
  if (index < 0 || !value || value.startsWith('--')) throw new Error(`Missing ${name}`);
  return value;
}

const network = arg('--network');
const chainId = Number(arg('--chain-id'));
const rpcUrl = arg('--rpc-url');
if (!((network === 'anvil' && chainId === 31337) || (network === 'sepolia' && chainId === 11155111))) {
  throw new Error('Network and chain ID differ');
}
if (!/^https?:\/\//.test(rpcUrl)) throw new Error('Invalid RPC URL');
const root = resolve(import.meta.dirname, '../..');
const contracts = resolve(root, 'contracts');
const phase1 = JSON.parse(readFileSync(resolve(contracts, 'deployments/sepolia/manifest.json'), 'utf8')) as {
  chainId: number; contracts: {mockUSDC: {address: string; transactionHash: Hex}};
};
const tokenInput = network === 'sepolia' ? phase1.contracts.mockUSDC.address : arg('--funding-token');
if (network === 'sepolia' && phase1.chainId !== chainId) throw new Error('Phase 1 manifest chain differs');
if (!isAddress(tokenInput)) throw new Error('Invalid funding token address');
const token = getAddress(tokenInput);
const broadcastPath = resolve(contracts, `broadcast/DeployProjectRegistry.s.sol/${chainId}/run-latest.json`);
const broadcast = JSON.parse(readFileSync(broadcastPath, 'utf8')) as {
  chain?: number;
  transactions?: Array<{hash?: Hex; contractName?: string; transactionType?: string; contractAddress?: Address; arguments?: unknown[]}>;
  receipts?: Array<{transactionHash?: Hex; status?: string; contractAddress?: Address; blockNumber?: string}>;
};
if (broadcast.chain !== chainId || broadcast.transactions?.length !== 1 || broadcast.receipts?.length !== 1) {
  throw new Error('Expected exactly one Registry deployment transaction and receipt on target chain');
}
const transaction = broadcast.transactions[0];
const savedReceipt = broadcast.receipts[0];
if (transaction.contractName !== 'ProjectRegistry' || transaction.transactionType !== 'CREATE'
  || !transaction.contractAddress || !isAddress(transaction.contractAddress)
  || !transaction.hash || !/^0x[0-9a-fA-F]{64}$/.test(transaction.hash)
  || savedReceipt.transactionHash?.toLowerCase() !== transaction.hash.toLowerCase()
  || savedReceipt.contractAddress?.toLowerCase() !== transaction.contractAddress.toLowerCase()
  || savedReceipt.status !== '0x1'
  || String(transaction.arguments?.[0]).toLowerCase() !== token.toLowerCase()) {
  throw new Error('Broadcast Registry address, receipt or constructor token differs');
}

const client = createPublicClient({chain: chainForId(chainId), transport: http(rpcUrl, {timeout: 15_000, retryCount: 0})});
if (await client.getChainId() !== chainId) throw new Error('RPC chain differs');
const address = getAddress(transaction.contractAddress);
const receipt = await client.getTransactionReceipt({hash: transaction.hash});
if (receipt.status !== 'success' || receipt.contractAddress?.toLowerCase() !== address.toLowerCase()
  || receipt.blockNumber !== BigInt(savedReceipt.blockNumber ?? '-1')) throw new Error('Live receipt differs from broadcast');
if (network === 'sepolia') {
  const phase1Receipt = await client.getTransactionReceipt({hash: phase1.contracts.mockUSDC.transactionHash});
  if (phase1Receipt.status !== 'success'
    || phase1Receipt.contractAddress?.toLowerCase() !== token.toLowerCase()
    || receipt.from.toLowerCase() !== phase1Receipt.from.toLowerCase()) {
    throw new Error('Registry deployer differs from verified Phase 1 token deployer');
  }
}
const [code, liveToken, count] = await Promise.all([
  client.getCode({address}),
  client.readContract({address, abi: projectRegistryAbi, functionName: 'fundingToken'}),
  client.readContract({address, abi: projectRegistryAbi, functionName: 'projectCount'}),
]);
if (!code || liveToken.toLowerCase() !== token.toLowerCase()) {
  throw new Error('Registry code or funding token differs');
}
const artifact = JSON.parse(readFileSync(resolve(contracts, 'out/ProjectRegistry.sol/ProjectRegistry.json'), 'utf8')) as {
  abi: unknown[];
  deployedBytecode: {object: Hex; immutableReferences?: Record<string, Array<{start: number; length: number}>>};
};
type AbiPart = {type: string; indexed?: boolean; components?: readonly AbiPart[]};
type AbiItem = {type: string; name?: string; outputs?: readonly AbiPart[];
  inputs?: readonly AbiPart[]; stateMutability?: string};
const selector = (item: AbiItem) => item.type === 'event' ? toEventSelector(item as never) : toFunctionSelector(item as never);
const layout = (parts: readonly AbiPart[] | undefined): string =>
  JSON.stringify(parts?.map(part => ({type: part.type, indexed: part.indexed === true,
    components: part.components ? layout(part.components) : undefined})) ?? []);
for (const used of projectRegistryAbi as readonly AbiItem[]) {
  if (!['function', 'event', 'error'].includes(used.type)) continue;
  const built = (artifact.abi as AbiItem[]).find(item => item.type === used.type && selector(item) === selector(used));
  if (!built || (used.type === 'function' && (built.stateMutability !== used.stateMutability
    || layout(built.outputs) !== layout(used.outputs)))
    || (used.type === 'event' && layout(built.inputs) !== layout(used.inputs))) {
    throw new Error(`Frontend Registry ABI differs from compiled artifact at ${used.name}`);
  }
}
const actual = code.slice(2).toLowerCase();
const compiled = artifact.deployedBytecode.object.slice(2).toLowerCase();
if (actual.length !== compiled.length) throw new Error('Registry runtime bytecode length differs');
const masked = new Set<number>();
const tokenWord = pad(token, {size: 32}).slice(2).toLowerCase();
const refs = Object.values(artifact.deployedBytecode.immutableReferences ?? {}).flat();
if (refs.length === 0) throw new Error('Registry token immutable reference missing');
for (const {start, length} of refs) {
  if (length !== 32 || actual.slice(start * 2, (start + length) * 2) !== tokenWord) {
    throw new Error('Registry token immutable differs');
  }
  for (let offset = start * 2; offset < (start + length) * 2; offset++) masked.add(offset);
}
for (let index = 0; index < actual.length; index++) {
  if (!masked.has(index) && actual[index] !== compiled[index]) {
    throw new Error(`Registry runtime bytecode differs at byte ${Math.floor(index / 2)}`);
  }
}

const outputDirectory = resolve(contracts, `deployments/${network}`);
const manifestPath = resolve(outputDirectory, 'registry-manifest.json');
if (existsSync(manifestPath)) {
  const old = JSON.parse(readFileSync(manifestPath, 'utf8')) as {registry?: {address?: string; transactionHash?: string}};
  if (old.registry?.address?.toLowerCase() !== address.toLowerCase()
    || old.registry.transactionHash?.toLowerCase() !== transaction.hash.toLowerCase()) {
    throw new Error('Existing Registry manifest points to a different deployment; refusing overwrite');
  }
}
const gitCommit = execFileSync('git', ['rev-parse', 'HEAD'], {cwd: root, encoding: 'utf8'}).trim();
if (network === 'sepolia' && execFileSync('git', ['status', '--porcelain', '--', 'contracts/src',
  'contracts/script/DeployProjectRegistry.s.sol'], {cwd: root, encoding: 'utf8'}).trim()) {
  throw new Error('Contract or deployment script has uncommitted changes; source commit would be misleading');
}
const manifest = {
  schemaVersion: 1, abiVersion: 1, network, chainId, gitCommit,
  deploymentScript: 'DeployProjectRegistry.s.sol', generatedAt: new Date().toISOString(),
  fundingToken: token,
  registry: {address, transactionHash: transaction.hash, blockNumber: Number(receipt.blockNumber), constructorArguments: [token]},
};
mkdirSync(resolve(outputDirectory, 'abi'), {recursive: true});
writeFileSync(resolve(outputDirectory, 'abi/ProjectRegistry.json'), `${JSON.stringify(artifact.abi, null, 2)}\n`);
writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(JSON.stringify({status: 'PASS', network, chainId, registry: address, fundingToken: token,
  transactionHash: transaction.hash, blockNumber: Number(receipt.blockNumber), runtimeBytes: actual.length / 2,
  projectCount: Number(count), manifestPath}));
