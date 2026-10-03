import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createPublicClient, http, type Address} from 'viem';
import {sepolia} from 'viem/chains';
import {milestoneEscrowAbi, mockUSDCAbi} from '../src/blockchain/abi';
import {projectRegistryAbi} from '../src/blockchain/registry';

if (!process.env.INDEX_RPC_URL?.startsWith('https://')) throw new Error('Provide INDEX_RPC_URL');
const client = createPublicClient({chain: sepolia, transport: http(process.env.INDEX_RPC_URL, {timeout: 15000, retryCount: 1})});
const prior = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../docs/evidence/phase2-sepolia-b/finalize-1-receipt-verification-2026-09-29.json'), 'utf8'));
const at = 11832555n;
const registry = '0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e' as Address;
const b = prior.current.projects[1];
const a = prior.current.projects[0];
const creator = '0x3Ca48bD05892e03DB071f3ACD704AB1d578471Ce' as Address;
const token = '0xB6e887c91aEE5bF543545ccdF2Df717844ECd609' as Address;
const read = (address: Address, abi: unknown, functionName: string, args?: readonly unknown[]): Promise<any> =>
  client.readContract({address, abi, functionName, args, blockNumber: at} as never);
const check = (ok: unknown, label: string) => {if (!ok) throw new Error(`FAIL: ${label}`);};
const [chainId, block, recordB, recordA, reverseB, reverseA, bValues, aValues, bMilestones, aMilestones, bBalance, aBalance, decimals, bCode] = await Promise.all([
  client.getChainId(), client.getBlock({blockNumber: at}),
  read(registry, projectRegistryAbi, 'getProject', [b.id]), read(registry, projectRegistryAbi, 'getProject', [a.id]),
  read(registry, projectRegistryAbi, 'projectIdByEscrow', [b.escrow]), read(registry, projectRegistryAbi, 'projectIdByEscrow', [a.escrow]),
  Promise.all(Object.keys(b.state).map(key => read(b.escrow, milestoneEscrowAbi, key))),
  Promise.all(Object.keys(a.state).map(key => read(a.escrow, milestoneEscrowAbi, key))),
  Promise.all([0n, 1n].map(id => read(b.escrow, milestoneEscrowAbi, 'getMilestone', [id]))),
  Promise.all([0n, 1n].map(id => read(a.escrow, milestoneEscrowAbi, 'getMilestone', [id]))),
  read(token, mockUSDCAbi, 'balanceOf', [b.escrow]), read(token, mockUSDCAbi, 'balanceOf', [a.escrow]),
  read(token, mockUSDCAbi, 'decimals'), client.getCode({address: b.escrow, blockNumber: at}),
]);
const stateB = Object.fromEntries(Object.keys(b.state).map((key, i) => [key, String(bValues[i])]));
const stateA = Object.fromEntries(Object.keys(a.state).map((key, i) => [key, String(aValues[i])]));
const milestonesB = bMilestones.map(item => ({allocation: String(item.allocation), state: String(item.state)}));
const milestonesA = aMilestones.map(item => ({allocation: String(item.allocation), state: String(item.state)}));
check(chainId === 11155111, 'Sepolia chain');
check(recordB.escrow.toLowerCase() === b.escrow.toLowerCase() && recordB.creator.toLowerCase() === creator.toLowerCase() && reverseB === b.id && stateB.creator.toLowerCase() === creator.toLowerCase() && stateB.fundingToken.toLowerCase() === token.toLowerCase() && !!bCode && bCode !== '0x', 'B Registry/escrow/Creator/token identity');
check(recordA.escrow.toLowerCase() === a.escrow.toLowerCase() && reverseA === a.id, 'A Registry identity');
check(decimals === 6 && stateB.projectState === '3' && stateB.currentMilestoneId === '1' && stateB.milestoneCount === '2' && stateB.fundingGoal === '1000000000' && stateB.totalContributed === '1000000000' && stateB.creatorWithdrawable === '1000000000' && stateB.totalReleaseCredited === '1000000000' && stateB.totalCreatorWithdrawn === '0', 'B browser and accounting state');
check(stateB.refundPool === '0' && stateB.remainingRefundPool === '0' && stateB.remainingRefundPrincipal === '0' && stateB.totalRefunded === '0' && String(bBalance) === '1000000000', 'B refund and escrow balance');
check(JSON.stringify(milestonesB) === JSON.stringify([{allocation: '300000000', state: '5'}, {allocation: '700000000', state: '5'}]), 'B Released milestones');
check(BigInt(stateB.creatorWithdrawable) + BigInt(stateB.totalCreatorWithdrawn) === BigInt(stateB.totalReleaseCredited) && BigInt(stateB.creatorWithdrawable) + BigInt(stateB.remainingRefundPool) <= bBalance, 'B accounting invariants');
check(stateA.projectState === '0' && stateA.totalContributed === '0' && stateA.creatorWithdrawable === '0' && stateA.totalReleaseCredited === '0' && stateA.refundPool === '0' && String(aBalance) === '0' && JSON.stringify(milestonesA) === JSON.stringify([{allocation: '400000000', state: '0'}, {allocation: '600000000', state: '0'}]), 'A isolated');
console.log(JSON.stringify({status: 'CREATOR_WITHDRAW_BROWSER_EXACT_BLOCK_RPC_PASS', checkedAt: new Date().toISOString(), chainId, browser: {selectedWallet: creator, provider: 'MetaMask (eip6963)', network: '11155111 · Sepolia', snapshotBlock: String(at), projectState: 'Completed', contributionRaw: '1000000000', goalRaw: '1000000000', creatorCreditRaw: '1000000000', refundPoolRaw: '0', transactionUI: 'Sẵn sàng', source: 'user-reported browser evidence'}, blockHash: block.hash, registry: {projectId: b.id, escrow: b.escrow, creator: recordB.creator}, projectB: {state: stateB, milestones: milestonesB, escrowTokenRaw: String(bBalance)}, projectA: {projectId: a.id, escrow: a.escrow, state: stateA, milestones: milestonesA, escrowTokenRaw: String(aBalance)}, checks: {identity: 'PASS', browserState: 'PASS', accounting: 'PASS', projectAIsolation: 'PASS'}}, null, 2));
