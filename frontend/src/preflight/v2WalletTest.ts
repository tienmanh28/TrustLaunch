/** Wallet test before the v2 deployment: one 0 ETH transaction from a throwaway wallet to itself, with the gas limit of queue step 1.
 * It answers one question: do MetaMask and the public RPCs accept that gas limit? Pure rules; nothing here signs or sends. */
import {getAddress, isAddress, type Address, type Hex} from 'viem';
import {ESTIMATED_GAS, eth, fees, GAS_FACTORS, hex, scaleGas, type ChainConfig} from './v2Deploy';

export const WALLET_TEST_PORT = 4340;
/** Exactly the gas limit the queue computes for step 1. */
export const TEST_GAS_LIMIT = scaleGas(BigInt(ESTIMATED_GAS['deploy-core']), GAS_FACTORS[0]);
export type TestTransaction = {type: '0x2'; chainId: Hex; from: Address; to: Address; nonce: Hex; gas: Hex; maxFeePerGas: Hex; maxPriorityFeePerGas: Hex; value: '0x0'; data: '0x'};
export type TestInput = {chainId: number; chain: ChainConfig; account?: string; walletChainId?: string; baseFee: bigint; tips: bigint[]; blockGasLimit: bigint; balances: bigint[]; nonces: number[]};
export type TestPlan = {ok: boolean; reasons: string[]; gasLimit: string; minimumEth: string; expectedCostEth: string; tx?: TestTransaction};

export const demoRole = (chain: ChainConfig, account: string) => Object.entries(chain.roles).find(([, r]) => r.address.toLowerCase() === account.toLowerCase())?.[0];

export function planTest(i: TestInput): TestPlan {
  const reasons: string[] = [], fee = fees(i.baseFee, i.tips, i.chain.limits);
  // A node checks balance >= gas limit x max fee before it accepts a transaction, even though only 21,000 gas will be used.
  const minimum = TEST_GAS_LIMIT * fee.maxFeePerGas, shown = {gasLimit: String(TEST_GAS_LIMIT), minimumEth: eth(minimum), expectedCostEth: eth(21_000n * fee.maxFeePerGas)};
  if (TEST_GAS_LIMIT > i.blockGasLimit) reasons.push(`Gas limit ${TEST_GAS_LIMIT} vượt gas limit của block ${i.blockGasLimit}`);
  if (!i.walletChainId || !/^0x[0-9a-f]+$/i.test(i.walletChainId) || BigInt(i.walletChainId) !== BigInt(i.chainId)) reasons.push(`Ví phải ở chain ${i.chain.name} (${i.chainId}). Đổi mạng trong MetaMask.`);
  if (!i.account || !isAddress(i.account, {strict: false})) return {ok: false, reasons: [...reasons, 'Ví chưa kết nối với trang này.'], ...shown};
  const from = getAddress(i.account), role = demoRole(i.chain, from);
  if (role) return {ok: false, reasons: [...reasons, `Đây là ví demo (${role}). KHÔNG dùng: giao dịch thử làm lệch nonce đã duyệt. Chọn một ví khác.`], ...shown};
  if (i.balances.length !== 2 || i.nonces.length !== 4 || new Set(i.nonces).size !== 1) reasons.push(`Nonce không thống nhất giữa hai RPC, hoặc ví đang có giao dịch chờ: ${i.nonces.join(', ')}`);
  const balance = i.balances.reduce((a, b) => a < b ? a : b, i.balances[0] ?? 0n);
  if (balance < minimum) reasons.push(`Số dư ${eth(balance)} ETH, cần ít nhất ${eth(minimum)} ETH`);
  if (reasons.length) return {ok: false, reasons, ...shown};
  return {ok: true, reasons, ...shown, tx: {type: '0x2', chainId: hex(i.chainId), from, to: from, nonce: hex(i.nonces[0]), gas: hex(TEST_GAS_LIMIT), maxFeePerGas: hex(fee.maxFeePerGas), maxPriorityFeePerGas: hex(fee.maxPriorityFeePerGas), value: '0x0', data: '0x'}};
}

export type SeenTransaction = {from?: string; to?: string | null; gas?: string; value?: string; blockNumber?: string | null} | null;
export type SeenReceipt = {status: Hex; gasUsed: Hex; blockNumber: Hex} | null;
/** What the chain shows, next to what was asked. MetaMask may change the gas limit; that is the thing to find out. */
export function describeResult(hash: string, seen: {rpc: string; tx: SeenTransaction; receipt: SeenReceipt}[]) {
  const gas = seen.map(s => s.tx?.gas).find(Boolean), receipt = seen.map(s => s.receipt).find(Boolean), mined = seen.length > 0 && seen.every(s => s.receipt);
  const lines = seen.map(s => `${s.rpc}: ${s.receipt ? `đã vào block ${Number(s.receipt.blockNumber)}, status ${Number(s.receipt.status)}` : s.tx ? 'đã thấy, chờ vào block' : 'chưa thấy giao dịch'}`);
  if (gas) lines.push(BigInt(gas) === TEST_GAS_LIMIT ? `Gas limit trên chain: ${BigInt(gas)}, đúng bằng bước 1.` : `Gas limit trên chain: ${BigInt(gas)}, KHÁC ${TEST_GAS_LIMIT}. Ví đã tự sửa gas limit.`);
  if (receipt) lines.push(`Gas đã dùng: ${BigInt(receipt.gasUsed)}.`);
  return {hash, done: mined, passed: mined && seen.every(s => s.receipt!.status === '0x1') && !!gas && BigInt(gas) === TEST_GAS_LIMIT, lines};
}
