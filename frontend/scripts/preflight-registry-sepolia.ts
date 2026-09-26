import {existsSync, readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createPublicClient, encodeDeployData, getAddress, http, parseAbi, type Address, type Hex} from 'viem';
import {sepolia} from 'viem/chains';

const index = process.argv.indexOf('--rpc-url');
const rpcUrl = process.argv[index + 1];
if (index < 0 || !rpcUrl || !/^https?:\/\//.test(rpcUrl)) throw new Error('Provide --rpc-url <Sepolia HTTP RPC>');
const root = resolve(import.meta.dirname, '../..');
const manifest = JSON.parse(readFileSync(resolve(root, 'contracts/deployments/sepolia/manifest.json'), 'utf8')) as {
  chainId: number;
  contracts: {mockUSDC: {address: Address; transactionHash: Hex; blockNumber: number};
    milestoneEscrow: {address: Address; transactionHash: Hex; blockNumber: number}};
};
if (manifest.chainId !== sepolia.id) throw new Error('Phase 1 manifest is not Sepolia');
if (existsSync(resolve(root, 'contracts/deployments/sepolia/registry-manifest.json'))) {
  throw new Error('Registry manifest already exists; verify that deployment before preparing another');
}
const client = createPublicClient({chain: sepolia, transport: http(rpcUrl, {timeout: 15_000, retryCount: 0})});
if (await client.getChainId() !== sepolia.id) throw new Error('RPC chain is not Sepolia');
const token = getAddress(manifest.contracts.mockUSDC.address);
const escrow = getAddress(manifest.contracts.milestoneEscrow.address);
const [tokenReceipt, escrowReceipt, tokenCode, escrowCode, decimals, escrowToken, head] = await Promise.all([
  client.getTransactionReceipt({hash: manifest.contracts.mockUSDC.transactionHash}),
  client.getTransactionReceipt({hash: manifest.contracts.milestoneEscrow.transactionHash}),
  client.getCode({address: token}),
  client.getCode({address: escrow}),
  client.readContract({address: token, abi: parseAbi(['function decimals() view returns (uint8)']), functionName: 'decimals'}),
  client.readContract({address: escrow, abi: parseAbi(['function fundingToken() view returns (address)']), functionName: 'fundingToken'}),
  client.getBlockNumber(),
]);
if (tokenReceipt.status !== 'success' || escrowReceipt.status !== 'success'
  || tokenReceipt.contractAddress?.toLowerCase() !== token.toLowerCase()
  || escrowReceipt.contractAddress?.toLowerCase() !== escrow.toLowerCase()
  || tokenReceipt.blockNumber !== BigInt(manifest.contracts.mockUSDC.blockNumber)
  || escrowReceipt.blockNumber !== BigInt(manifest.contracts.milestoneEscrow.blockNumber)
  || tokenReceipt.from.toLowerCase() !== escrowReceipt.from.toLowerCase()) {
  throw new Error('Phase 1 live deployment receipts differ from manifest or deployers differ');
}
if (!tokenCode || !escrowCode || decimals !== 6 || escrowToken.toLowerCase() !== token.toLowerCase()) {
  throw new Error('Phase 1 token/escrow code, decimals or funding-token relation differs');
}
const deployer = getAddress(tokenReceipt.from);
const artifact = JSON.parse(readFileSync(resolve(root, 'contracts/out/ProjectRegistry.sol/ProjectRegistry.json'), 'utf8')) as {
  abi: unknown[]; bytecode: {object: Hex};
};
const data = encodeDeployData({abi: artifact.abi, bytecode: artifact.bytecode.object, args: [token]});
const [balance, gasEstimate, gasPrice] = await Promise.all([
  client.getBalance({address: deployer}),
  client.estimateGas({account: deployer, data}),
  client.getGasPrice(),
]);
// Conservative planning margin; final wallet/Foundry quote must still be checked immediately before signing.
const plannedGasLimit = (gasEstimate * 130n + 99n) / 100n;
const plannedGasPrice = gasPrice * 2n;
const plannedMaxCost = plannedGasLimit * plannedGasPrice;
if (balance < plannedMaxCost) throw new Error('Phase 1 deployer balance is below conservative Registry deployment gas estimate');
console.log(JSON.stringify({status: 'READY_READ_ONLY', chainId: sepolia.id, snapshotBlock: head.toString(),
  deployer, fundingToken: token, phase1Escrow: escrow, tokenDecimals: decimals,
  balanceWei: balance.toString(), gasEstimate: gasEstimate.toString(),
  gasPriceWei: gasPrice.toString(), plannedGasLimit: plannedGasLimit.toString(),
  plannedMaxCostWei: plannedMaxCost.toString(), transactionValueWei: '0',
  note: 'No transaction broadcast. Recheck RPC, account and wallet gas quote before signing.'}));
