import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import process from 'node:process';
import {createPublicClient, createWalletClient, http, type Abi, type Address, type Hex} from 'viem';
import {foundry} from 'viem/chains';

type Artifact = {abi: Abi; bytecode: {object: Hex}};
const rpcUrl = process.env.ANVIL_RPC_URL?.trim() || 'http://127.0.0.1:18545';
const contractsRoot = resolve(import.meta.dirname, '../../contracts');
const publicClient = createPublicClient({chain: foundry, transport: http(rpcUrl)});
const walletClient = createWalletClient({chain: foundry, transport: http(rpcUrl)});

function artifact(name: string): Artifact {
  const value = JSON.parse(readFileSync(resolve(contractsRoot, 'out', `${name}.sol`, `${name}.json`), 'utf8')) as Artifact;
  assert.ok(Array.isArray(value.abi) && /^0x[0-9a-f]+$/i.test(value.bytecode?.object ?? ''), `Invalid ${name} artifact; run forge build`);
  return value;
}

async function deploy(name: string, args: readonly unknown[], account: Address): Promise<{address: Address; block: bigint}> {
  const selected = artifact(name);
  const hash = await walletClient.deployContract({account, abi: selected.abi, bytecode: selected.bytecode.object, args} as never);
  const receipt = await publicClient.waitForTransactionReceipt({hash, timeout: 60_000});
  assert.equal(receipt.status, 'success', `${name} deployment reverted: ${hash}`);
  assert.ok(receipt.contractAddress, `${name} deployment has no address`);
  const code = await publicClient.getCode({address: receipt.contractAddress});
  assert.ok(code && code !== '0x', `${name} deployment has no bytecode`);
  return {address: receipt.contractAddress, block: receipt.blockNumber};
}

assert.equal(await publicClient.getChainId(), 31337, 'Expected Anvil chain 31337');
assert.match(await publicClient.request({method: 'web3_clientVersion'}), /^anvil\//i, 'Expected Anvil RPC');
assert.equal(await publicClient.getBlockNumber(), 0n, 'Use a fresh Anvil chain at block 0');
const [creator, reviewer] = await walletClient.getAddresses();
assert.ok(creator && reviewer && creator.toLowerCase() !== reviewer.toLowerCase(), 'Anvil must expose two distinct development accounts');

const token = await deploy('MockUSDC', [0n], creator);
const registry = await deploy('ProjectRegistry', [token.address], creator);
const fundingToken = await publicClient.readContract({address: registry.address, abi: artifact('ProjectRegistry').abi, functionName: 'fundingToken'});
const projectCount = await publicClient.readContract({address: registry.address, abi: artifact('ProjectRegistry').abi, functionName: 'projectCount'});
assert.equal((fundingToken as Address).toLowerCase(), token.address.toLowerCase(), 'Registry funding token mismatch');
assert.equal(projectCount, 0n, 'Registry must start with no projects');

process.stdout.write(JSON.stringify({
  status: 'ready', chainId: 31337, rpcUrl, creator, reviewer,
  token: token.address, registry: registry.address, registryDeploymentBlock: registry.block.toString(),
  projectCount: '0',
}, null, 2) + '\n');
