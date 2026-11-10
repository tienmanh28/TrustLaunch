import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:net';
import {resolve} from 'node:path';
import {createPublicClient, createTestClient, createWalletClient, http, type Abi, type Address, type Hex} from 'viem';
import {foundry} from 'viem/chains';

export async function availablePort(requested = 0): Promise<number> {
  const server = createServer();
  await new Promise<void>((accept, reject) => {server.once('error', reject); server.listen(requested, '127.0.0.1', accept);});
  const port = (server.address() as {port: number}).port;
  await new Promise<void>((accept, reject) => server.close(error => error ? reject(error) : accept()));
  return port;
}
export async function startVestingFixture(requestedPort = 0) {
  const port = await availablePort(requestedPort), rpcUrl = `http://127.0.0.1:${port}/`;
  // No key material is read or printed. All writes use this owned, loopback-only Anvil's unlocked accounts.
  const process = spawn('anvil', ['--silent', '--host', '127.0.0.1', '--port', String(port), '--chain-id', '31337'], {stdio: 'ignore'});
  let startError: Error | undefined; process.on('error', error => {startError = error;});
  const stop = async () => {
    if (process.exitCode !== null || process.signalCode) return;
    process.kill('SIGTERM');
    await new Promise<void>(accept => {process.once('exit', () => accept()); setTimeout(accept, 2_000).unref();});
  };
  const client = createPublicClient({chain: foundry, cacheTime: 0, transport: http(rpcUrl, {retryCount: 0, timeout: 300})});
  const wallet = createWalletClient({chain: foundry, transport: http(rpcUrl, {retryCount: 0})});
  const testClient = createTestClient({chain: foundry, mode: 'anvil', transport: http(rpcUrl, {retryCount: 0})});
  try {
    let ready = false;
    for (let i = 0; i < 100; ++i) {
      if (startError || process.exitCode !== null) throw new Error('Không khởi động được Anvil fixture.');
      try {if (await client.getChainId() === 31337) {ready = true; break;}} catch { /* Owned process is starting. */ }
      await new Promise(r => setTimeout(r, 50));
    }
    if (!ready || await client.getBlockNumber() !== 0n || !/^anvil\//i.test(await client.request({method: 'web3_clientVersion'}))) throw new Error('Expected a fresh owned Anvil chain 31337.');
    const accounts = await wallet.getAddresses();
    if (accounts.length < 3) throw new Error('Fixture requires three unlocked local accounts.');
    const [deployer, beneficiary, caller] = accounts;
    const artifact = (name: string) => JSON.parse(readFileSync(resolve(import.meta.dirname, `../../contracts/out/${name}.sol/${name}.json`), 'utf8')) as {abi: Abi; bytecode: {object: Hex}};
    const deploy = async (name: string, args: readonly unknown[]) => {
      const a = artifact(name), hash = await wallet.deployContract({abi: a.abi, bytecode: a.bytecode.object, args, account: deployer});
      const receipt = await client.waitForTransactionReceipt({hash});
      if (receipt.status !== 'success' || !receipt.contractAddress) throw new Error('Local deployment failed.');
      return receipt.contractAddress;
    };
    const allocation = 1_000n * 10n ** 18n; // Test fixture only.
    const token = await deploy('ProjectToken', ['Claim integration fixture', 'CLM', 10n * allocation, deployer]);
    const start = (await client.getBlock()).timestamp + 600n, cliff = start + 200n, end = start + 1_000n;
    const vault = await deploy('ProjectVestingVault', [token, beneficiary, allocation, start, cliff, end]);
    const tokenAbi = artifact('ProjectToken').abi, vaultAbi = artifact('ProjectVestingVault').abi;
    for (const request of [
      {address: token, abi: tokenAbi, functionName: 'approve', args: [vault, allocation]},
      {address: vault, abi: vaultAbi, functionName: 'fund', args: []},
    ]) {
      const hash = await wallet.writeContract({...request, account: deployer});
      if ((await client.waitForTransactionReceipt({hash})).status !== 'success') throw new Error('Local funding failed.');
    }
    const advance = async (timestamp: bigint) => {await testClient.setNextBlockTimestamp({timestamp}); await testClient.mine({blocks: 1});};
    return {process, stop, client, wallet, testClient, advance, tokenAbi, vaultAbi,
      data: {chainId: 31337 as const, rpcUrl, token, vault, deployer, beneficiary, caller, allocation: allocation.toString(), start: start.toString(), cliff: cliff.toString(), end: end.toString()}};
  } catch (cause) {await stop(); throw cause;}
}
export type VestingFixture = Awaited<ReturnType<typeof startVestingFixture>>;
