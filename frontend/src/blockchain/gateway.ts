import {
  createPublicClient,
  createWalletClient,
  custom,
  http,
  type Address,
  type EIP1193Provider,
  type Hash,
  type Hex,
  decodeEventLog,
} from 'viem';
import {milestoneEscrowAbi, mockUSDCAbi} from './abi';
import {chainForId, type OnchainConfig} from './config';
import {eventRange, type OnchainEventPage} from './eventHistory';
import {runTransaction} from './transactions';
import type {OnchainEvent, OnchainMilestone, OnchainSnapshot, TransactionUpdate} from './types';

const RPC_TIMEOUT_MS = 8_000;

export type ContractAction =
  | {kind: 'faucet'}
  | {kind: 'approve'; amount: bigint}
  | {kind: 'contribute'; amount: bigint}
  | {kind: 'activate'}
  | {kind: 'triggerFundingRefund'}
  | {kind: 'submitEvidence'; milestoneId: bigint; evidenceHash: Hex; evidenceURI: string}
  | {kind: 'approveMilestone'; milestoneId: bigint}
  | {kind: 'rejectMilestone'; milestoneId: bigint}
  | {kind: 'processTimeout'; milestoneId: bigint}
  | {kind: 'finalize'; milestoneId: bigint}
  | {kind: 'withdraw'}
  | {kind: 'claimRefund'};

export class WalletUnavailableError extends Error {
  constructor() {
    super('Tab này không có ví trình duyệt. Hãy mở trang trong Chrome/Edge/Firefox có MetaMask hoặc ví tương thích được bật, rồi thử lại.');
  }
}

function injectedProvider(): EIP1193Provider {
  if (!window.ethereum) throw new WalletUnavailableError();
  return window.ethereum;
}

export class SepoliaGateway {
  readonly publicClient;

  constructor(readonly config: OnchainConfig) {
    this.publicClient = createPublicClient({
      chain: chainForId(config.chainId),
      // A stalled public RPC must become a visible, retryable UI error instead of
      // leaving the page in an indefinite loading state.
      transport: http(config.rpcUrl, {timeout: RPC_TIMEOUT_MS, retryCount: 0}),
    });
  }

  private walletClient() {
    return createWalletClient({chain: chainForId(this.config.chainId), transport: custom(injectedProvider())});
  }

  async connect(): Promise<{account: Address; chainId: number}> {
    const wallet = this.walletClient();
    const [account] = await wallet.requestAddresses();
    if (!account) throw new Error('Ví không trả về account nào.');
    return {account, chainId: await wallet.getChainId()};
  }

  async authorizedAccount(): Promise<{account?: Address; chainId?: number}> {
    if (!window.ethereum) return {};
    const wallet = this.walletClient();
    const [account] = await wallet.getAddresses();
    return {account, chainId: await wallet.getChainId()};
  }

  async switchToConfiguredChain(): Promise<void> {
    await this.walletClient().switchChain({id: this.config.chainId});
  }

  private async assertRpcChain(): Promise<void> {
    const actual = await this.publicClient.getChainId();
    if (actual !== this.config.chainId) throw new Error(`RPC trả chain ${actual}, cấu hình yêu cầu ${this.config.chainId}.`);
  }

  async read(account?: Address): Promise<OnchainSnapshot> {
    await this.assertRpcChain();
    const blockNumber = await this.publicClient.getBlockNumber();
    const [block, tokenCode, escrowCode] = await Promise.all([
      this.publicClient.getBlock({blockNumber}),
      this.publicClient.getCode({address: this.config.mockUSDCAddress, blockNumber}),
      this.publicClient.getCode({address: this.config.escrowAddress, blockNumber}),
    ]);
    if (!tokenCode || tokenCode === '0x' || !escrowCode || escrowCode === '0x') {
      throw new Error('Không tìm thấy bytecode tại địa chỉ cấu hình trên mạng đã chọn.');
    }

    const escrow = this.config.escrowAddress;
    const readEscrow = <T>(functionName: string, args?: readonly unknown[]) =>
      this.publicClient.readContract({
        address: escrow,
        abi: milestoneEscrowAbi,
        functionName,
        args,
        blockNumber,
      } as never) as Promise<T>;

    const [
      creator,
      reviewer,
      fundingToken,
      fundingGoal,
      fundingDeadline,
      reviewPeriod,
      retryPeriod,
      projectState,
      currentMilestoneId,
      totalContributed,
      totalReleaseCredited,
      creatorWithdrawable,
      totalCreatorWithdrawn,
      remainingRefundPool,
      totalRefunded,
      milestoneCount,
    ] = await Promise.all([
      readEscrow<Address>('creator'),
      readEscrow<Address>('reviewer'),
      readEscrow<Address>('fundingToken'),
      readEscrow<bigint>('fundingGoal'),
      readEscrow<bigint>('fundingDeadline'),
      readEscrow<bigint>('reviewPeriod'),
      readEscrow<bigint>('retryPeriod'),
      readEscrow<number>('projectState'),
      readEscrow<bigint>('currentMilestoneId'),
      readEscrow<bigint>('totalContributed'),
      readEscrow<bigint>('totalReleaseCredited'),
      readEscrow<bigint>('creatorWithdrawable'),
      readEscrow<bigint>('totalCreatorWithdrawn'),
      readEscrow<bigint>('remainingRefundPool'),
      readEscrow<bigint>('totalRefunded'),
      readEscrow<bigint>('milestoneCount'),
    ]);

    if (fundingToken.toLowerCase() !== this.config.mockUSDCAddress.toLowerCase()) {
      throw new Error('Escrow fundingToken không khớp với MockUSDC trong cấu hình.');
    }

    const milestones = await Promise.all(
      Array.from({length: Number(milestoneCount)}, async (_, index) => {
        const value = await readEscrow<OnchainMilestone>(
          'getMilestone',
          [BigInt(index)],
        );
        return value;
      }),
    );

    const [accountEthBalance, accountTokenBalance, accountAllowance, accountContribution, accountRefundClaimed] =
      account
        ? await Promise.all([
            this.publicClient.getBalance({address: account, blockNumber}),
            this.publicClient.readContract({
              address: this.config.mockUSDCAddress,
              abi: mockUSDCAbi,
              functionName: 'balanceOf',
              args: [account],
              blockNumber,
            }),
            this.publicClient.readContract({
              address: this.config.mockUSDCAddress,
              abi: mockUSDCAbi,
              functionName: 'allowance',
              args: [account, escrow],
              blockNumber,
            }),
            readEscrow<bigint>('contributions', [account]),
            readEscrow<boolean>('refundClaimed', [account]),
          ])
        : [0n, 0n, 0n, 0n, false] as const;

    return {
      blockNumber,
      blockTimestamp: block.timestamp,
      creator,
      reviewer,
      fundingToken,
      fundingGoal,
      fundingDeadline,
      reviewPeriod,
      retryPeriod,
      projectState,
      currentMilestoneId,
      totalContributed,
      totalReleaseCredited,
      creatorWithdrawable,
      totalCreatorWithdrawn,
      remainingRefundPool,
      totalRefunded,
      milestones,
      account,
      accountEthBalance,
      accountTokenBalance,
      accountAllowance,
      accountContribution,
      accountRefundClaimed,
    };
  }

