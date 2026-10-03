import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {isDeepStrictEqual} from 'node:util';
import {createPublicClient, decodeEventLog, http, parseAbi, type Address} from 'viem';
import {sepolia} from 'viem/chains';
import {milestoneEscrowAbi, mockUSDCAbi} from '../src/blockchain/abi';
import {projectRegistryAbi} from '../src/blockchain/registry';

// Read-only receipt and state verification. No signing or transaction submission.
if (!process.env.INDEX_RPC_URL?.startsWith('https://')) throw new Error('Provide INDEX_RPC_URL');
const client = createPublicClient({chain: sepolia, transport: http(process.env.INDEX_RPC_URL, {timeout: 15000, retryCount: 1})});
const root = resolve(import.meta.dirname, '../../docs/evidence/phase2-sepolia-b');
const prior = JSON.parse(readFileSync(resolve(root, 'finalize-1-receipt-verification-2026-09-29.json'), 'utf8'));
const pre = JSON.parse(readFileSync(resolve(root, 'creator-withdraw-pre-sign-2026-10-03.json'), 'utf8'));
const hash = '0xbf22e0b2d3db4f1b386b23fb17a674eff44b4dd34245fe53304f6f1416bb53fa' as const;
const creator = pre.action.sender as Address;
const escrowB = pre.action.target as Address;
const escrowA = prior.current.projects[0].escrow as Address;
const token = pre.pre.state.fundingToken as Address;
const registry = '0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e' as Address;
function check(ok: unknown, label: string): asserts ok { if (!ok) throw new Error(`FAIL: ${label}`); }
const read = (at: bigint, address: Address, abi: unknown, functionName: string, args?: readonly unknown[]): Promise<any> =>
  client.readContract({address, abi, functionName, args, blockNumber: at} as never);
