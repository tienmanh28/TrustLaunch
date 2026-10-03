import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createPublicClient, encodeFunctionData, http, type Address} from 'viem';
import {sepolia} from 'viem/chains';
import {milestoneEscrowAbi, mockUSDCAbi} from '../src/blockchain/abi';
import {projectRegistryAbi} from '../src/blockchain/registry';

// Read-only Creator Withdraw gate. No wallet or transaction submission.
if (!process.env.INDEX_RPC_URL?.startsWith('https://')) throw new Error('Provide INDEX_RPC_URL');
const client = createPublicClient({chain: sepolia, transport: http(process.env.INDEX_RPC_URL, {timeout: 15000, retryCount: 1})});
const root = resolve(import.meta.dirname, '../../docs/evidence/phase2-sepolia-b');
const prior = JSON.parse(readFileSync(resolve(root, 'finalize-1-receipt-verification-2026-09-29.json'), 'utf8'));
const browser = JSON.parse(readFileSync(resolve(root, 'finalize-1-browser-snapshots-2026-10-03.json'), 'utf8'));
const check = (ok: unknown, label: string) => {if (!ok) throw new Error(`FAIL: ${label}`);};
check(prior.status === 'FINALIZE_1_RECEIPT_EVENT_RPC_ACCOUNTING_A_ISOLATION_PASS' && browser.B.status === 'PASS' && browser.A.status === 'PASS', 'Finalize 1 receipt/browser evidence');
const creator = prior.current.projects[1].state.creator as Address;
const token = prior.current.projects[1].state.fundingToken as Address;
const escrow = prior.current.projects[1].escrow as Address;
const escrowA = prior.current.projects[0].escrow as Address;
const registry = '0xD41e0f22C003F6df0F6ff6A69b279A6d29dc2c3e' as Address;
const read = (at: bigint, address: Address, abi: unknown, functionName: string, args?: readonly unknown[]): Promise<any> =>
  client.readContract({address, abi, functionName, args, blockNumber: at} as never);
const [chainId, block] = await Promise.all([client.getChainId(), client.getBlock()]);
check(chainId === 11155111 && block.number >= BigInt(browser.A.snapshotBlock), 'Sepolia head after browser closure');
const at = block.number;
const [record, stateEntries, milestones, balance, creatorBalance, creatorEth, latestNonce, pendingNonce, aState, aCredit, aBalance, decimals, code] = await Promise.all([
  read(at, registry, projectRegistryAbi, 'getProject', [browser.B.projectId]),
  Promise.all(Object.keys(prior.current.projects[1].state).map(async key => [key, String(await read(at, escrow, milestoneEscrowAbi, key))])),
  Promise.all([0n, 1n].map(async id => ({allocation: String((await read(at, escrow, milestoneEscrowAbi, 'getMilestone', [id])).allocation), state: String((await read(at, escrow, milestoneEscrowAbi, 'getMilestone', [id])).state)}))),
  read(at, token, mockUSDCAbi, 'balanceOf', [escrow]), read(at, token, mockUSDCAbi, 'balanceOf', [creator]),
  client.getBalance({address: creator, blockNumber: at}), client.getTransactionCount({address: creator, blockTag: 'latest'}), client.getTransactionCount({address: creator, blockTag: 'pending'}),
  read(at, escrowA, milestoneEscrowAbi, 'projectState'), read(at, escrowA, milestoneEscrowAbi, 'creatorWithdrawable'), read(at, token, mockUSDCAbi, 'balanceOf', [escrowA]),
  read(at, token, mockUSDCAbi, 'decimals'), client.getCode({address: escrow, blockNumber: at}),
]);
const state = Object.fromEntries(stateEntries) as Record<string, string>;
const amount = BigInt(state.creatorWithdrawable);
check(record.escrow.toLowerCase() === escrow.toLowerCase() && record.creator.toLowerCase() === creator.toLowerCase() && state.creator.toLowerCase() === creator.toLowerCase() && state.fundingToken.toLowerCase() === token.toLowerCase() && !!code && code !== '0x', 'Registry/contract/Creator/token identity');
check(decimals === 6 && state.projectState === '3' && state.currentMilestoneId === '1' && state.milestoneCount === '2' && milestones[0].state === '5' && milestones[1].state === '5' && milestones[0].allocation === '300000000' && milestones[1].allocation === '700000000', 'completed project and released milestones');
check(state.totalContributed === '1000000000' && state.totalReleaseCredited === '1000000000' && amount === 1000000000n && BigInt(state.totalCreatorWithdrawn) === 0n && BigInt(balance) === amount && BigInt(state.refundPool) === 0n && BigInt(state.remainingRefundPool) === 0n && BigInt(state.totalRefunded) === 0n, 'B credit and escrow accounting');
check(BigInt(state.creatorWithdrawable) + BigInt(state.totalCreatorWithdrawn) === BigInt(state.totalReleaseCredited) && amount + BigInt(state.remainingRefundPool) <= BigInt(balance), 'pre-state invariants');
check(aState === 0 && aCredit === 0n && aBalance === 0n, 'A isolated');
check(latestNonce === pendingNonce && creatorEth > 0n, 'Creator nonce and ETH');
const calldata = encodeFunctionData({abi: milestoneEscrowAbi, functionName: 'withdrawReleasedFunds'});
await client.simulateContract({account: creator, address: escrow, abi: milestoneEscrowAbi, functionName: 'withdrawReleasedFunds', blockNumber: at});
const [gasEstimate, gasPrice] = await Promise.all([client.estimateContractGas({account: creator, address: escrow, abi: milestoneEscrowAbi, functionName: 'withdrawReleasedFunds', blockNumber: at}), client.getGasPrice()]);
check(creatorEth > gasEstimate * gasPrice * 2n, 'Creator gas budget');
console.log(JSON.stringify({status: 'CREATOR_WITHDRAW_READ_ONLY_PRE_SIGN_PASS', checkedAt: new Date().toISOString(), chainId, blockNumber: String(at), blockHash: block.hash,
  action: {sender: creator, target: escrow, functionName: 'withdrawReleasedFunds', calldata, valueWei: '0', amountRaw: String(amount)},
  pre: {state, milestones, escrowTokenRaw: String(balance), creatorTokenRaw: String(creatorBalance), creatorEthWei: String(creatorEth), latestNonce, pendingNonce, projectA: {state: String(aState), creditRaw: String(aCredit), escrowTokenRaw: String(aBalance)}},
  expectedPost: {creatorWithdrawableRaw: '0', totalCreatorWithdrawnRaw: String(amount), totalReleaseCreditedRaw: state.totalReleaseCredited, escrowTokenRaw: '0', creatorTokenRaw: String(BigInt(creatorBalance) + amount), remainingRefundPoolRaw: '0', projectState: 'Completed', milestones: ['Released', 'Released'], event: {name: 'CreatorWithdrawal', creator, amountRaw: String(amount)}, projectA: 'unchanged'},
  simulation: 'PASS', directGasEstimate: String(gasEstimate), gasPriceWei: String(gasPrice), creatorGasBudgetWei: String(creatorEth),
  limitations: 'Direct eth_call/estimate; future chain state and MetaMask executor/account must be checked before any manual signature. No transaction sent.'}, (_, value) => typeof value === 'bigint' ? String(value) : value, 2));