  async readEvents(snapshotBlock: bigint, toBlock = snapshotBlock): Promise<OnchainEventPage> {
    await this.assertRpcChain();
    const range = eventRange(this.config.escrowDeploymentBlock, snapshotBlock, toBlock);
    const logs = await this.publicClient.getLogs({
      address: this.config.escrowAddress,
      fromBlock: range.fromBlock,
      toBlock: range.toBlock,
    });
    const events = logs.flatMap((log): OnchainEvent[] => {
      if (!log.transactionHash || log.blockNumber === null || log.logIndex === null) return [];
      try {
        const decoded = decodeEventLog({abi: milestoneEscrowAbi, data: log.data, topics: log.topics});
        return [{
          eventName: decoded.eventName,
          args: decoded.args as Record<string, unknown>,
          blockNumber: log.blockNumber,
          transactionHash: log.transactionHash,
          logIndex: log.logIndex,
        }];
      } catch {
        return [];
      }
    }).sort((a, b) => a.blockNumber === b.blockNumber
      ? b.logIndex - a.logIndex
      : a.blockNumber > b.blockNumber ? -1 : 1);

    return {...range, events};
  }

  async execute(account: Address, action: ContractAction, onUpdate: (update: TransactionUpdate) => void) {
    await this.assertRpcChain();
    const wallet = this.walletClient();
    return runTransaction({
      expectedChainId: this.config.chainId,
      getChainId: () => wallet.getChainId(),
      requestSignature: async (): Promise<Hash> => {
        const target = action.kind === 'faucet' || action.kind === 'approve'
          ? this.config.mockUSDCAddress
          : this.config.escrowAddress;
        const abi = action.kind === 'faucet' || action.kind === 'approve' ? mockUSDCAbi : milestoneEscrowAbi;
        const call = this.callFor(action);
        const simulation = await this.publicClient.simulateContract({
          account,
          address: target,
          abi,
          functionName: call.functionName,
          args: call.args,
        } as never);
        return wallet.writeContract({...simulation.request, account} as never);
      },
      waitForReceipt: hash => this.publicClient.waitForTransactionReceipt({hash}),
      onUpdate,
    });
  }

  private callFor(action: ContractAction): {functionName: string; args: readonly unknown[]} {
    switch (action.kind) {
      case 'faucet': return {functionName: 'faucet', args: []};
      case 'approve': return {functionName: 'approve', args: [this.config.escrowAddress, action.amount]};
      case 'contribute': return {functionName: 'contribute', args: [action.amount]};
      case 'activate': return {functionName: 'activateProject', args: []};
      case 'triggerFundingRefund': return {functionName: 'triggerFundingRefund', args: []};
      case 'submitEvidence': return {
        functionName: 'submitEvidence',
        args: [action.milestoneId, action.evidenceHash, action.evidenceURI],
      };
      case 'approveMilestone': return {functionName: 'approveMilestone', args: [action.milestoneId]};
      case 'rejectMilestone': return {functionName: 'rejectMilestone', args: [action.milestoneId]};
      case 'processTimeout': return {functionName: 'processMilestoneTimeout', args: [action.milestoneId]};
      case 'finalize': return {functionName: 'finalizeMilestone', args: [action.milestoneId]};
      case 'withdraw': return {functionName: 'withdrawReleasedFunds', args: []};
      case 'claimRefund': return {functionName: 'claimRefund', args: []};
    }
  }
}