const [chainId, tx, receipt, head] = await Promise.all([client.getChainId(), client.getTransaction({hash}), client.getTransactionReceipt({hash}), client.getBlock()]);
check(chainId === 11155111 && tx.chainId === 11155111 && receipt.status === 'success', 'successful Sepolia receipt');
check(tx.from.toLowerCase() === creator.toLowerCase() && receipt.from.toLowerCase() === creator.toLowerCase() && tx.value === 0n && tx.nonce === pre.pre.latestNonce, 'Creator sender/value/nonce');
const input = tx.input.toLowerCase();
const inner = escrowB.slice(2).toLowerCase() + '0'.repeat(64) + pre.action.calldata.slice(2);
check(tx.to?.toLowerCase() === escrowB.toLowerCase() ? input === pre.action.calldata : input.includes(inner) && input.indexOf(pre.action.calldata.slice(2)) === input.lastIndexOf(pre.action.calldata.slice(2)), 'one exact B withdrawReleasedFunds call');
check(tx.to?.toLowerCase() === escrowB.toLowerCase() || input.split(escrowB.slice(2).toLowerCase()).length === 2 && !input.includes(escrowA.slice(2).toLowerCase()), 'B target only');
const mined = await client.getBlock({blockNumber: receipt.blockNumber});
check(mined.hash === receipt.blockHash && receipt.blockNumber > BigInt(pre.blockNumber), 'canonical mined block');
const bLogs = receipt.logs.filter(log => log.address.toLowerCase() === escrowB.toLowerCase());
const tokenLogs = receipt.logs.filter(log => log.address.toLowerCase() === token.toLowerCase());
check(bLogs.length === 1 && tokenLogs.length === 1 && receipt.logs.every(log => ![escrowA, registry].some(a => a.toLowerCase() === log.address.toLowerCase())), 'one B event and one token event, no A/Registry event');
const withdrawal = decodeEventLog({abi: milestoneEscrowAbi, ...bLogs[0]});
const transfer = decodeEventLog({abi: parseAbi(['event Transfer(address indexed from, address indexed to, uint256 value)']), ...tokenLogs[0]});
check(withdrawal.eventName === 'CreatorWithdrawal' && withdrawal.args.creator.toLowerCase() === creator.toLowerCase() && withdrawal.args.amount === 1000000000n, 'CreatorWithdrawal event');
check(transfer.eventName === 'Transfer' && transfer.args.from.toLowerCase() === escrowB.toLowerCase() && transfer.args.to.toLowerCase() === creator.toLowerCase() && transfer.args.value === 1000000000n, 'mUSDC Transfer event');
async function projectAt(index: number, at: bigint) {
  const old = prior.current.projects[index]; const escrow = old.escrow as Address;
  const [record, id, reverse, balance] = await Promise.all([read(at, registry, projectRegistryAbi, 'getProject', [old.id]), read(at, registry, projectRegistryAbi, 'projectIdAt', [BigInt(index)]), read(at, registry, projectRegistryAbi, 'projectIdByEscrow', [escrow]), read(at, token, mockUSDCAbi, 'balanceOf', [escrow])]);
  check(record.escrow.toLowerCase() === escrow.toLowerCase() && record.creator.toLowerCase() === creator.toLowerCase() && id === old.id && reverse === old.id, `Registry project ${index}`);
  const fields = Object.keys(old.state);
  const values = await Promise.all(fields.map(field => read(at, escrow, milestoneEscrowAbi, field)));
  const state = Object.fromEntries(fields.map((field, i) => [field, String(values[i])]));
  const milestones = await Promise.all([0n, 1n].map(async milestoneId => Object.fromEntries(Object.entries(await read(at, escrow, milestoneEscrowAbi, 'getMilestone', [milestoneId])).map(([key, value]) => [key, String(value)]))));
  const accounts = await Promise.all([creator, pre.pre.state.reviewer as Address].map(async account => ({account, contributionRaw: String(await read(at, escrow, milestoneEscrowAbi, 'contributions', [account])), allowanceRaw: String(await read(at, token, mockUSDCAbi, 'allowance', [account, escrow])), refundClaimed: await read(at, escrow, milestoneEscrowAbi, 'refundClaimed', [account])})));
  return {id: old.id, escrow, state, milestones, escrowTokenRaw: String(balance), accounts};
}
async function snapshot(at: bigint) {
  const [a, b, creatorTokenRaw] = await Promise.all([projectAt(0, at), projectAt(1, at), read(at, token, mockUSDCAbi, 'balanceOf', [creator])]);
  return {blockNumber: String(at), projects: [a,b], creatorTokenRaw: String(creatorTokenRaw)};
}
const before = await snapshot(receipt.blockNumber - 1n);
const after = await snapshot(receipt.blockNumber);
const current = await snapshot(head.number);
check(isDeepStrictEqual(before.projects, prior.current.projects) && before.creatorTokenRaw === '900000000', 'exact pre-withdraw B/A state');
const expected = structuredClone(prior.current.projects);
expected[1].state.creatorWithdrawable = '0'; expected[1].state.totalCreatorWithdrawn = '1000000000'; expected[1].escrowTokenRaw = '0';
check(isDeepStrictEqual(after.projects, expected) && after.creatorTokenRaw === '1900000000', 'exact receipt post-state including A isolation');
check(isDeepStrictEqual(current.projects, expected) && current.creatorTokenRaw === '1900000000', 'head post-state remains unchanged');
const b = after.projects[1];
check(BigInt(b.state.creatorWithdrawable) + BigInt(b.state.totalCreatorWithdrawn) === BigInt(b.state.totalReleaseCredited) && BigInt(b.state.creatorWithdrawable) + BigInt(b.state.remainingRefundPool) === BigInt(b.escrowTokenRaw) && BigInt(b.state.totalReleaseCredited) + BigInt(b.state.refundPool) <= BigInt(b.state.totalContributed) && BigInt(b.state.totalCreatorWithdrawn) <= BigInt(b.state.totalContributed), 'accounting invariants');
const normalize = (value: unknown) => JSON.parse(JSON.stringify(value, (_, v) => typeof v === 'bigint' ? String(v) : v));
console.log(JSON.stringify(normalize({status: 'CREATOR_WITHDRAW_RECEIPT_EVENT_RPC_ACCOUNTING_A_ISOLATION_PASS', checkedAt: new Date().toISOString(), chainId, transactionHash: hash, transaction: tx, receipt, withdrawal, transfer, receiptBlockTimestamp: mined.timestamp, before, after, current, accounting: 'PASS', projectAIsolation: 'PASS'}), null, 2));
