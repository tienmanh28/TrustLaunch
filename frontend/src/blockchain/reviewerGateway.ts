import {reviewerActionOutcome} from './actionOutcome';
import {executeFinancialClaim, isFinancialAction} from './financialClaims';
import {executeReview} from './reviewGateway';
import {createPublicClient, createWalletClient, custom, parseAbi, type Address, type Hash} from 'viem';
import {chainForId, type ReviewerConfig} from './config';
import {productionRpcTransport} from './rpcTransport';
import {mockUSDCAbi} from './abi';
import {reviewerStakingAbi} from './reviewerAbi';
import {inspectProvider, sessionWalletTransport, selectWalletProvider, type SelectedWalletProvider} from './walletProvider';
import {simulateBeforeSubmission, runTransaction, NOT_EXECUTED, receiptMatchesSubmission, TransactionFlowError, WrongNetworkError} from './transactions';
import type {TransactionUpdate} from './types';
import {checkReviewerSnapshot, validateReviewerAction, type ReviewerAction, type ReviewerSnapshot} from './reviewerModel';

const bindingAbi = parseAbi([
  'function rewardCredit(address) view returns (uint256)',
  'function registry() view returns (address)', 'function token() view returns (address)',
  'function staking() view returns (address)', 'function fundingToken() view returns (address)',
]);
const tokenErrors = parseAbi(['error InsufficientBalance()', 'error InsufficientAllowance()', 'error ZeroAddress()']);
const stakeWriteAbi = [...reviewerStakingAbi, ...tokenErrors] as const;
const tokenWriteAbi = [...mockUSDCAbi, ...tokenErrors] as const;
export class ReviewerGateway {
  readonly publicClient;
  constructor(readonly config: ReviewerConfig) {
    this.publicClient = createPublicClient({chain: chainForId(config.chainId), cacheTime: 0,
      batch: {multicall: true}, transport: productionRpcTransport(config)});
  }
  async read(account: Address, minimumBlock = 0n, pinnedBlock?: bigint): Promise<ReviewerSnapshot> {
    return this.readAccount(account, minimumBlock, pinnedBlock, false);
  }
  // Display only. Fresh ABI-decoded token/Registry getters at the same block
  // prove executable code; empty return data fails closed. Signing preflights
  // always use read(), retaining all four explicit bytecode checks.
  async readForDisplay(account: Address, minimumBlock = 0n, pinnedBlock?: bigint): Promise<ReviewerSnapshot> {
    return this.readAccount(account, minimumBlock, pinnedBlock, true);
  }
  private async readAccount(account: Address, minimumBlock: bigint, pinnedBlock: bigint | undefined, displayOnly: boolean): Promise<ReviewerSnapshot> {
    if (await this.publicClient.getChainId() !== this.config.chainId) throw new Error('Cấu hình RPC không đúng chain.');
    const blockNumber = pinnedBlock ?? await this.publicClient.getBlockNumber();
    if (blockNumber < minimumBlock) throw new Error('Stake snapshot RPC chưa đến block xác nhận giao dịch.');
    const {stakingAddress: staking, coordinatorAddress: coordinator, mockUSDCAddress: token, registryAddress: registry} = this.config;
    const read = <T>(address: Address, abi: typeof bindingAbi | typeof mockUSDCAbi | typeof reviewerStakingAbi, functionName: string, args: readonly unknown[] = []) =>
      this.publicClient.readContract({address, abi, functionName, args, blockNumber} as never) as Promise<T>;
    const uint = (name: string, args: readonly unknown[] = []) => read<bigint>(staking, reviewerStakingAbi, name, args);
    const [block, codes, bindings, values, rewardAvailable, compensationAvailable] = await Promise.all([
      this.publicClient.getBlock({blockNumber}),
      Promise.all((displayOnly ? [staking, coordinator] : [staking, coordinator, token, registry]).map(address => this.publicClient.getCode({address, blockNumber}))),
      Promise.all([read<Address>(staking, reviewerStakingAbi, 'token'), read<Address>(staking, reviewerStakingAbi, 'coordinator'),
        read<Address>(coordinator, bindingAbi, 'registry'), read<Address>(coordinator, bindingAbi, 'token'),
        read<Address>(coordinator, bindingAbi, 'staking'), read<Address>(registry, bindingAbi, 'fundingToken'),
        read<number>(token, mockUSDCAbi, 'decimals')]),
      Promise.all([uint('principal', [account]), uint('lockedStake', [account]), uint('pendingWithdrawal', [account]),
        uint('withdrawalReadyAt', [account]), uint('activeReviewCount', [account]), uint('availableStake', [account]),
        uint('remainingCapacity', [account]), read<boolean>(staking, reviewerStakingAbi, 'isEligible', [account]),
        read<bigint>(token, mockUSDCAbi, 'balanceOf', [account]), read<bigint>(token, mockUSDCAbi, 'allowance', [account, staking]),
        uint('MINIMUM_STAKE'), uint('BOND_PER_REVIEW'), uint('MAX_CONCURRENT_REVIEWS'), uint('WITHDRAWAL_DELAY')]),
      read<bigint>(coordinator, bindingAbi, 'rewardCredit', [account]),
      uint('slashCredit', [account]),
    ]);
    if (codes.some(code => !code || code === '0x') || !block.hash) throw new Error('Cấu hình hợp đồng chưa xác minh được bytecode.');
    const expected = [token, coordinator, registry, token, staking, token];
    if (bindings.slice(0, 6).some((value, i) => String(value).toLowerCase() !== expected[i].toLowerCase()) || bindings[6] !== 6)
      throw new Error('Cấu hình hợp đồng hoặc token không phù hợp. Chưa thể giao dịch.');
    const [principal, locked, pending, readyAt, active, available, capacity, eligible, balance, allowance, minimum, bond, max, delay] = values;
    if (minimum !== 100_000_000n || bond !== 100_000_000n || max !== 4n || delay !== 172800n)
      throw new Error('Cấu hình policy staking chưa được hỗ trợ.');
    const snapshot = {rewardAvailable, compensationAvailable, account, blockNumber, blockHash: block.hash, timestamp: block.timestamp,
      principal, locked, pending, readyAt, active, available, capacity, eligible, balance, allowance, minimum, bond, max, delay};
    checkReviewerSnapshot(snapshot);
    if ((await this.publicClient.getBlock({blockNumber})).hash !== block.hash) throw new Error('Stake snapshot đã thay đổi do reorg. Đọc lại chain.');
    return snapshot;
  }
  async execute(selected: SelectedWalletProvider, account: Address, action: ReviewerAction, onUpdate: (update: TransactionUpdate) => void, sessionValid: () => boolean = () => true) {
    if (isFinancialAction(action)) return executeFinancialClaim(this, selected, account, action, onUpdate, sessionValid);
    if (action.kind === 'registerProject' || action.kind === 'approveReviewBudget' || action.kind === 'cancelProposal' || action.kind === 'expireProposal' || action.kind === 'proposeReview' || action.kind === 'acceptReview' || action.kind === 'recordDecision' || action.kind === 'settleTimeout') return executeReview(this, selected, account, action, onUpdate, sessionValid);
    const verify = async () => {
      if (!sessionValid()) throw new Error('Ví đã đổi phiên. Chuẩn bị lại thao tác trước khi ký.');
      const current = await selectWalletProvider(this.config.chainId, selected);
      if (current.provider !== selected.provider) throw new Error('Ví đã đổi provider. Đọc lại từ chain trước khi ký.');
      const diagnostic = await inspectProvider(selected, this.config.chainId);
      if (diagnostic.detectedChainId !== this.config.chainId) throw new WrongNetworkError(this.config.chainId, diagnostic.detectedChainId ?? 0);
      if (diagnostic.account?.toLowerCase() !== account.toLowerCase()) throw new Error('Ví đã đổi account. Đọc lại từ chain trước khi ký.');
      if (!sessionValid()) throw new Error('Ví đã đổi phiên. Chuẩn bị lại thao tác trước khi ký.');
    };
    await verify();
    const fresh = await this.read(account);
    validateReviewerAction(fresh, action);
    await verify();
    const wallet = createWalletClient({chain: chainForId(this.config.chainId), transport: sessionWalletTransport(selected.provider, sessionValid)});
    return runTransaction({expectedChainId: this.config.chainId, getChainId: () => wallet.getChainId(), onUpdate,
      outcome: reviewerActionOutcome(this.config, account, action),
      prepareSignature: async () => {
        const approval = action.kind === 'approve';
        const simulation = await simulateBeforeSubmission(() => this.publicClient.simulateContract({account,
          address: approval ? this.config.mockUSDCAddress : this.config.stakingAddress,
          abi: approval ? tokenWriteAbi : stakeWriteAbi, functionName: action.kind,
          args: approval ? [this.config.stakingAddress, action.amount] : 'amount' in action ? [action.amount] : [],
          blockNumber: fresh.blockNumber,
        } as never));
        await verify();
        return () => wallet.writeContract(simulation.request as never);
      }, waitForReceipt: async hash => {
        const receipt = await this.publicClient.waitForTransactionReceipt({hash});
        if (typeof receipt.blockNumber !== 'bigint' || receipt.blockNumber < 0n
        || typeof receipt.blockHash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(receipt.blockHash)) throw new Error('Receipt chưa có block xác minh được.');
        const canonical = await this.publicClient.getBlock({blockNumber: receipt.blockNumber});
        if (!canonical.hash || canonical.hash.toLowerCase() !== receipt.blockHash.toLowerCase()) throw new Error('Receipt chưa nằm trên chain canonical.');
        return receipt;
      },
    });
  }
  /** Reads the receipt again without sending anything; a successful receipt must still carry the event of this action. */
  async recheck(hash: Hash, account: Address, action: ReviewerAction) {
    const receipt = await this.publicClient.getTransactionReceipt({hash});
    if (!receiptMatchesSubmission(receipt, hash)) {
      throw new TransactionFlowError('confirmation_unknown', new Error('Receipt does not prove the submitted transaction outcome'), hash);
    }
    if (typeof receipt.blockNumber !== 'bigint' || receipt.blockNumber < 0n
        || typeof receipt.blockHash !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(receipt.blockHash)) throw new Error('Receipt chưa có block xác minh được.');
    const canonical = await this.publicClient.getBlock({blockNumber: receipt.blockNumber});
    if (!canonical.hash || canonical.hash.toLowerCase() !== receipt.blockHash.toLowerCase())
      throw new Error('Receipt chưa nằm trên chain canonical.');
    if (receipt.status === 'success') {
      if (!Array.isArray(receipt.logs)) throw new TransactionFlowError('confirmation_unknown', new Error('Receipt has no logs; the action outcome is unproven'), hash);
      if (!reviewerActionOutcome(this.config, account, action)(receipt)) throw new TransactionFlowError('not_executed', new Error(NOT_EXECUTED), hash, receipt.blockNumber);
    }
    return receipt;
  }
}
