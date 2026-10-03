import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createPublicClient, http, type Address} from 'viem';
import {sepolia} from 'viem/chains';
import {milestoneEscrowAbi, mockUSDCAbi} from '../src/blockchain/abi';
import {projectRegistryAbi} from '../src/blockchain/registry';

// Read-only exact-block comparison for the two user-reported browser snapshots.
const rpc = process.env.INDEX_RPC_URL;
if (!rpc?.startsWith('https://')) throw new Error('INDEX_RPC_URL required');
const client = createPublicClient({chain: sepolia, transport: http(rpc, {timeout: 15000, retryCount: 1})});
const prior = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../docs/evidence/phase2-sepolia-b/finalize-1-receipt-verification-2026-09-29.json'), 'utf8'));
const registry = process.env.VITE_SEPOLIA_REGISTRY_ADDRESS as Address;
const token = process.env.VITE_SEPOLIA_MOCK_USDC_ADDRESS as Address;
const cases = [
  {name: 'B', index: 1, block: 11832334n, from: 11830335n},
  {name: 'A', index: 0, block: 11832360n, from: 11830361n},
];
const read = (address: Address, abi: unknown, functionName: string, blockNumber: bigint, args?: readonly unknown[]) =>
  client.readContract({address, abi, functionName, args, blockNumber} as never) as Promise<any>;
const result: Record<string, unknown> = {checkedAt: new Date().toISOString(), chainId: await client.getChainId(),
  method: 'independent historical eth_call and eth_getLogs per browser snapshot; prior receipt state is the expected baseline'};
for (const item of cases) {
  const baseline = prior.after.projects[item.index];
  const escrow = baseline.escrow as Address;
  try {
    const block = await client.getBlock({blockNumber: item.block});
    const registryBlock = item.name === 'B' ? 11832333n : item.block;
    const [record, reverse, id, escrowTokenRaw] = await Promise.all([
      read(registry, projectRegistryAbi, 'getProject', registryBlock, [baseline.id]),
      read(registry, projectRegistryAbi, 'projectIdByEscrow', registryBlock, [escrow]),
      read(registry, projectRegistryAbi, 'projectIdAt', registryBlock, [BigInt(item.index)]),
      read(token, mockUSDCAbi, 'balanceOf', item.block, [escrow]),
    ]);
    const fields = Object.keys(baseline.state);
    const values = await Promise.all(fields.map(field => read(escrow, milestoneEscrowAbi, field, item.block)));
    const state = Object.fromEntries(fields.map((field, i) => [field, String(values[i])]));
    const milestones = await Promise.all([0n, 1n].map(async n =>
      Object.fromEntries(Object.entries(await read(escrow, milestoneEscrowAbi, 'getMilestone', item.block, [n]))
        .map(([key, value]) => [key, String(value)]))));
    const expectedMetadataHash = item.name === 'B'
      ? '0xf80f1d763481f59bbc1b3006a8d45339b20e14cb3f1ee2d61950d4872dad6cdd'
      : '0x66fd9e5920dfc3dd1b7e74e2926f68b7499cc002ba9fcaf90dcf3be2f20f3080';
    const identityPass = record.escrow.toLowerCase() === escrow.toLowerCase()
      && record.creator.toLowerCase() === baseline.state.creator.toLowerCase()
      && reverse === baseline.id && id === baseline.id
      && record.metadataHash.toLowerCase() === expectedMetadataHash;
    const statePass = fields.every(field => state[field] === baseline.state[field])
      && JSON.stringify(milestones) === JSON.stringify(baseline.milestones)
      && String(escrowTokenRaw) === baseline.escrowTokenRaw;
    const logs = await client.getLogs({address: escrow, fromBlock: item.from, toBlock: item.block});
    result[item.name] = {status: identityPass && statePass && logs.length === 0 ? 'PASS' : 'FAIL',
      snapshotBlock: String(item.block), blockHash: block.hash, projectId: baseline.id, escrow,
      registryMetadata: {snapshotBlock: String(registryBlock), metadataHash: record.metadataHash, metadataURI: record.metadataURI},
      identityPass, statePass, state, milestones, escrowTokenRaw: String(escrowTokenRaw),
      historyWindow: {from: String(item.from), to: String(item.block), eventCount: logs.length,
        events: logs.map(log => ({transactionHash: log.transactionHash, logIndex: log.logIndex, blockNumber: String(log.blockNumber)}))}};
  } catch (error) {
    result[item.name] = {status: 'RPC_LIMITATION', snapshotBlock: String(item.block),
      error: error instanceof Error ? (error as Error & {shortMessage?: string}).shortMessage ?? error.message : String(error)};
  }
}
console.log(JSON.stringify(result, null, 2));
