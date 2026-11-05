import {createPublicClient, createWalletClient, decodeEventLog, encodeFunctionData, getAddress, keccak256, padHex, toHex, zeroAddress,
  type Address, type Hash, type Hex, type TransactionReceipt} from 'viem';
import {foundry} from 'viem/chains';
import {productionRpcTransport} from '../../blockchain/rpcTransport';
import {inspectProvider, selectWalletProvider, sessionWalletTransport, watchProviderChanges, type SelectedWalletProvider} from '../../blockchain/walletProvider';
import {isMinedReceiptForSubmission, runTransaction, simulateBeforeSubmission} from '../../blockchain/transactions';
import type {TransactionUpdate} from '../../blockchain/types';
import {vestingTokenAbi, vestingTokenRuntime, vestingVaultAbi, vestingVaultRuntime} from './bindings';
import {requireVestingDevelopment, validateVestingConfig, type VestingConfig} from './config';
import type {VestingSnapshot} from './model';

export const CLAIM_DATA = encodeFunctionData({abi: vestingVaultAbi, functionName: 'claim'});
export interface PreparedClaim {sender: Address; snapshot: VestingSnapshot; vault: Address; data: Hex; chainId: 31337}
export interface VerifiedClaim {receipt: TransactionReceipt; snapshot: VestingSnapshot; amount: bigint; totalReleased: bigint}
type Range = Readonly<{start: number; length: number}>;
type Profile = {bytes: number; ranges: readonly Range[]; groups: readonly (readonly Range[])[]; hash: Hex};
export function verifyVestingRuntime(code: Hex | undefined, profile: Profile, expectedWords?: readonly Hex[]) {
  if (!code || code.length !== 2 + profile.bytes * 2) throw new Error('Contract code không khớp build Phase5 local.');
  const words = profile.groups.map(group => {
    const value = code.slice(2 + group[0].start * 2, 2 + (group[0].start + group[0].length) * 2).toLowerCase();
    if (group.some(r => code.slice(2 + r.start * 2, 2 + (r.start + r.length) * 2).toLowerCase() !== value))
      throw new Error('Các immutable references không nhất quán; từ chối contract.');
    return value;
  });
  if (expectedWords && words.sort().join(',') !== expectedWords.map(x => x.slice(2).toLowerCase()).sort().join(','))
    throw new Error('Immutable runtime values không khớp getters của vault.');
  let normalized = code.slice(2);
  for (const {start, length} of profile.ranges) normalized = normalized.slice(0, start * 2) + '0'.repeat(length * 2) + normalized.slice((start + length) * 2);
  if (keccak256(`0x${normalized}`) !== profile.hash) throw new Error('Runtime contract không khớp build Phase5 đã kiểm chứng.');
}
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
export class VestingGateway {
  readonly config: VestingConfig;
  readonly publicClient;
  private operation = false;
  private unresolved = false;
  constructor(config: VestingConfig) {
    this.config = validateVestingConfig(config);
    this.publicClient = createPublicClient({chain: foundry, cacheTime: 0, pollingInterval: 500, transport: productionRpcTransport(this.config)});
  }
  private async assertRpc() {
    requireVestingDevelopment();
    if (await this.publicClient.getChainId() !== 31337) throw new Error('RPC không phải Anvil chain 31337; thao tác bị chặn.');
  }
  async read(minimumBlock = 0n, atBlock?: bigint): Promise<VestingSnapshot> {
    await this.assertRpc();
    const block = await this.publicClient.getBlock(atBlock === undefined ? {blockTag: 'latest'} : {blockNumber: atBlock});
    if (block.number === null || !block.hash || block.number < minimumBlock) throw new Error('RPC chưa trả block đủ mới.');
    const base = {address: this.config.vault, abi: vestingVaultAbi, blockNumber: block.number} as const;
    const vaultCode = await this.publicClient.getCode({address: base.address, blockNumber: block.number});
    verifyVestingRuntime(vaultCode, vestingVaultRuntime);
    const [asset, beneficiary, allocation, start, cliff, end, funded, fundedAllocation, vested, released, releasable] = await Promise.all([
      this.publicClient.readContract({...base, functionName: 'asset'}), this.publicClient.readContract({...base, functionName: 'beneficiary'}),
      this.publicClient.readContract({...base, functionName: 'allocation'}), this.publicClient.readContract({...base, functionName: 'start'}),
      this.publicClient.readContract({...base, functionName: 'cliff'}), this.publicClient.readContract({...base, functionName: 'end'}),
      this.publicClient.readContract({...base, functionName: 'funded'}), this.publicClient.readContract({...base, functionName: 'fundedAllocation'}),
      this.publicClient.readContract({...base, functionName: 'vestedAmount', args: [block.timestamp]}),
      this.publicClient.readContract({...base, functionName: 'released'}), this.publicClient.readContract({...base, functionName: 'releasable'}),
    ]);
    if (same(beneficiary, zeroAddress) || same(beneficiary, base.address) || [start, cliff, end].some(x => x >= 1n << 64n))
      throw new Error('Invalid vault immutable values.');
    verifyVestingRuntime(vaultCode, vestingVaultRuntime, [padHex(asset, {size: 32}), padHex(beneficiary, {size: 32}),
      ...[allocation, start, cliff, end].map(x => toHex(x, {size: 32}))]);
    verifyVestingRuntime(await this.publicClient.getCode({address: asset, blockNumber: block.number}), vestingTokenRuntime);
    const token = {address: asset, abi: vestingTokenAbi, blockNumber: block.number} as const;
    const [decimals, name, symbol, beneficiaryBalance] = await Promise.all([
      this.publicClient.readContract({...token, functionName: 'decimals'}), this.publicClient.readContract({...token, functionName: 'name'}),
      this.publicClient.readContract({...token, functionName: 'symbol'}), this.publicClient.readContract({...token, functionName: 'balanceOf', args: [beneficiary]}),
    ]);
    if (!Number.isInteger(decimals) || decimals < 0 || decimals > 255 || allocation <= 0n || start >= end || cliff < start || cliff > end
      || fundedAllocation !== (funded ? allocation : 0n) || released > vested || vested > allocation || releasable !== vested - released)
      throw new Error('Vesting snapshot không nhất quán; không được claim.');
    const canonical = await this.publicClient.getBlock({blockNumber: block.number});
    if (canonical.hash !== block.hash) throw new Error('Block snapshot thay đổi; đọc lại chain.');
    return {blockNumber: block.number, blockHash: block.hash, timestamp: block.timestamp, asset: getAddress(asset), beneficiary: getAddress(beneficiary),
      allocation, start, cliff, end, funded, fundedAllocation, vested, released, releasable, decimals, name, symbol, beneficiaryBalance};
  }
  private async verifySigner(selected: SelectedWalletProvider, sender: Address, valid: () => boolean) {
    requireVestingDevelopment();
    if (!valid()) throw new Error('Ví/phiên đã thay đổi; chuẩn bị lại claim.');
    const current = await selectWalletProvider(31337, selected);
    if (current.provider !== selected.provider) throw new Error('Provider đã thay đổi.');
    const wallet = await inspectProvider(selected, 31337);
    if (!valid() || wallet.detectedChainId !== 31337 || !wallet.account || !same(wallet.account, sender)) throw new Error('Sai account hoặc chain; chuẩn bị lại claim trên Anvil.');
  }
  async prepare(selected: SelectedWalletProvider, sender: Address, valid: () => boolean): Promise<PreparedClaim> {
    await this.verifySigner(selected, sender, valid);
    const snapshot = await this.read();
    if (!snapshot.funded || snapshot.releasable === 0n) throw new Error('Không có token có thể claim tại block hiện tại.');
    await simulateBeforeSubmission(() => this.publicClient.simulateContract({address: this.config.vault, abi: vestingVaultAbi,
      functionName: 'claim', account: sender, blockNumber: snapshot.blockNumber}));
    await this.verifySigner(selected, sender, valid);
    return {sender, snapshot, vault: this.config.vault, data: CLAIM_DATA, chainId: 31337};
  }
  async send(prepared: PreparedClaim, selected: SelectedWalletProvider, onUpdate: (u: TransactionUpdate) => void, valid: () => boolean): Promise<VerifiedClaim> {
    requireVestingDevelopment();
    if (this.operation || this.unresolved) throw new Error('Claim trước chưa được đối chiếu; không gửi lại.');
    if (!same(prepared.vault, this.config.vault) || prepared.chainId !== 31337 || prepared.data !== CLAIM_DATA) throw new Error('Claim preview không khớp cấu hình.');
    this.operation = true;
    let invalidated = false;
    const unwatch = watchProviderChanges(selected.provider, () => {invalidated = true;});
    const sessionValid = () => !invalidated && valid();
    const wallet = createWalletClient({chain: foundry, transport: sessionWalletTransport(selected.provider, sessionValid)});
    let verified: VerifiedClaim | undefined;
    try {
      await this.assertRpc();
      const receipt = await runTransaction({expectedChainId: 31337, getChainId: () => wallet.getChainId(),
        prepareSignature: async () => {
          await this.verifySigner(selected, prepared.sender, sessionValid);
          const old = await this.publicClient.getBlock({blockNumber: prepared.snapshot.blockNumber});
          if (old.hash !== prepared.snapshot.blockHash) throw new Error('Preview snapshot không còn canonical.');
          const fresh = await this.read();
          if (!fresh.funded || fresh.releasable === 0n || fresh.released !== prepared.snapshot.released)
            throw new Error('Trạng thái claim đã thay đổi; đọc lại và xem preview mới.');
          const simulation = await simulateBeforeSubmission(() => this.publicClient.simulateContract({address: this.config.vault,
            abi: vestingVaultAbi, functionName: 'claim', account: prepared.sender, blockNumber: fresh.blockNumber}));
          await this.verifySigner(selected, prepared.sender, sessionValid);
          return () => wallet.writeContract({...simulation.request, account: prepared.sender});
        },
        waitForReceipt: async hash => {
          const r = await this.publicClient.waitForTransactionReceipt({hash, timeout: 30_000, pollingInterval: 500,
            onReplaced: () => {throw new Error('Transaction đã bị thay thế; cần đối chiếu hash gốc.');}});
          if (r.status === 'success') verified = await this.verifyClaim(r, hash, prepared.sender);
          else await this.verifyReceiptIdentity(r, hash, prepared.sender);
          return r;
        },
        onUpdate: u => {
          if (['awaiting_signature', 'pending', 'submission_unknown', 'confirmation_unknown'].includes(u.phase)) this.unresolved = true;
          if (['confirmed', 'reverted', 'user_rejected'].includes(u.phase)) this.unresolved = false;
          onUpdate(u);
        },
      });
      if (!verified || receipt.status !== 'success') throw new Error('Chưa xác minh được claim.');
      return verified;
    } finally {this.operation = false; unwatch();}
  }
  private async verifyReceiptIdentity(receipt: TransactionReceipt, hash: Hash, sender: Address) {
    if (!isMinedReceiptForSubmission(receipt, hash)) throw new Error('Receipt chưa chứng minh giao dịch đã mined.');
    const [block, tx] = await Promise.all([this.publicClient.getBlock({blockNumber: receipt.blockNumber}), this.publicClient.getTransaction({hash})]);
    if (block.hash !== receipt.blockHash || tx.hash !== hash || tx.blockHash !== receipt.blockHash || tx.blockNumber !== receipt.blockNumber || !tx.to
      || !same(tx.to, this.config.vault) || !same(tx.from, sender) || tx.input !== CLAIM_DATA || tx.value !== 0n
      || tx.chainId !== 31337) throw new Error('Receipt/transaction không khớp claim đã gửi.');
  }
  private async verifyClaim(receipt: TransactionReceipt, hash: Hash, sender: Address): Promise<VerifiedClaim> {
    await this.verifyReceiptIdentity(receipt, hash, sender);
    if (receipt.logs.some(log => log.removed || log.transactionHash !== hash || log.blockHash !== receipt.blockHash
      || log.blockNumber !== receipt.blockNumber)) throw new Error('Receipt log scope không khớp canonical claim.');
    const events = receipt.logs.filter(log => same(log.address, this.config.vault)).flatMap(log => {
      try {
        const event = decodeEventLog({abi: vestingVaultAbi, data: log.data, topics: log.topics});
        return event.eventName === 'Claimed' ? [event.args] : [];
      } catch {return [];}
    });
    const snapshot = await this.read(receipt.blockNumber, receipt.blockNumber);
    const event = events[0];
    if (events.length !== 1 || !same(event.caller, sender) || !same(event.beneficiary, snapshot.beneficiary)
      || event.amount <= 0n || event.totalReleased < event.amount || event.totalReleased > snapshot.allocation
      || snapshot.released < event.totalReleased) throw new Error('Receipt không có Claimed event/state hợp lệ.');
    const canonical = await this.publicClient.getBlock({blockNumber: receipt.blockNumber});
    if (canonical.hash !== receipt.blockHash) throw new Error('Receipt block đã thay đổi.');
    return {receipt, snapshot, amount: event.amount, totalReleased: event.totalReleased};
  }
  async recheck(hash: Hash, sender: Address) {
    await this.assertRpc();
    const receipt = await this.publicClient.getTransactionReceipt({hash});
    if (receipt.status !== 'success') {
      await this.verifyReceiptIdentity(receipt, hash, sender); this.unresolved = false;
      return {receipt, snapshot: await this.read(receipt.blockNumber, receipt.blockNumber), amount: 0n, totalReleased: 0n};
    }
    const result = await this.verifyClaim(receipt, hash, sender); this.unresolved = false; return result;
  }
}
